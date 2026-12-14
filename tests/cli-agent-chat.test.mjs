import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { spawn } from 'node:child_process';
import { fixture, mockServer, respond } from './helpers.mjs';

const result = value => JSON.parse(value.stdout);
const frame = value => `data: ${JSON.stringify(value)}\n\n`;
const event = (type, seq, data) => ({ event: { type, seq, data } });
const user = (seq, requestId, text) => event('user/message', seq, { source: { kind: 'user', rpcId: requestId }, content: [{ type: 'text', text }] });
const assistant = (seq, turn, text) => event('assistant/message', seq, { turn, message: { content: [{ type: 'text', text }] } });
const start = (seq, turn) => event('turn/start', seq, { turn });
const end = (seq, turn, kind = 'completed') => event('turn/end', seq, { turn, reason: { kind } });

test('SIGINT after input acceptance stops observation without cancelling or replaying the server turn', async t => {
  const f = fixture(t); let stream, records = [], sends = 0, child;
  const timers = [];
  t.after(() => { timers.forEach(clearTimeout); child?.kill(); });
  const service = await mockServer(t, (hit, res) => {
    if (hit.url === '/v1/dsh/workbench-agents') return respond(res, { supportsDefaultServiceTools: true, serviceToolProtocolVersions: [1] });
    if (hit.url.endsWith('/stream')) {
      stream = res; res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(frame({ type: 'snapshot', records, hasMore: false })); return;
    }
    if (hit.url.endsWith('/inputs')) {
      sends++; const body = hit.json();
      records = [start(1, 1), user(2, body.requestId, body.content[0].text)];
      respond(res, { accepted: true }, 202);
      for (const record of records) stream.write(frame({ type: 'event', ...record }));
      timers.push(setTimeout(() => child.kill('SIGINT'), 50));
      timers.push(setTimeout(() => {
        const terminal = [assistant(3, 1, 'continued after local interrupt'), end(4, 1)];
        records.push(...terminal);
        if (!stream.destroyed) for (const record of terminal) stream.write(frame({ type: 'event', ...record }));
      }, 150)); return;
    }
    respond(res, {}, 404);
  });
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const options = ['--runtime', service.url, '--request-id', 'interrupted-original', '--wait-timeout', '2', '--json'];
  child = spawn(process.execPath, [join(process.cwd(), 'src/xrain-cli/bin.mjs'), 'agent', 'chat', 'send', 'original', '--message', 'test', ...options],
    { env: f.env, windowsHide: true });
  let progress = ''; child.stdout.resume(); child.stderr.on('data', data => { progress += data; });
  const interrupted = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', (code, signal) => resolve({ code, signal })); });
  assert.ok(interrupted.code !== 0 || interrupted.signal);
  assert.match(progress, /interrupted-original/);
  const recovered = await f.run(['agent', 'chat', 'wait', 'original', ...options]);
  assert.equal(recovered.code, 0, recovered.stdout);
  assert.equal(result(recovered).data.answer, 'continued after local interrupt');
  assert.equal(sends, 1); assert.ok(service.hits.every(hit => !hit.url.endsWith('/cancel')));
});

