import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';

export class CliError extends Error {
  constructor(message, { code = 'invalid_input', hint, httpStatus, serverCode, details, requestId } = {}) {
    super(message);
    Object.assign(this, { code, hint, httpStatus, serverCode, details, requestId });
  }
}
export const DEFAULT_SERVER = 'http://127.0.0.1:5410';
export const sha256 = value => createHash('sha256').update(value).digest('hex');
export const randomId = prefix => prefix + randomBytes(9).toString('hex').slice(0, 17);
export const nonempty = value => typeof value === 'string' && value.trim().length > 0;
export const equalIgnoreCase = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();
export const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export const booleanOutcome = (value, key) => typeof value?.[key] === 'boolean' ? value[key] ? 'succeeded' : 'failed' : undefined;
export function segment(value) {
  if (value === '.' || value === '..') throw new CliError('Resource names cannot be dot path segments.');
  return encodeURIComponent(value);
}

const flags = new Set(['help', 'json', 'device', 'no-browser', 'native', 'password-stdin', 'no-total', 'check', 'create', 'update', 'enable', 'wait', 'maintain-installed-version', 'mine', 'all', 'agent', 'personal', 'release', 'standard-workforce', 'no-standard-workforce']);
const valued = new Set(('server tenant scope tenant-id user-id bearer token-name auth profile name timeout exchange namespace label dir source output file package entity id query query-json values values-json filter filter-json page page-size search fields sort user role permission-set roles permission-sets permissions names version-id installation operation request-json expected-revision expected-workspace-digest session-receipt request-id request-key wait-timeout poll-interval runtime agent-id application-id visibility decision workspace-id workspace-path preset session-id action-ref message message-file job options-json out application plan-revision action status cursor through-seq before-seq view-version source-row match-value code purpose import-source-key setting mib bytes expected-bytes value').split(' '));
valued.add('line');
valued.add('project');
valued.add('key');
valued.add('cases');
valued.add('case');
valued.add('field');
valued.add('share-id');
valued.add('tree-id');
valued.add('node-id');
valued.add('if-match');
valued.add('token-file');
for (const name of ['impact-token', 'view', 'item-id', 'schema', 'table']) valued.add(name);
valued.add('connector');
valued.add('resource');
valued.add('uploader-id');
valued.add('asset-id');
valued.add('expected-published-version');
valued.add('context-json');
valued.add('run-id');
valued.add('entry-id');
valued.add('instructions-file');
valued.add('save-profile');
valued.add('attach');
for (const name of ['workforce', 'channel', 'message-seq', 'task-id', 'schedule-id', 'emoji', 'app-url', 'source-id', 'object-id', 'record-id', 'request-seq']) valued.add(name);
const optionName = name => name.toLowerCase() === 'pagesize' ? 'page-size' : name.toLowerCase();

export class Args {
  constructor(argv) {
    this.options = new Map();
    this.commands = [];
    let positional = false;
    for (let i = 0; i < argv.length; i++) {
      let item = argv[i];
      if (!positional && item === '--') { positional = true; continue; }
      if (!positional && item === '-h') item = '--help';
      if (positional || !item.startsWith('--')) { this.commands.push(item); continue; }
      const match = /^--([^=]+)(?:=(.*))?$/s.exec(item);
      if (!match) throw new CliError('Invalid option. Run --help.');
      const key = optionName(match[1]);
      if (this.options.has(key) && key !== 'attach') throw new CliError(`--${key} was supplied more than once.`, { code: 'invalid_arguments' });
      if (flags.has(key)) {
        if (match[2] !== undefined) throw new CliError(`--${key} does not take a value.`);
        this.options.set(key, true);
      } else {
        if (!valued.has(key)) throw new CliError(`Unknown option --${key}. Run --help.`);
        const value = match[2] ?? (argv[i + 1]?.startsWith('--') ? undefined : argv[++i]);
        if (!nonempty(value)) throw new CliError(`--${key} requires a value.`);
        this.options.set(key, key === 'attach' ? [...(this.options.get(key) ?? []), value] : value);
      }
    }
  }
  value(name) { return this.options.get(optionName(name)); }
  values(name) { const value = this.value(name); return value === undefined ? [] : Array.isArray(value) ? value : [value]; }
  has(name) { return this.options.has(optionName(name)); }
  command(index) { return this.commands[index]?.toLowerCase(); }
  operand(index) { return this.commands[index]; }
  required(name, fallback) {
    const value = this.value(name) ?? fallback;
    if (!nonempty(value)) throw new CliError(`--${name} is required.`);
    return value;
  }
  integer(name, fallback) {
    const value = this.value(name);
    if (value === undefined) return fallback;
    if (!/^[0-9]+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) <= 0)
      throw new CliError(`--${name} must be a positive integer.`);
    return Number(value);
  }
  timeout() {
    const seconds = this.integer('timeout');
    if (seconds === undefined) return null;
    if (seconds > 86400) throw new CliError('--timeout cannot exceed 86400 seconds.');
    return seconds * 1000;
  }
}

export function httpUrl(value, label = 'Server URL') {
  let url;
  try { url = new URL(value); } catch { throw new CliError(`${label} must be an absolute http or https URL.`); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash)
    throw new CliError(`${label} must be an http or https URL without credentials or a fragment.`);
  return url;
}

export function origin(value) {
  const url = httpUrl(value);
  if (url.pathname !== '/' || url.search) throw new CliError('Server URL must be an origin without a path or query.');
  return url.origin;
}

