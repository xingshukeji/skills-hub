import { CliError, origin } from './core.mjs';
import { creationKey } from './record-creation.mjs';
import { managementOperations, operationOptions, routeParameters } from './management.mjs';
import { workforceOperations } from './workforce-operations.mjs';
import { applicationUserOperations } from './application-user-operations.mjs';

const common = ['help', 'json'];
const target = ['server', 'tenant', 'scope', 'profile', 'timeout'];
const credentials = ['bearer', 'token-name', 'token-file', 'auth'];
const api = [...target, ...credentials];
const app = [...target, 'auth'];
const slot = (name, aliases = []) => ({ name, aliases });
const specs = [];
function command(path, options = [], operands = [], description = '') {
  specs.push({ path, words: path.split(' '), options: [...common, ...options], operands, description });
}
command('anbang quotation defaults', [...app, 'workforce', 'application-id', 'out'], [], 'Download the deployed Anbang quotation case workbook to a new --out file using the authorized tenant administrator session.');
command('anbang quotation verify', [...app, 'workforce', 'application-id', 'cases', 'case', 'out'], [], 'Verify a local --cases Excel workbook or deployed defaults through the same sales quotation service. --case selects comma-separated case IDs; --out writes a new Excel report. Any difference, failed or unverified case returns nonzero.');

command('login', [...target, 'bearer', 'token-name', 'check', 'runtime', 'application-id', 'personal'], [], 'Save connection settings; use auth login for browser authentication.');
command('logout', ['profile'], [], 'Remove the selected profile and its platform session.');
command('profile show', api, [], 'Show the selected connection and credential source without secrets.');
command('profile list', [], [], 'List saved platform profiles.');
command('profile set', [...target, 'bearer', 'token-name', 'check', 'runtime', 'application-id', 'personal'], [], 'Save platform and optional agent connection settings.');
command('profile use', ['name', 'profile'], [slot('name', ['profile'])], 'Select a saved profile.');
command('profile remove', ['name', 'profile'], [{ ...slot('name', ['profile']), optional: true }], 'Remove a saved profile and session.');
command('profile path', [], [], 'Show the profile store path.');
command('auth login', [...target, 'exchange', 'device', 'no-browser', 'native', 'user', 'password-stdin'], [], 'Authenticate in the browser or with a native account. Explicit --scope host requires native login; password comes from stdin.');
command('auth password change', [...target, 'auth', 'request-json', 'file'], [], 'Change your own password using a saved tenant login. Pipe currentPassword and newPassword as JSON via --request-json -. Sign in again after success.');
command('auth login-as', [...target, 'auth', 'user', 'save-profile'], [], 'Use a saved tenant administrator session to sign in as an existing member. Save the member session separately and retain the administrator connection.');
command('auth tenants', [...target, 'auth'], [], 'Discover your accessible enterprises using the saved platform login. Does not switch the current connection.');
command('auth switch-tenant', ['server', 'profile', 'timeout', 'auth', 'tenant-id', 'save-profile'], [slot('tenant-id')], 'Exchange your saved tenant session for the same person in another accessible tenant and select it. --save-profile preserves the original connection separately.');
command('auth status', [...api, 'exchange'], [], 'Inspect local authentication state; this does not validate a token remotely.');
command('auth whoami', [...api, 'agent', 'runtime', 'application-id', 'personal'], [], 'Read the verified XRain identity; --agent also checks the selected Runtime caller.');
command('auth logout', ['server', 'tenant', 'profile', 'exchange'], [], 'Delete the saved session, keeping the platform profile.');
command('doctor', [...api, 'exchange'], [], 'Check the selected connection and credential with a read-only probe.');
command('health', api, [], 'Probe readiness.');
for (const action of ['ready', 'live', 'healthz']) command('health ' + action, api, [], 'Read a health endpoint.');
command('metadata standards', api, [], 'Read entity design standards.');
command('metadata entities', api, [], 'List the target environment object registry.');
command('metadata describe', [...api, 'entity'], [slot('entity')], 'Read entity fields and constraints; metadata visibility does not imply runtime CRUD access.');
const runtime = [...api, 'runtime'];
command('agent directory', [...runtime, 'application-id', 'personal', 'mine'], [], 'Discover definitions and current use eligibility from the selected Runtime. --mine limits personal results to approved subscriptions.');
command('agent chat start', [...runtime, 'agent-id', 'application-id', 'personal', 'message', 'message-file', 'attach', 'request-id', 'wait-timeout', 'context-json', 'session-receipt'], [slot('agent-id')], 'Create a conversation, upload each --attach FILE to that session, submit one input and wait for its own completed turn. --session-receipt FILE records session and request IDs before sending. Object references do not grant Task tools.');
command('agent run start', [...runtime, 'agent-id', 'application-id', 'personal', 'message', 'message-file'], [slot('agent-id')], 'Submit one managed run through /xrain/runs using its own run context and Runtime-supported default service tools. The run ID is server assigned; no automatic retry.');
command('agent run show', [...runtime, 'run-id'], [slot('run-id')], 'Read the original managed run using the same identity. Results are bounded in-memory Runtime state.');
command('agent ephemeral directory', [...runtime, 'application-id', 'personal'], [], 'List agents available for stateless text generation.');
command('agent ephemeral generate', [...runtime, 'application-id', 'personal', 'agent-id', 'message', 'message-file'], [slot('agent-id')], 'Generate text without a session, tools or history; requires a currently authorized agent.');
command('agent chat send', [...runtime, 'session-id', 'application-id', 'personal', 'message', 'message-file', 'attach', 'request-id', 'wait-timeout'], [slot('session-id')], 'Upload optional --attach FILE inputs to the exact original session and send one message without automatically replaying uploads or input.');
command('agent chat wait', [...runtime, 'session-id', 'application-id', 'personal', 'request-id', 'wait-timeout'], [slot('session-id')], 'Read or follow one previously submitted request without sending it again.');
command('agent chat list', [...runtime, 'all'], [], 'List your CLI conversations; --all includes other sources owned by the same identity.');
command('agent chat history', [...runtime, 'session-id', 'through-seq', 'before-seq', 'page-size'], [slot('session-id')], 'Read visible history; page backwards at a fixed --through-seq using --before-seq.');
command('agent chat pending', [...runtime, 'session-id'], [], 'List your pending questions or approvals, optionally filtered by session.');
command('agent chat respond', [...runtime, 'action-ref', 'application-id', 'personal', 'request-id', 'values', 'values-json', 'file'], [slot('action-ref')], 'Submit an explicitly supplied answer or approval decision to one pending action.');
command('agent chat cancel', [...runtime, 'session-id', 'application-id', 'personal'], [slot('session-id')], 'Explicitly stop the original session run. Earlier external effects and history remain.');
command('agent chat cancel-question', [...runtime, 'action-ref', 'request-id', 'application-id', 'personal'], [slot('action-ref')], 'Cancel one pending question. Approval decisions still require an explicit response.');
for (const action of ['subagents', 'commands', 'models']) command(`agent chat ${action}`, [...runtime, 'session-id', 'application-id', 'personal'], [slot('session-id')], `Read the original authorized session ${action} catalog.`);
command('agent chat command', [...runtime, 'session-id', 'line', 'application-id', 'personal'], [slot('session-id')], 'Execute one explicitly supplied Runtime slash command in the original session, without automatic retries.');
command('agent chat model', [...runtime, 'session-id', 'values', 'values-json', 'file', 'application-id', 'personal'], [slot('session-id')], 'Select provider, model and optional reasoningEffort for the original session.');
command('agent qualifications', [...api, 'application-id', 'personal'], [], 'Read XRain eligibility for this person or one application; this does not verify Runtime definitions.');
command('agent use', [...api, 'agent-id', 'application-id', 'personal'], [slot('agent-id')], 'Check XRain use eligibility; this does not run the agent or prove the Runtime definition is available.');
for (const action of ['subscribe', 'unsubscribe']) command(`agent ${action}`, [...api, 'agent-id'], [slot('agent-id')],
  action === 'subscribe' ? 'Request a personal subscription; private definitions can require approval.' : 'Cancel your personal subscription; history and application selection remain unchanged.');