async function delayedConversation(t, { inputDelay = 0, creationDelay = 0, earlyTerminal = false, dropStream = false } = {}) {
  let stream, records = [], creates = 0, sends = 0;
  const timers = new Set();
  const later = (action, ms) => { const timer = setTimeout(() => { timers.delete(timer); action(); }, ms); timers.add(timer); };
  t.after(() => { for (const timer of timers) clearTimeout(timer); });
  const service = await mockServer(t, (hit, res) => {
    if (hit.url === '/v1/dsh/workbench-agents') return respond(res, { supportsDefaultServiceTools: true, serviceToolProtocolVersions: [1] });
    if (hit.method === 'POST' && hit.url === '/v1/dsh/sessions') {
      creates++; later(() => { if (!res.destroyed) respond(res, { sessionId: 'delayed-session' }, 201); }, creationDelay); return;
    }
    if (hit.url === '/v1/dsh/sessions/delayed-session/stream') {
      stream = res; res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(frame({ type: 'snapshot', records, hasMore: false })); return;
    }
    if (hit.url === '/v1/dsh/sessions/delayed-session/inputs') {
      sends++;
      const input = hit.json();
      records = [start(1, 1), user(2, input.requestId, input.content[0].text), assistant(3, 1, 'stored reply'), end(4, 1)];
      const publish = () => { if (!stream.destroyed) for (const record of records) stream.write(frame({ type: 'event', ...record })); };
      if (earlyTerminal) publish();
      if (dropStream) stream.end();
      later(() => {
        if (!res.destroyed) respond(res, { accepted: true }, 202);
        if (!earlyTerminal && !dropStream) publish();
      }, inputDelay);
      return;
    }
    respond(res, {}, 404);
  });
  return { ...service, state: () => ({ creates, sends }) };
}

test('the deadline bounds a delayed POST and the original request can be read without another input', async t => {
  const f = fixture(t), service = await delayedConversation(t, { inputDelay: 2300 });
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const target = ['--runtime', service.url, '--request-id', 'original-request', '--wait-timeout', '1', '--timeout', '5', '--json'];
  const began = performance.now();
  const sent = await f.run(['agent', 'chat', 'send', 'delayed-session', '--message', 'test', ...target]);
  assert.ok(performance.now() - began < 1800, sent.stdout);
  assert.equal(result(sent).error.code, 'outcome_unknown');
  assert.equal(result(sent).error.details.sessionId, 'delayed-session');
  assert.equal(result(sent).error.details.requestId, 'original-request');
  assert.ok(!sent.stdout.includes('not submitted'));
  const read = await f.run(['agent', 'chat', 'wait', 'delayed-session', ...target]);
  assert.equal(read.code, 0, read.stdout); assert.equal(result(read).data.answer, 'stored reply');
  assert.deepEqual(service.state(), { creates: 0, sends: 1 });
  assert.ok(service.hits.every(hit => !hit.url.endsWith('/cancel')));
});

test('the same deadline includes session creation and is not restarted before input submission', async t => {
  const f = fixture(t), service = await delayedConversation(t, { creationDelay: 600, inputDelay: 700 });
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const sent = await f.run(['agent', 'chat', 'start', 'agent-one', '--message', 'test', '--runtime', service.url,
    '--request-id', 'creation-budget', '--wait-timeout', '1', '--timeout', '5', '--json']);
  assert.equal(result(sent).error.code, 'outcome_unknown');
  assert.equal(result(sent).error.details.sessionId, 'delayed-session');
  assert.equal(result(sent).error.details.requestId, 'creation-budget');
  assert.deepEqual(service.state(), { creates: 1, sends: 1 });
});

test('a correlated terminal event completes before its delayed HTTP receipt', async t => {
  const f = fixture(t), service = await delayedConversation(t, { inputDelay: 2300, earlyTerminal: true });
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const sent = await f.run(['agent', 'chat', 'send', 'delayed-session', '--message', 'test', '--runtime', service.url,
    '--request-id', 'early-terminal', '--wait-timeout', '1', '--timeout', '5', '--json']);
  assert.equal(sent.code, 0, sent.stdout); assert.equal(result(sent).data.status, 'completed');
  assert.equal(result(sent).data.requestId, 'early-terminal'); assert.equal(result(sent).data.answer, 'stored reply');
  assert.equal(service.state().sends, 1);
});

