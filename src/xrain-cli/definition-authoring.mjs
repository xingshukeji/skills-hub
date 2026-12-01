import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CliError, isObject, nonempty, readJsonInput } from './core.mjs';
import { exportDefinition, readDefinitionFile } from './definition-file.mjs';

function check(value) {
  let file;
  try { file = readDefinitionFile(value); }
  catch { throw new CliError('Expected a complete version 1 xrain-workforce-agent-definition file.', { code: 'invalid_definition_file' }); }
  const missing = ['name', 'instructions', 'provider', 'model', 'agentPreset'].filter(key => !nonempty(file.definition[key]));
  if (missing.length) throw new CliError(`Definition content is missing: ${missing.join(', ')}.`, { code: 'invalid_definition_content', details: { fields: missing } });
  return file;
}

export async function authorDefinition(ctx) {
  const { args, reporter, stdin } = ctx;
  const source = await readJsonInput(args.required('file'), 'Definition input', { limit: Infinity, stdin, utf8: true });
  if (args.command(2) === 'check-file') {
    const file = check(source);
    reporter.print({ valid: true, format: file.format, version: file.version, runtimeValidated: false });
    return 0;
  }
  if (!isObject(source)) throw new CliError('Definition settings must be an object.', { code: 'invalid_definition_file' });
  let file;
  if (source.format !== undefined) {
    try { file = structuredClone(readDefinitionFile(source)); }
    catch { throw new CliError('Expected a complete version 1 definition to update.', { code: 'invalid_definition_file' }); }
  }
  else {
    const defaults = exportDefinition({ name: '', enabled: false, instructions: '', provider: '', model: '', agentPreset: '',
      nativeTools: [], assistantTools: [], suggestedQuestions: [], businessActions: [], uiPlugins: [], followUpQuestionsEnabled: false }, []);
    const unknown = Object.keys(source).filter(key => !Object.hasOwn(defaults.definition, key));
    if (unknown.length) throw new CliError(`Unexpected definition settings: ${unknown.join(', ')}.`, { code: 'invalid_arguments' });
    file = { ...defaults, definition: { ...defaults.definition, ...source } };
  }
  if (args.has('instructions-file')) {
    const bytes = readFileSync(args.required('instructions-file'));
    try { file.definition.instructions = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { throw new CliError('Work requirements must be UTF-8 text.', { code: 'invalid_definition_content' }); }
  }
  check(file);
  const path = resolve(args.required('out'));
  writeFileSync(path, JSON.stringify(file, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' });
  reporter.print({ file: path, valid: true, format: file.format, version: file.version, runtimeValidated: false });
  return 0;
}