command('agent policy list', api, [], 'List personal subscription policies.');
command('agent policy set', [...api, 'agent-id', 'visibility'], [slot('agent-id')], 'Set the personal subscription policy to public or private.');
command('agent subscription list', api, [], 'List pending and approved personal subscription requests when authorized.');
command('agent subscription decide', [...api, 'id', 'decision'], [slot('id')], 'Approve, reject or revoke one exact subscription request.');
command('agent application list', api, [], 'List accessible XRain applications.');
command('agent application show', [...api, 'application-id'], [slot('application-id')], 'Read one application’s agent selection and default.');
command('agent application set', [...api, 'application-id', 'values', 'values-json', 'file'], [slot('application-id')], 'Replace one application’s complete agent selection from JSON; preserve intended bindings and default.');
command('agent definition list', runtime, [], 'List definition summaries without full instructions.');
command('agent definition show', [...runtime, 'agent-id'], [slot('agent-id')], 'Read one definition and its revision by exact agent ID.');
command('agent sidebar catalog', [...api, 'workforce'], [], 'Read the installed Workforce sidebar catalog using the current member identity.');
command('agent sidebar show', [...runtime, 'agent-id'], [slot('agent-id')], 'Read an agent sidebar configuration and its revision; null means inherited defaults.');
for (const action of ['set', 'add', 'update']) command(`agent sidebar ${action}`, [...runtime, 'agent-id', 'expected-revision', 'values', 'values-json', 'file', ...(action === 'update' ? ['entry-id'] : [])], [slot('agent-id')], 'Change only sidebar configuration using an observed definition revision.');
command('agent sidebar remove', [...runtime, 'agent-id', 'expected-revision', 'entry-id'], [slot('agent-id')], 'Remove exactly one configured sidebar entry using its entry ID and observed revision.');
command('agent definition options', runtime, [], 'Read Runtime models, workspaces and presets available to this caller.');
command('agent definition employee-options', runtime, [], 'Read definition choices for employee associations using the original relation-read permission.');
command('agent definition member', [...runtime, 'user-id'], [slot('user-id')], 'Validate one known member through the narrow definition-management directory, without gaining directory search.');
command('agent definition limits', runtime, [], 'Read the current Runtime write limit and lightweight status capability.');
command('agent definition export', [...runtime, 'agent-id', 'out'], [slot('agent-id')], 'Export one saved definition as a version 1 exchange file; --out must name a new file.');
command('agent definition build', ['file', 'instructions-file', 'out'], [], 'Build a complete version 1 file offline from settings or an existing exchange file. --instructions-file replaces only work requirements; --out must be a new file. Does not log in, publish or validate Runtime readiness.');
command('agent definition check-file', ['file'], [], 'Check a complete version 1 file and non-empty work requirements offline. Does not log in, call a model or validate Runtime readiness.');
command('agent definition import', [...runtime, 'agent-id', 'expected-revision', 'file', 'create', 'check', 'workspace-path', 'preset'], [], 'Import a version 1 exchange file. --create with --agent-id creates that exact disabled ID; updates require --expected-revision. --workspace-path with --preset explicitly maps the target directory. --check validates readiness on the Runtime without saving.');
command('agent definition prepare', [...runtime, 'application-id', 'file', 'check', 'update', 'enable'], [], 'Prepare a project definition using the application’s existing selection and the Runtime’s local workspace. Resolves ID, revision and directory automatically. --check previews without saving; --update applies shared changes to an existing definition; --enable activates after preparation.');
command('agent publish', [...runtime, 'application-id', 'agent-id', 'file', 'source', 'workspace-path', 'preset', 'check', 'update', 'enable', 'expected-revision', 'expected-workspace-digest'], [], 'Publish a version 1 definition and the complete --source workspace to the Runtime. Uses an exact --agent-id or existing application selection. --workspace-path selects the target; --update applies changes; --enable activates after publication; --check previews without writing. --expected-revision rejects changes since preview (0 requires a new definition). --expected-workspace-digest pins the reviewed SHA-256, absent directory or unmanaged directory.');
command('agent config show', [...runtime, 'agent-id'], [slot('agent-id')], 'Read the complete saved agent configuration and revision. Platform policy and application bindings use agent policy and agent application.');
command('agent config update', [...runtime, 'agent-id', 'expected-revision', 'values', 'values-json', 'file', 'workspace-path', 'preset'], [slot('agent-id')], 'Update agent configuration at its observed revision, preserving omitted fields.');
command('agent definition create', [...runtime, 'agent-id', 'name', 'values', 'values-json', 'file', 'workspace-path', 'preset'], [], 'Create a disabled definition. --workspace-path and --preset select an existing Runtime directory.');
command('agent definition update', [...runtime, 'agent-id', 'expected-revision', 'values', 'values-json', 'file', 'workspace-path', 'preset'], [slot('agent-id')], 'Apply a JSON patch or select an existing directory using an explicitly observed revision.');
for (const action of ['enable', 'disable']) command(`agent definition ${action}`, [...runtime, 'agent-id', 'expected-revision'], [slot('agent-id')], 'Change enabled state using an explicitly observed revision; preserve other settings.');
for (const operation of ['authorize', 'authorization', 'cancel', 'signout'])
  command('agent mcp ' + operation, [...runtime, 'agent-id', 'application-id', 'personal', 'file', 'values-json'], [], 'Supply {id, revision} and include attemptId for cancel. Use --agent-id for your own connection from agent directory.');