test('stream loss during an unconfirmed POST retains the original input for readback', async t => {
  const f = fixture(t), service = await delayedConversation(t, { inputDelay: 2300, dropStream: true });
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const target = ['--runtime', service.url, '--request-id', 'lost-stream', '--wait-timeout', '1', '--json'];
  const sent = await f.run(['agent', 'chat', 'send', 'delayed-session', '--message', 'test', ...target]);
  assert.equal(result(sent).error.code, 'outcome_unknown');
  const read = await f.run(['agent', 'chat', 'wait', 'delayed-session', ...target]);
  assert.equal(read.code, 0, read.stdout); assert.equal(result(read).data.answer, 'stored reply');
  assert.equal(service.state().sends, 1);
});

function setup(t, { pending = false, initialPending = false, interrupted = false, neverFinish = false, denied = false, reason = 'completed' } = {}) {
  let stream, requestId, savedText = '', answered = false, creates = 0, sends = 0;
  const prior = [start(1, 1), user(2, 'old-request', 'old'), assistant(3, 1, 'old answer'), end(4, 1)];
  const histories = () => answered ? [...prior, start(5, 2), user(6, requestId, savedText), assistant(7, 2, 'new answer'), end(8, 2)] : prior;
  const servicePromise = mockServer(t, (hit, res) => {
    if (hit.url === '/v1/dsh/workbench-agents') return respond(res, { supportsDefaultServiceTools: true, serviceToolProtocolVersions: [1] });
    assert.equal(hit.headers.authorization, 'Bearer synthetic-token');
    const url = new URL(hit.url, 'http://local');
    if (hit.method === 'GET' && url.pathname === '/v1/dsh/sessions') return respond(res, { items: [{ sessionId: 'session-1', source: 'xrain-cli', agentId: 'agent-one', applicationId: 'app-1' }] });
    if (hit.method === 'POST' && url.pathname === '/v1/dsh/sessions') {
      creates++; assert.equal(hit.headers['x-xrain-application-id'], 'app-1');
      assert.deepEqual(hit.json(), { agentId: 'agent-one', source: 'xrain-cli' });
      return respond(res, { sessionId: 'session-1' }, 201);
    }
    if (hit.method === 'GET' && url.pathname === '/v1/dsh/sessions/session-1/history')
      return respond(res, { type: 'snapshot', hasMore: false, records: [...histories(), event('user/message', 9, { source: { kind: 'runtime-context' }, content: [{ type: 'text', text: 'internal' }] })] });
    if (hit.method === 'GET' && url.pathname === '/v1/dsh/pending-actions') return respond(res, { items: pending && !answered ? [{ actionRef: 'action-1', sessionId: 'session-1', kind: 'approval', toolName: 'read' }] : [] });
    if (hit.method === 'POST' && url.pathname === '/v1/dsh/pending-actions/action-1/responses') {
      assert.equal(hit.headers['x-xrain-application-id'], 'app-1'); assert.equal(hit.json().outcome, 'allowed-once'); assert.ok(hit.json().responseId);
      answered = true; return respond(res, { accepted: true }, 202);
    }
    if (hit.method === 'GET' && url.pathname === '/v1/dsh/sessions/session-1/stream') {
      assert.equal(hit.headers['x-xrain-application-id'], 'app-1');
      if (denied) return respond(res, { error: 'SESSION_NOT_FOUND' }, 404);
      stream = res; res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(frame({ type: 'pending-actions', items: initialPending ? [{ actionRef: 'old-action', sessionId: 'session-1', kind: 'approval' }] : [] }));
      const snapshot = frame({ type: 'snapshot', records: histories(), hasMore: false });
      res.write(snapshot.slice(0, 11)); res.write(snapshot.slice(11));
      return;
    }
    if (hit.method === 'POST' && url.pathname === '/v1/dsh/sessions/session-1/inputs') {
      sends++; assert.equal(hit.headers['x-xrain-application-id'], 'app-1');
      const input = hit.json(); requestId = input.requestId; savedText = input.content[0].text;
      if (interrupted) return res.destroy();
      respond(res, { accepted: true }, 202);
      if (neverFinish) return;
      for (const record of [start(5, 2), user(6, requestId, savedText)]) stream.write(frame({ type: 'event', ...record }));
      if (pending) stream.write(frame({ type: 'pending-actions', items: [{ actionRef: 'action-1', sessionId: 'session-1', kind: 'approval', toolName: 'read' }] }));
      else for (const record of [event('tool/call', 7, { turn: 2, callId: 'tool-1', name: 'read' }), event('tool/result', 8, { turn: 2, message: { role: 'tool', toolCallId: 'tool-1', isError: false } }), assistant(9, 2, 'new answer'), end(10, 2, reason)]) stream.write(frame({ type: 'event', ...record }));
      return;
    }
    respond(res, { error: 'NOT_FOUND' }, 404);
  });
  return { servicePromise, state: () => ({ requestId, creates, sends }) };
}