export function parseJson(text, label = 'Input') {
  try { return JSON.parse(String(text).replace(/^\uFEFF/, '')); }
  catch { throw new CliError(`${label} must be valid JSON.`); }
}

export function readLimited(path, limit, label = 'File') {
  if (statSync(path).size > limit) throw new CliError(`${label} exceeds the ${limit / 1024 / 1024} MiB limit.`);
  const data = readFileSync(path);
  if (data.length > limit) throw new CliError(`${label} exceeds its size limit.`);
  return data;
}

export async function readJsonInput(path, label = 'JSON input', { limit = Infinity, stdin = process.stdin, utf8 = false } = {}) {
  // Read pipes as a stream so a producer may deliver JSON gradually. A terminal
  // is rejected instead of unexpectedly waiting for interactive input.
  const parse = bytes => {
    if (!utf8) return parseJson(bytes, label);
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { throw new CliError(`${label} must be UTF-8.`, { code: 'invalid_arguments' }); }
    return parseJson(text, label);
  };
  if (path !== '-') return parse(readLimited(path, limit, label));
  if (stdin.isTTY) throw new CliError('Pipe JSON into stdin when using -.', { code: 'invalid_arguments' });
  const chunks = [];
  let total = 0;
  for await (const chunk of stdin) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += bytes.length;
    if (total > limit) throw new CliError(`${label} exceeds the ${limit} byte limit.`, { code: 'input_too_large' });
    chunks.push(bytes);
  }
  return parse(Buffer.concat(chunks));
}

export async function jsonInput(args, name, allowFile = true, options = {}) {
  const file = args.value(`${name}-json`) ?? (allowFile ? args.value('file') : undefined);
  const inline = args.value(name);
  if (file) return readJsonInput(file, 'JSON input', options);
  if (inline?.startsWith('@')) return readJsonInput(inline.slice(1), 'JSON input', options);
  if (inline !== undefined && options.limit !== undefined && Buffer.byteLength(inline, 'utf8') > options.limit)
    throw new CliError(`JSON input exceeds the ${options.limit} byte limit.`, { code: 'input_too_large' });
  return inline === undefined ? undefined : parseJson(inline, 'JSON input');
}

const sensitiveKey = /^(authorization|proxy-authorization|cookie|set-cookie|bearer(?:token)?|access[_-]?token|refresh[_-]?token|id[_-]?token|identityToken|token|api[_-]?token|api[_-]?key|api[_-]?secret|adminApiToken|guestApiToken|(?:client|app)[_-]?secret|(?:(?:receive|send|smtp|imap)[_-]?)?password|accessKeySecret|secret(?:Access)?Key|privateKey|connectionString)$/i;
export function registerSecrets(reporter, value) {
  if (Array.isArray(value)) { for (const item of value) registerSecrets(reporter, item); }
  else if (isObject(value)) for (const [key, item] of Object.entries(value)) {
    if (sensitiveKey.test(key) && typeof item === 'string') reporter.secret(item);
    else registerSecrets(reporter, item);
  }
}
export class Reporter {
  constructor(stdout = process.stdout, stderr = process.stderr) {
    this.stdout = stdout; this.stderr = stderr; this.secrets = new Set(); this.json = false; this.results = [];
    this.visibleFields = new WeakMap();
  }
  secret(value) { if (nonempty(value)) this.secrets.add(value); return value; }
  // Only a command that owns a non-credential field may exempt its key. Known
  // credential values are still removed by clean(), including from that field.
  visibleField(object, key) {
    if (!this.visibleFields.has(object)) this.visibleFields.set(object, new Set());
    this.visibleFields.get(object).add(key);
  }
  clean(value) {
    if (Array.isArray(value)) return value.map(item => this.clean(item));
    if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key,
      sensitiveKey.test(key) && !this.visibleFields.get(value)?.has(key) ? '[REDACTED]' : this.clean(item)]));
    if (typeof value !== 'string') return value;
    let result = value;
    for (const secret of this.secrets) result = result.replaceAll(secret, '[REDACTED]');
    return result
      .replace(/(^|[\r\n"'=:\s]\s*)Bearer\s+[A-Za-z0-9._~+/-]{16,}=*/gi, '$1Bearer [REDACTED]')
      .replace(/(^|[\r\n"'=:]\s*)Bearer\s+[^\s"'<>]+/gi, '$1Bearer [REDACTED]');
  }
  print(value, error = false) {
    if (this.json && !error) { this.results.push(value); return; }
    const text = typeof value === 'string' ? this.clean(value) : JSON.stringify(this.clean(value), null, 2);
    (error ? this.stderr : this.stdout).write(text + '\n');
  }
  progress(value) { this.stderr.write(this.clean(value) + '\n'); }
  error(error) {
    this.failure = Object.fromEntries(Object.entries({ code: error.code, message: error.message,
      httpStatus: error.httpStatus, serverCode: error.serverCode, requestId: error.requestId, hint: error.hint, details: error.details }).filter(([, value]) => value !== undefined));
    if (!this.json) {
      this.print(error.message + (error.hint ? ' ' + error.hint : ''), true);
      if (error.details !== undefined) this.print(error.details, true);
    }
  }
  finish(code) {
    if (!this.json) return;
    const result = this.failure ? { ok: false, error: this.failure } : { ok: code === 0, data: this.results.length === 1 ? this.results[0] : this.results.length ? this.results : null };
    this.stdout.write(JSON.stringify(this.clean(result), null, 2) + '\n');
  }
}