command('agent mcp list', runtime, [], 'List MCP services, revisions and discovered tools without connection secrets.');
for (const operation of ['save', 'enable', 'disable', 'delete', 'probe', 'restart'])
  command('agent mcp ' + operation, [...runtime, 'file', 'values-json'], [], 'Supply {id, revision} in a JSON file. Save requires config and omits revision for a new service.');
command('agent tool native', [...runtime, 'workspace-id', 'workspace-path', 'preset'], [], 'Read native tools for an existing directory or registered workspace and its preset.');
command('agent tool business', runtime, [], 'Read the business tools available in the current Runtime context.');
command('agent tool show', [...runtime, 'agent-id'], [slot('agent-id')], 'Read configured tools, inheritance and available native/business catalogs for an agent.');
command('agent tool set', [...runtime, 'agent-id', 'expected-revision', 'values', 'values-json', 'file'], [slot('agent-id')], 'Save explicit nativeTools, assistantTools or mcpServers arrays at an observed revision; newly discovered tools are never automatically selected.');
command('agent workspace status', [...runtime, 'agent-id', 'workspace-path'], [slot('agent-id')], 'Inspect a delivered workspace inventory and detect missing or modified files without writing.');
for (const action of ['browse', 'create', 'register']) command(`agent workspace ${action}`, [...runtime, 'values', 'values-json', 'file'], [],
  action === 'browse' ? 'Browse a Runtime-side directory from a JSON request.' : action === 'create' ? 'Create a directory on the Runtime host from a JSON request.' : 'Register an existing Runtime-side directory as a workspace from a JSON request.');
command('data query', [...api, 'entity', 'query', 'query-json', 'file', 'page', 'page-size', 'search', 'fields', 'filter', 'filter-json', 'sort', 'no-total'], [slot('entity')], 'Query runtime records using a complete JSON request or individual query options.');
command('data get', [...api, 'entity', 'id'], [slot('entity'), slot('id')], 'Read one runtime record.');
command('data delete', [...api, 'entity', 'id'], [slot('entity'), slot('id')], 'Delete exactly one runtime record. Filters are not accepted.');
command('data create', [...api, 'entity', 'request-key', 'values', 'values-json', 'file'], [slot('entity')], 'Create one record; optional requestKey enables recovery on a server that supports keyed creation. No automatic retry.');
command('data creation-result', [...api, 'entity', 'request-key'], [slot('entity')], 'Read the original creation by --request-key without creating or retrying a record. Inspect status: unknown or completed.');
command('data update', [...api, 'entity', 'id', 'values', 'values-json', 'file'], [slot('entity'), slot('id')], 'Update one record; a full values envelope can include expectedValues.');
const requestInput = ['request-json', 'file'];
const recordTarget = [...api, 'entity', 'id'];
const paging = ['page', 'page-size'];
command('data capabilities', api, [], 'Read server query capabilities.');
command('data query-batch', [...api, ...requestInput], [], 'Query explicit objects in one platform batch request.');
for (const action of ['export', 'count', 'distinct', 'single', 'single-or-default', 'first', 'first-or-default'])
  command(`data ${action}`, [...api, 'entity', ...requestInput], [slot('entity')], `Read ${action} using the native query contract. --request-json supplies the complete query.`);
for (const action of ['batch-create', 'batch-update', 'batch-delete']) command(`data ${action}`, [...api, 'entity', ...requestInput], [slot('entity')], 'Use one native collection request with explicit records/recordIds and optional allOrNone. Never loops single-record writes.');
command('data field-options', [...api, 'entity', 'field', ...paging, 'search'], [slot('entity'), slot('field')], 'Read authorized field options.');
command('data original-values', [...recordTarget, 'fields'], [slot('entity'), slot('id')], 'Read original values for explicit comma-separated fields.');
command('data history', [...recordTarget, ...paging], [slot('entity'), slot('id')], 'Read visible record history.');
command('data owner-transfer', [...recordTarget, ...requestInput], [slot('entity'), slot('id')], 'Transfer the original record to ownerId through the native owner operation.');
for (const action of ['list', 'recipients', 'capability', 'eligibility', 'grant', 'update', 'revoke']) command(`data share ${action}`,
  [...recordTarget, ...(['list', 'recipients'].includes(action) ? paging : []), ...(action === 'recipients' ? ['search'] : []),
    ...(action === 'eligibility' ? ['user-id'] : []), ...(['update', 'revoke'].includes(action) ? ['share-id'] : []), ...(['grant', 'update'].includes(action) ? requestInput : [])],
  [slot('entity'), slot('id'), ...(['update', 'revoke'].includes(action) ? [slot('share-id')] : [])], 'Read or change one record share through its native permission checks.');
command('data export-capabilities', [...api, 'entity'], [slot('entity')], 'Read server file export limits.');
command('data export-file', [...api, 'entity', 'application', ...requestInput, 'out'], [slot('entity')], 'Export authorized records as XLSX using a complete query/options request; --out must be a new file.');
command('file upload', [...api, 'file', 'uploader-id', 'name'], [slot('file')], 'Upload raw file bytes with an authorized service credential and explicit uploader ID; no automatic retry.');
command('file show', [...api, 'id'], [slot('id')], 'Read metadata of the authorized original file.');
command('file preview', [...api, 'id'], [slot('id')], 'Read the authorized original file preview descriptor.');
command('file download', [...api, 'id', 'out'], [slot('id')], 'Download the complete authorized file to a new path and verify its native metadata length.');
command('file preview-asset', [...api, 'id', 'asset-id', 'out'], [slot('id'), slot('asset-id')], 'Read one preview asset through its original file authorization, preserving an existing output.');
const importTarget = [...api, 'entity', 'application'];
const importJob = [...importTarget, 'job'];
const importWait = ['wait', 'wait-timeout', 'poll-interval'];
command('data import capabilities', importTarget, [slot('entity')], 'Read the current import fields, bindings, job availability and limits, including reasons when jobs are unavailable.');
command('data import template', [...importTarget, 'options-json', 'out'], [slot('entity')], 'Download a signed XLSX template through the original template service; job eligibility is checked when submitting a job.');
command('data import check', [...importTarget, 'options-json', 'file', 'request-id', ...importWait], [slot('entity')], 'Upload and check one complete XLSX without writing business records; preserve the request ID.');
command('data import list', [...importTarget, 'request-id', 'import-source-key', 'status', 'cursor', 'page-size'], [slot('entity')], 'List your jobs or find an interrupted upload by request ID.');
command('data import show', importJob, [slot('entity'), slot('job')], 'Read one job without starting or resuming it.');
command('data import wait', [...importJob, 'wait-timeout', 'poll-interval'], [slot('entity'), slot('job')], 'Wait for a job to need confirmation or finish; this does not confirm it.');
command('data import rows', [...importJob, 'view-version', 'cursor', 'page-size', 'action', 'source-row', 'match-value'], [slot('entity'), slot('job')], 'Read one authorized page of preview or result rows.');
command('data import issues', [...importJob, 'view-version', 'cursor', 'page-size', 'code', 'source-row'], [slot('entity'), slot('job')], 'Read one authorized page of issues.');
command('data import confirm', [...importJob, 'plan-revision', ...importWait], [slot('entity'), slot('job')], 'Confirm the reviewed revision for chunked execution. Earlier successful chunks remain if a later chunk fails.');
for (const action of ['pause', 'cancel']) command(`data import ${action}`, [...importJob, ...importWait], [slot('entity'), slot('job')],
  action === 'pause' ? 'Request a pause that can be continued.' : 'End this import while keeping already committed records.');