test('chat never submits input or overwrites an existing session receipt', async t => {
  const f = fixture(t), mock = setup(t), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const options = ['--runtime', service.url, '--application-id', 'app-1', '--wait-timeout', '3', '--json'];
  const occupied = join(f.directory, 'existing.json');
  writeFileSync(occupied, 'original');
  const refused = await f.run(['agent', 'chat', 'start', 'agent-one', '--message', 'not sent',
    '--session-receipt', occupied, ...options]);
  assert.equal(result(refused).error.code, 'session_receipt_failed');
  assert.equal(result(refused).error.details.inputSubmitted, false);
  assert.equal(readFileSync(occupied, 'utf8'), 'original');
  assert.equal(mock.state().sends, 0);
});

test('chat persists its original context, then starts and continues the selected agent through completion', async t => {
  const f = fixture(t), mock = setup(t), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const options = ['--runtime', service.url, '--application-id', 'app-1', '--wait-timeout', '3', '--json'];
  const file = join(f.directory, 'session.json');
  const started = await f.run(['agent', 'chat', 'start', 'agent-one', '--message', 'first message', '--session-receipt', file, ...options]);
  assert.equal(started.code, 0, started.stdout); const first = result(started).data;
  assert.deepEqual(JSON.parse(readFileSync(file)), { sessionId: first.sessionId, requestId: first.requestId,
    agentId: 'agent-one', runtime: service.url, applicationId: 'app-1' });
  assert.equal(first.sessionId, 'session-1'); assert.equal(first.status, 'completed'); assert.equal(first.answer, 'new answer');
  assert.deepEqual(first.toolCalls, [{ callId: 'tool-1', name: 'read', status: 'succeeded',
    result: { turn: 2, message: { role: 'tool', toolCallId: 'tool-1', isError: false } } }]); assert.equal(first.requestId, mock.state().requestId);
  assert.match(started.stderr, /Session ID: session-1/); assert.match(started.stderr, /Request ID:/);
  const continued = await f.run(['agent', 'chat', 'send', 'session-1', '--message', 'second message', ...options]);
  assert.equal(continued.code, 0, continued.stdout); assert.equal(result(continued).data.answer, 'new answer');
  assert.deepEqual({ creates: mock.state().creates, sends: mock.state().sends }, { creates: 1, sends: 2 });
  const list = await f.run(['agent', 'chat', 'list', '--runtime', service.url, '--json']);
  assert.equal(result(list).data.items[0].sessionId, 'session-1');
  assert.equal(service.hits.find(hit => hit.method === 'GET' && hit.url.startsWith('/v1/dsh/sessions?')).url, '/v1/dsh/sessions?source=xrain-cli');
  const history = await f.run(['agent', 'chat', 'history', 'session-1', '--runtime', service.url, '--json']);
  assert.equal(result(history).data.items.some(item => item.text === 'old answer'), true);
  assert.ok(!history.stdout.includes('internal')); assert.ok(!started.stdout.includes('synthetic-token'));
});

