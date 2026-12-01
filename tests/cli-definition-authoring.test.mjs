import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { fixture } from './helpers.mjs';
import { readDefinitionFile } from '../src/xrain-cli/definition-file.mjs';

const settings = { name: '回执摘要助手', provider: 'example', model: 'available-model', agentPreset: 'standard' };
const instructions = '输出单号、状态和签收时间。\n签收时间缺失时填写「待补录」。\n';
const result = value => JSON.parse(value.stdout);

test('offline build supplies every required field, preserves exact instructions and does not need credentials', async t => {
  const f = fixture(t), source = join(f.directory, 'settings.json'), md = join(f.directory, 'instructions.md'), output = join(f.directory, 'definition.json');
  writeFileSync(source, JSON.stringify(settings)); writeFileSync(md, instructions);
  const built = await f.run(['agent', 'definition', 'build', '--file', source, '--instructions-file', md, '--out', output, '--json']);
  assert.equal(built.code, 0, built.stdout);
  assert.equal(result(built).data.runtimeValidated, false);
  const file = readDefinitionFile(JSON.parse(readFileSync(output, 'utf8')));
  assert.equal(file.definition.instructions, instructions);
  for (const field of ['nativeTools', 'assistantTools', 'suggestedQuestions', 'businessActions', 'uiPlugins']) assert.deepEqual(file.definition[field], []);
  assert.deepEqual(file.definition.workspace, { kind: 'none' });
  assert.equal(file.definition.enabled, false);
  assert.equal((await f.run(['agent', 'definition', 'check-file', '--file', output, '--json'])).code, 0);
  const repeated = await f.run(['agent', 'definition', 'build', '--file', source, '--instructions-file', md, '--out', output, '--json']);
  assert.equal(result(repeated).error.code, 'output_exists');
  assert.deepEqual(JSON.parse(readFileSync(output, 'utf8')), file);
});

test('offline authoring rejects the original missing-field and empty-content failures before output', async t => {
  const f = fixture(t), source = join(f.directory, 'source.json'), output = join(f.directory, 'out.json');
  writeFileSync(source, JSON.stringify(settings));
  const empty = await f.run(['agent', 'definition', 'build', '--file', source, '--out', output, '--json']);
  assert.equal(result(empty).error.code, 'invalid_definition_content');
  assert.equal(existsSync(output), false);
  writeFileSync(source, JSON.stringify({ ...settings, instructions }));
  assert.equal((await f.run(['agent', 'definition', 'build', '--file', source, '--out', output, '--json'])).code, 0);
  const valid = JSON.parse(readFileSync(output, 'utf8'));
  for (const key of ['businessActions', 'uiPlugins']) {
    const invalid = structuredClone(valid); delete invalid.definition[key];
    const checked = await f.run(['agent', 'definition', 'check-file', '--file', '-', '--json'], { stdin: Readable.from([JSON.stringify(invalid)]) });
    assert.equal(result(checked).error.code, 'invalid_definition_file');
  }
  writeFileSync(source, JSON.stringify({ ...settings, instructions, mysteryOption: true }));
  assert.equal(result(await f.run(['agent', 'definition', 'build', '--file', source, '--out', join(f.directory, 'bad.json'), '--json'])).error.code, 'invalid_arguments');
});

test('revising an exported definition preserves workspace, tools, actions and enabled state', async t => {
  const f = fixture(t), source = join(f.directory, 'original.json'), md = join(f.directory, 'instructions.md'), output = join(f.directory, 'updated.json');
  const original = JSON.parse(readFileSync(new URL('../skills/shzw-xrain-cli/references/examples/definition-file-v1.json', import.meta.url), 'utf8'));
  original.definition.enabled = true;
  original.definition.workspace = { kind: 'registered', id: 'existing', path: '/existing/workspace' };
  writeFileSync(source, JSON.stringify(original)); writeFileSync(md, instructions);
  const run = await f.run(['agent', 'definition', 'build', '--file', source, '--instructions-file', md, '--out', output, '--json']);
  assert.equal(run.code, 0, run.stdout);
  assert.deepEqual(JSON.parse(readFileSync(output, 'utf8')), { ...original, definition: { ...original.definition, instructions } });
});