command('data import resume', [...importJob, 'plan-revision', 'action', ...importWait], [slot('entity'), slot('job')], 'Continue a paused job or recheck its uncommitted sources; recheck requires a new confirmation.');
command('data import download', [...importJob, 'purpose', 'out'], [slot('entity'), slot('job')], 'Download result, issues, maintenance or remaining XLSX without overwriting the destination.');
for (const action of ['ensure', 'show', 'path']) command('security tokens ' + action, [], [], 'Manage local test token aliases without printing token values.');
for (const action of ['create', 'ensure']) command(`security user ${action}`, [...api, 'user', 'name', 'values', 'values-json', 'file'], [slot('user', ['name'])],
  action === 'ensure' ? 'Reuse an existing platform user unchanged, or create a missing user from JSON. Does not create an OIDC identity.' : 'Create a platform user from JSON; use ensure to reuse fixed test accounts. Does not create an OIDC identity.');
command('security permissions catalog', api, [], 'Read the actual permission names before preparing a permission set.');
for (const action of ['create', 'ensure']) command(`security permission-set ${action}`, [...api, 'permission-set', 'name', 'values', 'values-json', 'file'], [slot('permission-set', ['name'])],
  action === 'ensure' ? 'Reuse an existing permission set unchanged, or create a missing set from JSON. Does not grant permissions.' : 'Create a permission set from JSON; permissions and user bindings are separate operations.');
for (const [kind, members] of [['user', ['role', 'permission-set']], ['role', ['permission-set']], ['permission-set', ['permission']]]) {
  command(`security ${kind} show`, [...api, kind, 'name'], [slot(kind, ['name'])], 'Read the selected security resource.');
  for (const member of members) for (const action of ['grant', 'revoke']) {
    const names = { role: 'roles', 'permission-set': 'permission-sets', permission: 'permissions' }[member];
    command(`security ${kind} ${action}-${member}`, [...api, kind, 'name', names, 'names'], [slot(kind, ['name'])], `Change ${member} relationships; the server enforces authorization.`);
  }
}
const host = ['server', 'scope', 'profile', 'timeout', ...credentials];
command('user settings get', [...api, 'setting'], [slot('setting')], 'Read your Workforce send-shortcut or unread-badge preference.');
command('user settings set', [...api, 'setting', 'value'], [slot('setting')], 'Set your Workforce send-shortcut (enter|ctrlEnter) or unread-badge (true|false).');
command('host tenant member ensure', [...host, 'tenant-id', 'user-id'], [slot('tenant-id'), slot('user-id')], 'Reuse the same tenant member unchanged, or add an existing global user as an ordinary member. Does not create a global identity.');
command('app login', [...target, 'exchange', 'device', 'no-browser'], [], 'Compatibility alias for auth login.');
command('app logout', ['server', 'tenant', 'profile', 'exchange'], [], 'Compatibility alias for auth logout.');
command('app init', ['namespace', 'label', 'dir'], [], 'Create source.json without overwriting a file.');
command('project init', ['namespace', 'label', 'dir'], [], 'Create xrain-project.json and ignore rules, preserving existing files and creating no business records.');
command('project assemble', ['project', 'release'], [], 'Assemble current explicit project inputs offline into .artifacts/; module scripts use project-locked esbuild.');
command('project build', [...app, 'project', 'release'], [], 'Assemble current inputs, build through the platform and retain a new original in .artifacts/appkg/. No import, installation or publication.');
command('project function publish', [...app, 'project', 'key', 'release', 'update'], [], '从项目源码发布租户函数，创建或复用不可变版本。目标定义不同时先报告租户、函数及具体差异，本次不向平台写入；--update 用本地项目定义更新目标租户的同一函数来源，不自动切换应用选版、修改宿主配置或写入业务记录。');
command('project function test', [...app, 'project', 'key', 'version-id', 'cases'], [], 'Test an explicit published version with project JSON cases and business assertions. Does not publish or select a version; ordinary functions retain their SDK effects.');
command('app check', [...app, 'source'], [], 'Build and validate remotely without saving; use build alone when an artifact is needed.');
command('app build', [...app, 'source', 'output'], [], 'Build remotely, validate the returned package, and save it exclusively.');
command('app publish', [...app, 'exchange', 'file'], [slot('file')], 'Publish an existing application package without automatic retries.');
command('app status', [...app, 'exchange', 'package'], [], 'Read published applications and version history. JSON mode always returns an array.');
command('app capabilities', app, [], 'Read the current platform identity’s package submission, review, publication, installation and application-creation capabilities.');
command('app candidates', app, [], 'Read package candidates visible to the current platform publisher or reviewer; this does not install or publish them.');
command('app list', [...app, 'exchange'], [], 'List visible platform packages, or browse the independent market with --exchange.');
command('app versions', [...app, 'exchange', 'package'], [slot('package')], 'List versions of an exact package ID; availability for installation is decided by the platform.');
const wait = ['wait', 'wait-timeout', 'poll-interval'];
for (const action of ['show', 'versions', 'manifest', 'components', 'download', 'rename', 'publication', 'unpublish'])
  command(`market ${action}`, [...app, 'exchange', 'package', ...(['manifest', 'components', 'download', 'publication'].includes(action) ? ['version-id'] : []),
    ...(['manifest', 'components', 'download'].includes(action) ? ['out'] : []), ...(action === 'rename' ? ['label'] : []),
    ...(['publication', 'unpublish'].includes(action) ? ['expected-published-version'] : [])], [slot('package')],
  'Use an independent market session and exact package/version. Publication requires the observed version or literal null; downloads verify identity and digest.');