test('chat reuses the saved Runtime and application while returning the original conversation context', async t => {
  const f = fixture(t), mock = setup(t), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const configured = await f.run(['profile', 'set', '--runtime', service.url, '--application-id', 'app-1', '--json']);
  assert.equal(configured.code, 0, configured.stdout);
  const started = await f.run(['agent', 'chat', 'start', 'agent-one', '--message', 'saved target', '--wait-timeout', '3', '--json']);
  assert.equal(started.code, 0, started.stdout);
  assert.equal(result(started).data.runtime, service.url); assert.equal(result(started).data.applicationId, 'app-1');
  const continued = await f.run(['agent', 'chat', 'send', result(started).data.sessionId, '--message', 'continue', '--wait-timeout', '3', '--json']);
  assert.equal(continued.code, 0, continued.stdout);
  assert.equal(result(continued).data.sessionId, 'session-1'); assert.equal(result(continued).data.runtime, service.url);
  assert.equal(result(continued).data.applicationId, 'app-1'); assert.deepEqual({ creates: mock.state().creates, sends: mock.state().sends }, { creates: 1, sends: 2 });
});

test('pending actions require an explicit response and can be followed to completion without resending', async t => {
  const f = fixture(t), mock = setup(t, { pending: true }), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const options = ['--runtime', service.url, '--application-id', 'app-1', '--wait-timeout', '3', '--json'];
  const waiting = await f.run(['agent', 'chat', 'start', 'agent-one', '--message', 'test', ...options]);
  assert.equal(waiting.code, 1); assert.equal(result(waiting).error.code, 'action_required');
  const details = result(waiting).error.details;
  assert.equal(details.submitted, true); assert.equal(details.pendingActions[0].actionRef, 'action-1');
  const actions = await f.run(['agent', 'chat', 'pending', '--session-id', 'session-1', '--runtime', service.url, '--json']);
  assert.equal(result(actions).data.items.length, 1);
  const answered = await f.run(['agent', 'chat', 'respond', 'action-1', '--values', '{"outcome":"allowed-once"}', '--runtime', service.url, '--application-id', 'app-1', '--json']);
  assert.equal(result(answered).data.accepted, true);
  const completed = await f.run(['agent', 'chat', 'wait', 'session-1', '--request-id', details.requestId, ...options]);
  assert.equal(completed.code, 0, completed.stdout); assert.equal(result(completed).data.answer, 'new answer');
  assert.equal(mock.state().sends, 1);
});

test('old history cannot satisfy a new request, and a lost input response is never replayed', async t => {
  for (const mode of ['timeout', 'lost']) {
    const f = fixture(t), mock = setup(t, mode === 'timeout' ? { neverFinish: true } : { interrupted: true }), service = await mock.servicePromise;
    f.profile(service.url, 'tenant-demo', 'synthetic-token');
    const value = await f.run(['agent', 'chat', 'send', 'session-1', '--message', 'new input', '--runtime', service.url, '--application-id', 'app-1', '--wait-timeout', '1', '--json']);
    assert.equal(value.code, 1); assert.equal(result(value).error.code, mode === 'timeout' ? 'turn_timeout' : 'outcome_unknown');
    assert.equal(result(value).error.details.sessionId, 'session-1'); assert.ok(result(value).error.details.requestId);
    assert.equal(mock.state().sends, 1);
  }
});

test('rejected streams and invalid batch arguments do not send or create anything', async t => {
  const f = fixture(t), mock = setup(t, { denied: true }), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const denied = await f.run(['agent', 'chat', 'send', 'session-1', '--message', 'not sent', '--runtime', service.url, '--application-id', 'app-1', '--json']);
  assert.equal(result(denied).error.code, 'not_found'); assert.equal(mock.state().sends, 0);
  const file = join(f.directory, 'batch.json');
  writeFileSync(file, JSON.stringify([['agent', 'subscribe', 'a'], ['agent', 'chat', 'start', 'agent-one', '--runtime', service.url]]));
  const batch = await f.run(['batch', '--file', file, '--json']);
  assert.equal(batch.code, 1); assert.match(result(batch).error.message, /message/); assert.equal(mock.state().creates, 0);
  const badId = await f.run(['agent', 'chat', 'start', 'bad/id', '--message', 'input', '--runtime', service.url, '--json']);
  assert.equal(result(badId).error.code, 'invalid_arguments'); assert.equal(mock.state().creates, 0);
});