command('app import', [...app, 'package', 'version-id'], [slot('package')], 'Import an exact version from the platform-configured market; does not install or publish. --version-id is required.');
command('app import-file', [...app, 'file'], [slot('file')], 'Import one validated local appkg through the existing Host/platform session. Does not install or publish.');
command('app components', [...app, 'package', 'version-id'], [slot('package')], 'Read components of one exact package version.');
command('app withdraw', [...app, 'package', 'request-id'], [slot('package')], 'Withdraw the original submission request without replacing the package version.');
command('app uninstall', [...app, 'installation', 'request-json', 'file', 'request-id', 'expected-revision', ...wait], [slot('installation')], 'Uninstall the original installation through a recoverable operation; --wait observes the same operation.');
for (const action of ['components', 'history', 'check']) command(`app installation ${action}`, [...app, 'installation', ...(action === 'history' ? ['page', 'page-size'] : [])], [slot('installation')], 'Inspect installed components, original operation history or runtime checks without starting another install.');
command('app component restore', [...app, 'installation', 'id', 'expected-revision'], [slot('installation'), slot('id')], 'Restore the exact original component at an observed installation revision.');
command('app policy preview', [...app, 'installation'], [slot('installation')], 'Read proposed policy effects without applying them.');
command('app policy apply', [...app, 'installation', 'request-json', 'file', 'request-id', 'expected-revision', ...wait], [slot('installation')], 'Apply explicitly chosen policy version, bindings and confirmations at the observed revision.');
command('app operation policy-apply', [...app, 'operation', 'request-json', 'file', 'expected-revision', ...wait], [slot('operation')], 'Convert policy on the original operation using the observed revision and targetPolicyVersion.');
const installInput = ['package', 'version-id', 'expected-revision', 'maintain-installed-version', 'request-json', 'file'];
command('app preview', [...app, ...installInput], [slot('package')], 'Inspect installation or upgrade changes without applying them. Supply versionId via --version-id or --request-json.');
command('app install', [...app, ...installInput, 'request-id', ...wait], [slot('package')], 'Install or upgrade an exact version using server preflight. --wait tracks completion; request IDs allow recovery without resubmission.');
command('app installation show', [...app, 'installation'], [slot('installation')], 'Read the installed version, revision and active/latest operation IDs.');
command('app operation show', [...app, 'operation'], [slot('operation')], 'Read the original operation, including required inputs; successful inspection does not mean installation succeeded.');
command('app operation wait', [...app, 'operation', 'wait-timeout', 'poll-interval'], [slot('operation')], 'Poll the original operation until success, required input, failure, cancellation or timeout. Never writes.');
command('app operation resolve', [...app, 'operation', 'request-json', 'file', 'expected-revision', ...wait], [slot('operation')], 'Submit chosen bindings, configuration and impact confirmations to the original waiting operation. Current expectedRevision is required.');
command('app operation retry', [...app, 'operation', 'request-json', 'file', 'expected-revision', 'request-id', ...wait], [slot('operation')], 'Retry a failed operation with a new request ID; the platform checks its original revision.');
command('app operation continue', [...app, 'operation', ...wait], [slot('operation')], 'Explicitly resume an interrupted executing operation; --wait then tracks the same operation.');
command('app operation cancel', [...app, 'operation'], [slot('operation')], 'Cancel a pending or waiting operation when the platform permits it.');
command('batch', ['file'], [slot('file')], 'Run a JSON array of command argument arrays in this process; stop at the first failure.');
for (const operation of managementOperations) command(operation.path, [...api, ...operationOptions(operation)], routeParameters(operation.route).map(name => slot(name)),
  operation.description ?? `${operation.method} through the native management API. ${operation.input ? '--request-json supplies the original server DTO; writes are never replayed.' : 'The server enforces the original scope and permissions.'}`);
for (const operation of workforceOperations) command(operation.path, [...target, 'workforce', ...(!operation.native ? ['application-id'] : []), ...(operation.native ? credentials : ['auth']), ...routeParameters(operation.route),
  ...(operation.input || operation.audio ? ['request-json', 'file'] : []), ...(operation.expectedRevision ? ['expected-revision'] : []), ...(operation.waitRun ? ['wait-timeout', 'poll-interval'] : []), ...(operation.query ? ['query-json'] : []), ...(operation.upload ? ['file'] : []), ...(operation.download ? ['out'] : []), ...(operation.browser ? ['no-browser'] : [])], routeParameters(operation.route).map(name => slot(name)),
  operation.description ?? (operation.native ? 'Use the original application publication API and authorized executor credential. Preserve the sender application, target and clientMessageId; accepted is not saved.' :
  operation.audio ? 'Transcribe a local 16 kHz mono PCM WAV with --file; optional --request-json selects providerId/language. Without --file, pass the native audioBase64 request JSON.' :
  'Use the explicit Workforce CLI host API, current platform session and exact application. Native Task, message and schedule rules remain in force.'));
for (const operation of applicationUserOperations) command(operation.path, [...target, 'app-url', 'application-id', 'auth', ...routeParameters(operation.route),
  ...(operation.input ? ['request-json', 'file'] : []), ...(operation.query ? ['query-json'] : [])], routeParameters(operation.route).map(name => slot(name)),
  operation.description ?? 'Use the original application with its actual application ID and your saved platform session. Mail assistance does not save or send; mail app draft explicitly saves a new draft.');

function words(args) {
  return args.commands.map((word, index) => {
    const lower = word.toLowerCase();
    return index === 1 && args.command(0) === 'security' ? ({ users: 'user', roles: 'role', 'permission-sets': 'permission-set' }[lower] ?? lower) : lower;
  });
}
export function findCommand(args) {
  const input = words(args);
  return specs.filter(spec => spec.words.every((word, i) => input[i] === word)).sort((a, b) => b.words.length - a.words.length)[0];
}
export function validateCommand(args) {
  const spec = findCommand(args);
  if (!spec) throw new CliError('Unknown or incomplete command. Run --help.', { code: 'invalid_command' });
  for (const name of args.options.keys()) if (!spec.options.includes(name))
    throw new CliError(`--${name} is not supported by '${spec.path}'.`, { code: 'invalid_arguments', hint: `Run ${spec.path} --help.` });
  const operands = args.commands.slice(spec.words.length);
  for (const operand of spec.operands) {
    const supplied = [operand.name, ...operand.aliases].filter(name => args.has(name));
    if (supplied.length > 1) throw new CliError(`Choose one option for ${operand.name}.`, { code: 'invalid_arguments' });
    const value = supplied.length ? args.value(supplied[0]) : operands.shift();
    if (value === undefined && !operand.optional) throw new CliError(`--${operand.name} is required.`, { code: 'invalid_arguments', hint: `Run ${spec.path} --help.` });
    if (value !== undefined) args.options.set(operand.name, value);
  }
  if (operands.length) throw new CliError(`Unexpected positional argument for '${spec.path}'.`, { code: 'invalid_arguments', hint: `Run ${spec.path} --help.` });
  const management = managementOperations.find(item => item.path === spec.path);
  const applicationUser = applicationUserOperations.find(item => item.path === spec.path);
  if (['auth tenants', 'auth switch-tenant'].includes(spec.path) && args.has('auth') && args.value('auth') !== 'session') throw new CliError('Enterprise discovery and switching use your saved platform login.', { code: 'invalid_arguments' });
  if (spec.path === 'auth password change') {
    if (args.has('auth') && args.value('auth') !== 'session') throw new CliError('Password change uses your saved tenant login.', { code: 'invalid_arguments' });
    args.required('request-json', args.value('file'));
  }
  if (applicationUser) {
    args.required('app-url');
    if (applicationUser.input && !args.has('request-json') && !args.has('file')) throw new CliError('--request-json or --file is required.', { code: 'invalid_arguments' });
    if (args.has('auth') && args.value('auth') !== 'session') throw new CliError('Application workflows use your saved platform session.', { code: 'invalid_arguments' });
  }
  if (management) {
    for (const option of Object.values(management.headers ?? {})) args.required(option);
    if (management.input && !args.has('request-json') && !args.has('file')) throw new CliError('--request-json or --file is required.', { code: 'invalid_arguments' });
    if (management.credentialOutput) args.required('out');
  }
  if (spec.path === 'app component restore') {
    const value = args.required('expected-revision');
    if (!/^[0-9]+$/.test(value) || !Number.isSafeInteger(Number(value))) throw new CliError('--expected-revision must be a nonnegative safe integer.', { code: 'invalid_arguments' });
  }
  if (spec.path === 'app components') args.required('version-id');
  if (spec.path === 'app withdraw') args.required('request-id');
  if (spec.path === 'file upload') args.required('uploader-id');
  if (spec.path.startsWith('workforce ')) {
    args.required('workforce');
    const operation = workforceOperations.find(row => row.path === spec.path);
    if (operation.upload) args.required('file');
    if (operation.download) args.required('out');
    if (operation.audio && !args.has('file') && !args.has('request-json')) throw new CliError('--file or --request-json is required.', { code: 'invalid_arguments' });
    if (operation.input && !operation.optionalInput && !args.has('request-json') && !args.has('file')) throw new CliError('--request-json or --file is required.', { code: 'invalid_arguments' });
    if (!operation.native && args.has('auth') && args.value('auth') !== 'session') throw new CliError('Workforce uses a matching saved platform session.', { code: 'invalid_arguments' });
  }
  if (['file download', 'file preview-asset', 'data export-file'].includes(spec.path)) args.required('out');
  if (spec.path.startsWith('anbang quotation ')) {
    args.required('workforce');
    if (args.has('auth') && args.value('auth') !== 'session') throw new CliError('Quotation verification uses the matching saved tenant session.', { code: 'invalid_arguments' });
    if (spec.path.endsWith(' defaults')) args.required('out');
  }
  if (spec.path.startsWith('market ')) {
    args.required('exchange');
    if (spec.path === 'market download') args.required('out');
    if (['market manifest', 'market components', 'market download', 'market publication'].includes(spec.path)) args.required('version-id');
    if (['market publication', 'market unpublish'].includes(spec.path)) args.required('expected-published-version');
    if (spec.path === 'market rename') args.required('label');
  }
  if (['agent run start', 'agent ephemeral generate'].includes(spec.path) && !args.has('message') && !args.has('message-file')) throw new CliError('Supply --message or --message-file.', { code: 'invalid_arguments' });
  const exclusive = names => {
    if (names.filter(name => args.has(name)).length > 1) throw new CliError(`Use only one of ${names.map(name => '--' + name).join(', ')}.`, { code: 'invalid_arguments' });
  };
  if (['agent run start', 'agent ephemeral generate'].includes(spec.path)) exclusive(['message', 'message-file']);
  if (args.has('scope') && (!['host', 'tenant'].includes(args.value('scope')) || args.value('scope') === 'host' && args.has('tenant')))
    throw new CliError('--scope must be tenant or host; Host connections cannot select --tenant.', { code: 'invalid_arguments' });
  if (spec.path === 'auth login' && args.value('scope') === 'host' && !args.has('native'))
    throw new CliError('Host login requires --native.', { code: 'invalid_arguments' });
  if (spec.path.startsWith('user settings ')) {
    const setting = args.required('setting');
    const choices = { 'send-shortcut': ['enter', 'ctrlEnter'], 'unread-badge': ['true', 'false'] };
    if (!Object.hasOwn(choices, setting)) throw new CliError('Supported personal settings: send-shortcut, unread-badge.', { code: 'invalid_arguments' });
    if (spec.path.endsWith(' set') && !choices[setting].includes(args.required('value')))
      throw new CliError(`--value must be ${choices[setting].join(' or ')}.`, { code: 'invalid_arguments' });
  }
  if (spec.path === 'auth login') {
    if (args.has('native')) {
      args.required('user');
      if (!args.has('password-stdin') || args.has('device') || args.has('no-browser') || args.has('exchange'))
        throw new CliError('Native login requires --user and --password-stdin and cannot be combined with browser, device or market login.', { code: 'invalid_arguments' });
    } else if (args.has('user') || args.has('password-stdin')) {
      throw new CliError('--user and --password-stdin require --native.', { code: 'invalid_arguments' });
    }
  }
  if (spec.path === 'auth login-as') {
    args.required('user');
    args.required('save-profile');
    if (args.has('auth') && args.value('auth') !== 'session')
      throw new CliError('Administrator proxy login uses the saved platform session; --auth must be session.', { code: 'invalid_arguments' });
  }
  exclusive(['application-id', 'personal']);
  if (spec.path === 'data creation-result') args.required('request-key');
  if (['data create', 'data creation-result'].includes(spec.path) && args.has('request-key')) creationKey(args.value('request-key'));
  if (args.has('runtime')) origin(args.value('runtime'));
  if (spec.path === 'data query') {
    exclusive(['query', 'query-json', 'file']); exclusive(['filter', 'filter-json']);
    if (['query', 'query-json', 'file'].some(name => args.has(name)) && ['page', 'page-size', 'search', 'fields', 'filter', 'filter-json', 'sort', 'no-total'].some(name => args.has(name)))
      throw new CliError('A complete query JSON request cannot be combined with individual query options.', { code: 'invalid_arguments' });
  }
  if (['data create', 'data update', 'security user create', 'security user ensure', 'security permission-set create', 'security permission-set ensure'].includes(spec.path)) exclusive(['values', 'values-json', 'file']);
  if (spec.path.startsWith('data import ')) {
    const importAction = spec.words[2];
    const requireOption = name => {
      if (!args.has(name)) throw new CliError(`--${name} is required.`, { code: 'invalid_arguments' });
      return args.value(name);
    };
    if (['template', 'download'].includes(importAction)) requireOption('out');
    if (importAction === 'check') requireOption('file');
    for (const name of ['job', 'request-id']) if (args.has(name) && !/^[0-9a-f]{32}$/i.test(args.value(name)))
      throw new CliError(`--${name} must be 32 hexadecimal characters.`, { code: 'invalid_arguments' });
    if (args.has('page-size') && args.integer('page-size') > 200) throw new CliError('--page-size cannot exceed 200.', { code: 'invalid_arguments' });
    if (args.has('source-row')) args.integer('source-row');
    if (args.has('application') && (args.value('application').length > 100 || args.value('application') !== args.value('application').trim() || /[\x00-\x1f\x7f,]/.test(args.value('application'))))
      throw new CliError('--application is invalid.', { code: 'invalid_arguments' });
    if (importAction === 'confirm') { requireOption('plan-revision'); args.integer('plan-revision'); }
    if (importAction === 'resume') {
      const revision = requireOption('plan-revision');
      if (!/^\d+$/.test(revision) || !Number.isSafeInteger(Number(revision))) throw new CliError('--plan-revision must be a nonnegative integer.', { code: 'invalid_arguments' });
      if (!['continue', 'recheck'].includes(requireOption('action'))) throw new CliError('--action must be continue or recheck.', { code: 'invalid_arguments' });
    }
    if (importAction === 'download' && !['result', 'issues', 'maintenance', 'remaining'].includes(requireOption('purpose')))
      throw new CliError('--purpose must be result, issues, maintenance or remaining.', { code: 'invalid_arguments' });
  }
  if (spec.path.startsWith('agent ')) {
    if (spec.options.includes('expected-revision') && spec.path !== 'agent publish' && (spec.path !== 'agent definition import' || args.has('agent-id') && !args.has('create'))) { args.required('expected-revision'); args.integer('expected-revision'); }
    if (spec.path === 'agent publish' && args.has('expected-revision') && (!/^\d+$/.test(args.value('expected-revision')) || !Number.isSafeInteger(Number(args.value('expected-revision'))))) throw new CliError('--expected-revision must be a nonnegative integer.', { code: 'invalid_arguments' });
    if (spec.options.includes('values-json')) exclusive(['values', 'values-json', 'file']);
    if (['agent definition update', 'agent config update', 'agent tool set', 'agent sidebar set', 'agent sidebar add', 'agent sidebar update', 'agent application set', 'agent workspace browse', 'agent workspace create', 'agent workspace register'].includes(spec.path) &&
        !['values', 'values-json', 'file'].some(name => args.has(name)) && !(['agent definition update', 'agent config update'].includes(spec.path) && args.has('workspace-path'))) throw new CliError('A JSON input is required.', { code: 'invalid_arguments' });
    if (spec.path === 'agent publish') {
      args.required('file'); args.required('source');
      if (args.has('expected-workspace-digest') && !/^(?:absent|unmanaged|[0-9a-f]{64})$/.test(args.required('expected-workspace-digest')))
        throw new CliError('Use the reviewed SHA-256, absent or unmanaged.', { code: 'invalid_arguments' });
    }
    if (spec.path === 'agent workspace status') args.required('workspace-path');
    if (spec.path === 'agent definition export') args.required('out');
    if (['agent definition build', 'agent definition check-file'].includes(spec.path)) args.required('file');
    if (spec.path === 'agent definition build') args.required('out');
    if (spec.path === 'agent definition prepare') args.required('file');
    if (['agent sidebar update', 'agent sidebar remove'].includes(spec.path)) args.required('entry-id');
    if (spec.path === 'agent sidebar catalog') args.required('workforce');
    if (spec.path === 'agent definition import') {
      args.required('file');
      if (args.has('expected-revision') && !args.has('agent-id')) throw new CliError('--expected-revision requires a target --agent-id.', { code: 'invalid_arguments' });
      if (args.has('create')) {
        args.required('agent-id');
        if (args.has('expected-revision')) throw new CliError('--create requires an absent ID and cannot be combined with --expected-revision.', { code: 'invalid_arguments' });
      }
    }
    if ((spec.path.startsWith('agent definition ') || spec.path === 'agent config update') && (args.has('workspace-path') !== args.has('preset')))
      throw new CliError('Select a directory with both --workspace-path and --preset.', { code: 'invalid_arguments' });
    if (spec.path === 'agent definition create' && !['name', 'values', 'values-json', 'file'].some(name => args.has(name)))
      throw new CliError('A definition name is required.', { code: 'invalid_arguments' });
    if (spec.path === 'agent directory' && args.has('mine') && args.has('application-id'))
      throw new CliError('--mine applies only to the personal directory.', { code: 'invalid_arguments' });
    if (spec.path === 'agent tool native') { exclusive(['workspace-id', 'workspace-path']); if (!args.has('workspace-path')) args.required('workspace-id'); args.required('preset'); }
    if (spec.path === 'agent policy set' && !['public', 'private'].includes(args.required('visibility')))
      throw new CliError('--visibility must be public or private.', { code: 'invalid_arguments' });
    if (spec.path === 'agent subscription decide' && !['approved', 'rejected', 'revoked'].includes(args.required('decision')))
      throw new CliError('--decision must be approved, rejected or revoked.', { code: 'invalid_arguments' });
    if (['agent chat start', 'agent chat send'].includes(spec.path)) {
      exclusive(['message', 'message-file']);
      if (!args.has('message') && !args.has('message-file') && !args.has('attach')) throw new CliError('--message, --message-file or --attach is required.', { code: 'invalid_arguments' });
    }
    if (spec.path === 'agent chat wait') args.required('request-id');
    if (spec.path === 'agent chat history' && ['through-seq', 'before-seq', 'page-size'].some(name => args.has(name))) {
      args.required('through-seq');
      for (const [name, minimum] of [['through-seq', -1], ['before-seq', 0]]) if (args.has(name)) {
        const value = args.value(name);
        if (!/^(?:0|[1-9][0-9]*|-1)$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < minimum)
          throw new CliError(`--${name} must be an integer of at least ${minimum}.`, { code: 'invalid_arguments' });
      }
      args.integer('page-size', 100);
    }
    if (spec.path === 'agent chat respond' && !['values', 'values-json', 'file'].some(name => args.has(name)))
      throw new CliError('A JSON response is required.', { code: 'invalid_arguments' });
  }
  if (spec.options.includes('request-json') && spec.path !== 'workforce speech transcribe') exclusive(['request-json', 'file']);
  if (spec.path === 'workforce schedule enable') exclusive(['expected-revision', 'request-json', 'file']);
  if (spec.options.includes('wait-timeout')) {
    if (!['app operation wait', 'data import wait', 'workforce schedule run wait'].includes(spec.path) && !spec.path.startsWith('agent chat ') && !args.has('wait') && (args.has('wait-timeout') || args.has('poll-interval')))
      throw new CliError('--wait-timeout and --poll-interval require --wait.', { code: 'invalid_arguments' });
    for (const name of ['wait-timeout', 'poll-interval']) if (args.integer(name, 1) > 86400)
      throw new CliError(`--${name} cannot exceed 86400 seconds.`, { code: 'invalid_arguments' });
  }
  if (spec.path.startsWith('security ') && / (?:grant|revoke)-/.test(spec.path)) exclusive(['names', 'roles', 'permission-sets', 'permissions']);
  if (args.has('exchange')) {
    exclusive(['server', 'exchange']);
    if (args.has('tenant') || args.has('scope') || args.has('bearer') || args.has('token-name') || args.has('token-file')) throw new CliError('Independent market commands use their own browser session, without platform scope, tenant or API token options.', { code: 'invalid_arguments' });
    if (args.has('device')) throw new CliError('Device login is available for the XRain platform, not the independent market.', { code: 'invalid_arguments' });
  }
  if (args.has('auth') && !['auto', 'session'].includes(args.value('auth')))
    throw new CliError('--auth must be auto or session.', { code: 'invalid_arguments' });
  if (args.has('token-file') && (args.has('bearer') || args.has('token-name')))
    throw new CliError('--token-file cannot be combined with --bearer or --token-name.', { code: 'invalid_arguments' });
  if (args.value('auth') === 'session' && (args.has('bearer') || args.has('token-name') || args.has('token-file')))
    throw new CliError('--auth session cannot be combined with --bearer, --token-file or --token-name.', { code: 'invalid_arguments' });
  args.timeout();
  return spec;
}