test('failed turns are not successful and existing pending actions stop a new submission', async t => {
  const failed = fixture(t), failedMock = setup(t, { reason: 'failed' }), failedService = await failedMock.servicePromise;
  failed.profile(failedService.url, 'tenant-demo', 'synthetic-token');
  const turn = await failed.run(['agent', 'chat', 'send', 'session-1', '--message', 'input', '--runtime', failedService.url, '--application-id', 'app-1', '--json']);
  assert.equal(turn.code, 1); assert.equal(result(turn).error.code, 'turn_failed'); assert.equal(result(turn).error.details.reason, 'failed');
  const blocked = fixture(t), blockedMock = setup(t, { initialPending: true }), blockedService = await blockedMock.servicePromise;
  blocked.profile(blockedService.url, 'tenant-demo', 'synthetic-token');
  const pending = await blocked.run(['agent', 'chat', 'send', 'session-1', '--message', 'input', '--runtime', blockedService.url, '--application-id', 'app-1', '--json']);
  assert.equal(result(pending).error.code, 'action_required'); assert.equal(result(pending).error.details.submitted, false);
  assert.equal(blockedMock.state().sends, 0);
});

function paginatedConversation(t, { pending = false, badPage = false, pageDelay = 0, active = false, applicationId = 'app-1', unavailable = false } = {}) {
  const prior = [start(0, 1), user(1, 'older-request', 'old'), assistant(2, 1, 'old answer'), end(3, 1)];
  const target = [start(4, 2), user(5, 'long-request', 'long task')];
  for (let i = 0; i < 110; i++) {
    const seq = 6 + i * 2;
    target.push(event('tool/call', seq, { turn: 2, callId: `tool-${i}`, name: 'read' }),
      event('tool/result', seq + 1, { turn: 2, message: { role: 'tool', toolCallId: `tool-${i}` } }));
  }
  target.push(assistant(226, 2, 'long task answer'));
  if (!active) target.push(end(227, 2));
  const records = [...prior, ...target], cursor = records.at(-1).event.seq;
  const initial = records.slice(-100), timers = new Set();
  let stream, terminalSent = false;
  t.after(() => { for (const timer of timers) clearTimeout(timer); });
  const servicePromise = mockServer(t, (hit, res) => {
    if (hit.url === '/v1/dsh/workbench-agents') return respond(res, { supportsDefaultServiceTools: true, serviceToolProtocolVersions: [1] });
    assert.equal(hit.headers['x-xrain-application-id'], applicationId ?? undefined);
    const url = new URL(hit.url, 'http://local');
    if (url.pathname.endsWith('/stream')) {
      stream = res;
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(frame({ type: 'pending-actions', items: pending ? [{ actionRef: 'other-action', sessionId: 'long-session' }] : [] }));
      res.write(frame({ type: 'snapshot', cursor, records: initial, hasMore: true })); return;
    }
    if (url.pathname.endsWith('/history')) {
      if (!url.search) return respond(res, { type: 'snapshot', cursor, records: initial, hasMore: true });
      if (unavailable) return respond(res, { error: 'HISTORY_PAGE_UNAVAILABLE' }, 501);
      assert.equal(Number(url.searchParams.get('throughSeq')), cursor);
      const before = Number(url.searchParams.get('beforeSeq'));
      const eligible = records.filter(row => row.event.seq < before);
      const page = badPage ? initial : eligible.slice(-Number(url.searchParams.get('maxMessages')));
      const publish = () => {
        respond(res, { records: page, hasMore: badPage || eligible.length > page.length });
        // The terminal event arrives during paging and must still be consumed.
        if (active && !terminalSent) {
          terminalSent = true;
          stream.write(frame({ type: 'event', ...end(227, 2) }));
        }
      };
      if (pageDelay) timers.add(setTimeout(publish, pageDelay)); else publish();
      return;
    }
    respond(res, {}, 404);
  });
  return { servicePromise, cursor, initial, records };
}