export function commandHelp(args) {
  const prefix = words(args);
  const exact = specs.find(spec => spec.words.length === prefix.length && spec.words.every((word, i) => prefix[i] === word));
  const selected = exact ? [exact] : specs.filter(spec => prefix.every((word, i) => spec.words[i] === word));
  if (!selected.length) throw new CliError('Unknown command. Run --help.', { code: 'invalid_command' });
  const title = prefix.length ? `XRain CLI: ${prefix.join(' ')}` : 'XRain CLI — self-contained Node.js client';
  const lines = [title, 'Usage: xrain-cli <command> [options] (or node <skill>/scripts/xrain-cli.mjs <command> [options])', ''];
  for (const spec of selected) {
    lines.push(spec.path + spec.operands.map(operand => ` ${operand.optional ? '[' : '<'}${operand.name}${operand.optional ? ']' : '>'}`).join(''));
    lines.push('  ' + spec.description);
    if (exact) lines.push('  Options: ' + spec.options.map(name => '--' + name).join(', '));
  }
  if (['data import', 'data import template', 'data import check', 'data export-file'].includes(prefix.join(' '))) lines.push('',
    'XLSX 填写与回导 · 详细流程见 references/records.md',
    '  模板或 roundTrip 导出 → 填写 → data import check → 核对 rows、issues 和 summary.clearedFields → confirm。',
    '  可回导导出将空值留白。回导用 filePurpose=recordMaintenance，匹配字段与 blankPolicy 须和生成文件时一致。',
    '  更新时缺列保留。空白默认保留原值（preserve），clear 会清空。整格填 __CLEAR__ 表示清空，不能作为普通文字导入。其他文字按原文填写，不要添加转义符。',
    '  记录 ID 和匹配值不能填 __CLEAR__。按 ID 匹配时留空可新增，填入不存在的 ID 会报错。',
    '  是非字段和 __delete 接受是/否、Yes/No、true/false、1/0。删除列填是才删除，留空或移除整行均不删除。',
    '  旧值可能覆盖新值。确认前核对新增、更新、恢复、清空和删除。多选从有选项变为空数组也计入清空。');
  if (exact?.path === 'host tenant create') lines.push('',
    '以 Host 管理员身份创建租户。tenant.json 至少填写名称，例如 {"name":"demo"}。',
    '  xrain-cli host tenant create --request-key demo-001 --request-json tenant.json',
    '环境一次配置 XRAIN_WORKFORCE_URL 为标准门户地址，与平台共用域名时可省略。也可用 --workforce 指定。',
    'XRAIN_WORKFORCE_ENROLLMENT_USER_ID 为环境专用的接单成员 ID。门户离线时，CLI 仍可创建租户并登记待办，租户管理员下次登录可续办。',
    '回执中 standardWorkforce.enabled 为 true 表示 Workforce 已受理，关闭 CLI 后系统仍会继续准备。',
    '用回执中的 tenantId 查看开通选择和修订号。',
    '  xrain-cli host tenant workforce show <tenantId>',
    '获准成员从原 Workforce 门户登录。若显示“Workforce 开通尚未完成”，可点击“继续开通 Workforce”。',
    '只创建租户、暂缓开通时加 --no-standard-workforce，或在请求文件中设置 "standardWorkforce": false。旧脚本仍可使用 --standard-workforce。',
    '回读同一次创建请保留原 --request-key 和租户资料。', '');
  if (!exact) lines.push('', 'Common where supported: --profile NAME --server URL --tenant ID --timeout SECONDS --json');
  if (!exact || exact.options.includes('timeout')) lines.push('HTTP requests have no default CLI deadline. Use --timeout SECONDS to limit a request explicitly; operation waiting budgets still apply.');
  if (!exact || exact.options.includes('bearer')) lines.push('Credentials: XRAIN_TOKEN (preferred over --bearer to avoid shell history); --auth session selects the saved session explicitly.');
  if (!exact || exact.options.includes('values-json') || exact.options.includes('query-json') || exact.path === 'batch') lines.push('JSON input: --values/--query/--filter JSON or @FILE; --values-json/--query-json/--filter-json FILE, or - for stdin. Batch input uses --file FILE|- .');
  if (exact?.path === 'workforce speech transcribe') lines.push('Speech: --file is the original PCM WAV, not a JSON alias. With --file, --request-json may select providerId/language; otherwise it supplies the complete native request.');
  else if (!exact || exact.options.includes('request-json')) lines.push('Request JSON: --request-json FILE|- (alias --file) accepts the API request. Do not repeat fields in JSON and command options.');
  if (prefix[0] === 'agent' || !exact) lines.push('Agent Runtime commands use the profile Runtime or an explicit --runtime ORIGIN. Definitions and platform subscriptions are separate; inspect --help for each command.');
  if (prefix[0] === 'agent' && prefix[1] === 'chat') lines.push('Chat waits for the submitted turn; a 202 acceptance is not completion. --wait-timeout defaults to 120 seconds. Use --message-file - for stdin and retain session/request IDs for recovery.');
  if (exact?.path === 'workforce schedule run wait') lines.push('Waiting: --wait-timeout SECONDS (default 120, maximum 86400) covers identity checks, response bodies and polling; --poll-interval SECONDS defaults to 1. --timeout remains the per-request limit.');
  else if (prefix[0] !== 'agent' && (!exact || exact.options.includes('wait-timeout'))) lines.push('Waiting: --wait-timeout SECONDS (default 300) bounds submission and polling; --poll-interval SECONDS (default 2). --timeout remains the per-request limit.');
  lines.push('auth login authenticates; login/profile set only save settings. Market login uses browser authentication.',
    'Runtime: Node.js >=22.12.0. No npm install or .NET SDK needed for the CLI; project module compilation uses the project locked esbuild dependency.');
  return lines.join('\n') + '\n';
}