test('wait recovers a completed long turn across multiple pages without replay or another turn result', async t => {
  const f = fixture(t), mock = paginatedConversation(t, { pending: true }), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const call = await f.run(['agent', 'chat', 'wait', 'long-session', '--request-id', 'long-request',
    '--runtime', service.url, '--application-id', 'app-1', '--wait-timeout', '3', '--json']);
  assert.equal(call.code, 0, call.stdout);
  assert.equal(result(call).data.answer, 'long task answer');
  assert.equal(result(call).data.toolCalls.length, 110);
  assert.ok(result(call).data.toolCalls.every(tool => tool.status === 'succeeded'));
  assert.equal(service.hits.filter(hit => hit.url.includes('/history?')).length, 2);
  assert.ok(service.hits.every(hit => hit.method === 'GET'));
});

test('history exposes a fixed cursor and an earlier page without sending an input', async t => {
  const f = fixture(t), mock = paginatedConversation(t, { applicationId: null }), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const options = ['--runtime', service.url, '--json'];
  const first = await f.run(['agent', 'chat', 'history', 'long-session', ...options]);
  assert.equal(first.code, 0, first.stdout);
  const page = result(first).data;
  assert.equal(page.cursor, mock.cursor);
  assert.equal(page.nextBeforeSeq, mock.initial[0].event.seq);
  const earlier = await f.run(['agent', 'chat', 'history', 'long-session', '--through-seq', String(page.cursor),
    '--before-seq', String(page.nextBeforeSeq), '--page-size', '100', ...options]);
  assert.equal(earlier.code, 0, earlier.stdout);
  assert.equal(result(earlier).data.cursor, page.cursor);
  assert.ok(result(earlier).data.items.every(item => item.seq < page.nextBeforeSeq));
  assert.ok(service.hits.every(hit => hit.method === 'GET'));
});

test('wait keeps following live events while recovering the earlier turn history', async t => {
  const f = fixture(t), mock = paginatedConversation(t, { active: true }), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const call = await f.run(['agent', 'chat', 'wait', 'long-session', '--request-id', 'long-request',
    '--runtime', service.url, '--application-id', 'app-1', '--wait-timeout', '3', '--json']);
  assert.equal(call.code, 0, call.stdout);
  assert.equal(result(call).data.answer, 'long task answer');
  assert.equal(result(call).data.toolCalls.length, 110);
  assert.ok(service.hits.every(hit => hit.method === 'GET'));
});

test('recovery rejects a nonadvancing history page and keeps the original request identifiers', async t => {
  const f = fixture(t), mock = paginatedConversation(t, { badPage: true }), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const call = await f.run(['agent', 'chat', 'wait', 'long-session', '--request-id', 'long-request',
    '--runtime', service.url, '--application-id', 'app-1', '--wait-timeout', '2', '--json']);
  assert.equal(result(call).error.code, 'invalid_response');
  assert.equal(result(call).error.details.sessionId, 'long-session');
  assert.equal(result(call).error.details.requestId, 'long-request');
  assert.equal(service.hits.filter(hit => hit.url.includes('/history?')).length, 1);
  assert.ok(service.hits.every(hit => hit.method === 'GET'));
});

test('history recovery shares the original turn deadline', async t => {
  const f = fixture(t), mock = paginatedConversation(t, { pageDelay: 2000 }), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const began = performance.now();
  const call = await f.run(['agent', 'chat', 'wait', 'long-session', '--request-id', 'long-request',
    '--runtime', service.url, '--application-id', 'app-1', '--wait-timeout', '1', '--timeout', '5', '--json']);
  assert.equal(result(call).error.code, 'turn_timeout');
  assert.ok(performance.now() - began < 1800, call.stdout);
  assert.equal(result(call).error.details.historyIncomplete, true);
  assert.equal(service.hits.filter(hit => hit.url.includes('/history?')).length, 1);
  assert.ok(service.hits.every(hit => hit.method === 'GET'));
});

test('an unavailable Runtime history page preserves the original request and never resends', async t => {
  const f = fixture(t), mock = paginatedConversation(t, { unavailable: true }), service = await mock.servicePromise;
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const call = await f.run(['agent', 'chat', 'wait', 'long-session', '--request-id', 'long-request',
    '--runtime', service.url, '--application-id', 'app-1', '--json']);
  assert.equal(result(call).error.serverCode, 'HISTORY_PAGE_UNAVAILABLE');
  assert.equal(result(call).error.details.requestId, 'long-request');
  assert.equal(result(call).error.details.historyIncomplete, true);
  assert.ok(service.hits.every(hit => hit.method === 'GET'));
});

test('invalid history page arguments fail batch validation before an earlier write', async t => {
  const f = fixture(t), service = await mockServer(t, (_hit, res) => respond(res, {}));
  f.profile(service.url, 'tenant-demo', 'synthetic-token');
  const file = join(f.directory, 'invalid-history-batch.json');
  for (const options of [['--before-seq', '2'], ['--through-seq', '-2'], ['--through-seq', '2', '--before-seq', '-1'],
    ['--through-seq', '2', '--page-size', '0']]) {
    writeFileSync(file, JSON.stringify([['agent', 'subscribe', 'agent-one'],
      ['agent', 'chat', 'history', 'long-session', ...options]]));
    const call = await f.run(['batch', '--file', file, '--json']);
    assert.equal(call.code, 1, call.stdout);
  }
  assert.equal(service.hits.length, 0);
});

for (const capabilities of [{}, { supportsDefaultServiceTools: false, serviceToolProtocolVersions: [1] }, { supportsDefaultServiceTools: true, serviceToolProtocolVersions: [2] }]) {
  test('application inputs reject unsupported default tool capabilities before writes: ' + JSON.stringify(capabilities), async t => {
    const f = fixture(t);
    const service = await mockServer(t, (hit, res) => {
      if (hit.url === '/v1/dsh/workbench-agents') { assert.equal(hit.headers['x-xrain-application-id'], 'app'); return respond(res, { items: [], ...capabilities }); }
      if (hit.method === 'GET' && hit.url.includes('/history')) return respond(res, { type: 'snapshot', records: [], hasMore: false });
      assert.fail('Unsupported Runtime must receive no session, upload or input write: ' + hit.url);
    });
    f.profile(service.url, 'tenant', 'synthetic-token');
    for (const action of ['start', 'send']) {
      const call = await f.run(['agent', 'chat', action, action === 'start' ? 'agent' : 'original', '--runtime', service.url,
        '--application-id', 'app', '--message', 'schedule', '--request-id', 'original-input', '--json']);
      const error = result(call).error;
      assert.equal(call.code, 1); assert.equal(error.code, 'tools.runtime_unsupported');
      assert.equal(error.details.inputSubmitted, false); assert.equal(error.details.requestId, 'original-input');
      assert.equal(error.details.sessionId, action === 'send' ? 'original' : undefined);
    }
    const history = await f.run(['agent', 'chat', 'history', 'original', '--runtime', service.url, '--json']);
    assert.equal(history.code, 0); assert.ok(service.hits.every(hit => hit.method === 'GET'));
  });
}
