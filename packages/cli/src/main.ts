#!/usr/bin/env node
import { dispatch, prewarmCompiler } from '../../core/src/service.ts';
import { internalOperations, schemas, toolCatalog } from '../../core/src/operations.ts';
import { setPreviewOwner } from '../../core/src/preview/registry.ts';
import type { Operation } from '../../core/src/operations.ts';
import { failure, Fault } from '../../core/src/result.ts';
import { executeJob, failQueuedJob } from '../../core/src/jobs.ts';
import { loadProject } from '../../core/src/config.ts';
const argv = process.argv.slice(2);
const positional: Record<string, string[]> = {
  'project.init': ['directory'],
  'connection.add': ['name'],
  'connection.test': ['name'],
  'connection.remove': ['name'],
  'docs.search': ['query'],
  'docs.select': ['request'],
  'docs.read': ['id'],
  'jobs.status': ['id'],
  'jobs.cancel': ['id'],
  'artifacts.read': ['id'],
};
// Singular/plural and MCP-style aliases map onto the granular operations.
const groupAliases: Record<string, string> = { job: 'jobs', reference: 'docs' };
// Free-text positionals collect the remaining words: docs search interactive grid.
const variadic: Record<string, string> = { 'docs.search': 'query', 'docs.select': 'request' };
function operationFrom(args: string[]) {
  const first = groupAliases[args[0] ?? ''] ?? args[0];
  if (['doctor', 'version', 'setup', 'ship', 'status'].includes(first ?? '')) return { op: first!, start: 1 };
  return { op: [first, args[1]].join('.'), start: 2 };
}
const listed = (op: string) => !internalOperations.includes(op as Operation);
const selected = operationFrom(argv);
function knownHelpTarget() {
  const first = argv[0] ?? '';
  return (
    first.startsWith('-') ||
    first === 'mcp' ||
    selected.op in schemas ||
    // A command group alone (apexrest deploy --help) lists the general help.
    ((argv[1] ?? '-').startsWith('-') &&
      Object.keys(schemas).some((op) => op.startsWith((groupAliases[first] ?? first) + '.')))
  );
}
const booleans = new Set([
  'json',
  'yes',
  'nonInteractive',
  'offline',
  'dryRun',
  'acceptOracleLicense',
  'nativeOnly',
  'keepRuntime',
  'saved',
  'workingCopy',
  'includeUnresolved',
  'screenshotInbox',
  'reset',
  'all',
]);
const numbers = new Set([
  'pageConcurrency',
  'appId',
  'offset',
  'limit',
  'waitSeconds',
  'port',
  'sampleRows',
  'decisionTimeoutMs',
  'elapsedMs',
  'attempts',
  'timeoutSeconds',
]);
const BANNER = 'APEXREST for Codex and Claude Code — independent Oracle APEX developer tools';
const EXIT_CODES =
  'Exit codes: 0 success, 1 failed, 2 input, 3 dependency, 4 approval, 5 conflict, 6 unknown/cancelled.';
const TOOLCHAIN_PROJECT_HELP =
  "--project PATH installs the Node.js/Java/SQLcl its toolchain lock pins; without it, the current folder's project lock, else the built-in baseline.";
const command = (op: string) => op.replace('.', ' ');
const flag = (name: string) => '--' + name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
interface FieldDef {
  type: string;
  innerType?: { def: FieldDef; description?: string };
  entries?: Record<string, string>;
}
type Field = { def: FieldDef; description?: string };
/** The innermost zod definition (under optional/default) and the first description on the way. */
function unwrap(field: Field) {
  let def = field.def;
  let description = field.description;
  while (def.innerType) {
    description ??= def.innerType.description;
    def = def.innerType.def;
  }
  return { def, description };
}
/** Boolean options are bare flags, from the list above or from their zod type. */
const isFlag = (name: string, field: Field | undefined) =>
  booleans.has(name) || (field !== undefined && unwrap(field).def.type === 'boolean');
const optionColumn = 32;
/** Value placeholder and description of one option, read from its zod field. */
function optionLine(name: string, field: Field) {
  const { def, description } = unwrap(field);
  const value = isFlag(name, field)
    ? ''
    : def.type === 'enum' && def.entries
      ? ' ' + Object.values(def.entries).join('|')
      : numbers.has(name)
        ? ' N'
        : name === 'confirmation' ||
            name === 'requests' ||
            name === 'operations' ||
            name === 'statements' ||
            name === 'components' ||
            name === 'entries' ||
            (name === 'request' && def.type !== 'string') ||
            (name === 'query' && def.type !== 'string')
          ? ' JSON'
          : def.type === 'array'
            ? ' VALUE...'
            : name === 'project' || /(?:Dir|File)$/.test(name)
              ? ' PATH'
              : ' VALUE';
  const text = '  ' + flag(name) + value;
  return description ? text.padEnd(optionColumn) + ' ' + description : text;
}
function help() {
  const key = selected.op as Operation;
  const first = groupAliases[argv[0] ?? ''] ?? argv[0] ?? '';
  const lines = [BANNER];
  if (!first.startsWith('-') && schemas[key]) {
    // One command: its usage, description and options only.
    const shape = schemas[key].shape as Record<string, Field>;
    const args = (positional[key] ?? []).map((p) => ` <${p}>`).join('');
    lines.push(`Usage: apexrest ${command(key)}${args} [options]`);
    const described = toolCatalog.find((tool) => tool.operation === key)?.description;
    if (described) lines.push('', described);
    lines.push(
      '',
      'Options:',
      ...Object.keys(shape).map((name) => optionLine(name, shape[name]!)),
      '  --json'.padEnd(optionColumn) + ' Emit one compact JSON result.',
    );
  } else if (first && !first.startsWith('-') && first !== 'mcp') {
    // A command group alone (apexrest deploy --help) lists the group's commands.
    lines.push(
      `Usage: apexrest ${first} <command> [options]`,
      '',
      ...Object.keys(schemas)
        .filter((op) => listed(op) && op.startsWith(first + '.'))
        .map((op) => '  ' + command(op)),
      '',
      `Run apexrest ${first} <command> --help for the command's options.`,
    );
  } else
    lines.push(
      'Usage: apexrest <command> [options]',
      '',
      ...Object.keys(schemas)
        .filter(listed)
        .map((x) => '  ' + command(x)),
      '  job status|cancel <id>   (alias of jobs ...)',
      '  mcp                      (stdio MCP server for Codex and Claude Code)',
      '',
      'apexrest <command> --help shows that command’s options.',
      '--json emits one structured JSON result; diagnostics use stderr.',
      'Use --project PATH for project operations. Environment never defaults.',
      'ship --env NAME --mode plan|apply|recover --user-request TEXT validates, plans and (apply) imports with a plan-bound grant.',
    );
  if (key === 'project.author')
    lines.push(
      '',
      'Use --project PATH --request JSON. Start with {"version":1,"kind":"snapshot"}.',
      'The bundled resources/schemas/author.schema.json covers draft/finalize, pack, changeSet, module, repair, commit and recover.',
      'Multi-page changeSet requests render independent pages in worker threads (pageConcurrency 1..8, default 4).',
      'Review and commit the digest, then pass the returned ship.authorPlan to ship --author-plan.',
      'Experimental workers action plan accepts a module or changeSet planDigest. Review contractDigest before run.',
      'Experimental workers concurrency defaults to 1. Only commit:true writes the validated revision. Exchange is an offline coordinator protocol.',
      'See the work skill references/author.md for examples and boundaries. Shipping remains separate.',
    );
  if (key === 'apex.sync')
    lines.push(
      '',
      '--env NAME --action init|status|changes|refresh|invalidate',
      'status is local only. changes exports once and lists files changed on the server since the checkpoint; it writes nothing. init reuses a valid baseline; refresh refuses dirty sources.',
      'The initial SQL backup restores the baseline only. Interrupted imports require reconciliation.',
    );
  if (key === 'apex.diff')
    lines.push('', '--comparison auto|live: auto uses an active local checkpoint; live explicitly exports.');
  if (key === 'docs.search')
    lines.push(
      '',
      '--corpus apexlang|components|patterns|blocks|blueprints selects the offline catalog (default: apexlang).',
      'Filter with --kind, --family and --version; follow nextResultOffset using --offset for more hits.',
    );
  if (key === 'docs.read')
    lines.push(
      '',
      'Read a result ID, grammar:production-name, component: ID or pattern: ID.',
      'Follow nextOffset using --offset; catalog navigationOffset recovers all dependency links.',
    );
  if (key === 'project.scaffold')
    lines.push(
      '',
      'Use --design-file or --design JSON for up to ten public Jev requests. Keep SQL and identifiers in --spec-file.',
      'Reuse the returned appliedSpec as --spec-file for later display edits. No deployment is performed.',
      '--preview check checks the saved revision. start serves it locally. review also opens a local screenshot inbox.',
      '--preview draft or draft-review serves an isolated copy without writing project source. Omit --env.',
      'Reuse draftSpec in draft mode to iterate. Omit draft mode and design to save it without another model call.',
      'Preview findings are separate from a successful write. Retry only the preview if it fails.',
    );
  if (key === 'docs.select')
    lines.push(
      '',
      'Select components from concise page needs. Uses project decisionApi settings, otherwise local retrieval.',
      'OpenAI receives the request and public descriptions. TypeSafe Jev (26.2) selects components and display settings.',
      'Jev --component tunes an existing type. --screenshot sends one reviewed local PNG/JPEG only with allowScreenshots.',
    );
  if (key === 'panel.status')
    lines.push(
      '',
      'Read-only local snapshot: settings, connections, Git changes, sync state, jobs and deployment journal.',
      'No server, worker, job or database call is started. Same as: apexrest status --detail project --project PATH --json',
    );
  if (key === 'jobs.status')
    lines.push(
      'Use --wait-seconds N (up to 120) to wait for an existing job without repeated status calls (default: immediate).',
    );
  if (key === 'ship')
    lines.push(
      '',
      'mode plan: validate with the Oracle compiler, read the target and write .apexrest/plans/ship-<id>.json for review.',
      'mode apply: DEV/QA/TEST only. Records a deploy grant bound to this project, target and plan digest with the',
      "user's literal --user-request, imports with backup/drift/identity checks, verifies, then",
      'removes the grant. Production deployment/restore is unsupported. Remote risky SQL needs confirmation bound to the exact saved plan.',
    );
  if (key === 'ship' || key === 'deploy.plan')
    lines.push(
      '',
      '--author-plan DIGEST selects only the pages from the last local author commit at that exact revision.',
      '--page-concurrency 1..4 bounds concurrent imports for independent APEX 26.2 pages (default 2). Use 1 for one native batch.',
      '--import-mode auto|full|files|none defaults to auto: select eligible changed APEXlang files, or review full-import reasons.',
      'full forces whole-application import. files requires --files PATH1 PATH2; paths are relative to the application source directory.',
      'none deploys only pending migrations and changed package scripts, without backup or application import.',
      'Applied migrations and package scripts unchanged since their last successful run are not executed again.',
      'The plan records the exact import scope. Apply never expands a reviewed file selection to a full import.',
    );
  if (key === 'status')
    lines.push(
      '',
      '--detail doctor probes local tools; --detail project (default) prints the read-only project snapshot.',
    );
  if (key === 'apex.validate')
    lines.push(
      '',
      'Runs in-process and returns structured diagnostics (file, line, column, type, hint).',
      '--source-dir PATH validates any folder with application.apx, without apexrest.json. Its own',
      '.apex/apexlang.json is used, else that of the nearest project application; otherwise it fails.',
    );
  if (key === 'preview.status' || key === 'preview.stop')
    lines.push(
      '',
      'Sees previews of every APEXREST process: this one, a foreground preview start and MCP hosts.',
      '--source-dir selects one application folder, --project every preview inside the project, --port one port.',
      key === 'preview.stop'
        ? 'Without a selector stop targets the current project application; --all stops every preview. A foreground\n' +
            'preview start is stopped with SIGTERM; MCP-hosted previews are stopped from their own session.\n' +
            'Stopping nothing fails with PREVIEW_NOT_RUNNING (status not_found, exit 2).'
        : 'Without a selector status lists every running preview.',
    );
  if (key === 'dependencies.install')
    lines.push(
      '',
      'Install managed Node.js, Java and SQLcl without registering the plugin.',
      'Preview: apexrest dependencies install --dry-run',
      'Install: apexrest dependencies install --yes',
      '--accept-oracle-license records separate consent to the Oracle terms shown in the preview.',
      '--offline uses cached downloads; --home and --cache-dir select managed storage.',
      TOOLCHAIN_PROJECT_HELP,
    );
  if (key === 'setup' || key === 'plugin.install' || key === 'plugin.update')
    lines.push(
      '',
      TOOLCHAIN_PROJECT_HELP,
      '--version is the APEXREST package version, not the toolchain profile.',
    );
  if (key === 'dependencies.uninstall')
    lines.push(
      '',
      'Preview: apexrest dependencies uninstall --dry-run',
      'Remove managed tools: apexrest dependencies uninstall --yes',
      'Preserves external runtimes, projects, saved connections and cache.',
      'Node.js required by the APEXREST launcher or plugin is retained.',
    );
  if (key === 'connection.list' || key === 'connection.test')
    lines.push('', '--saved uses the SQLcl connection store directly, without an APEXREST reference.');
  if (key === 'connection.add')
    lines.push(
      '',
      '--sqlcl-name is a saved direct Oracle connection. ORDS uses --ords-url and --ords-username.',
      'ORDS SQLcl connections cannot be saved in the SQLcl connection store.',
      'APEXREST saves ORDS settings and credentials locally at plugin level, across projects.',
      'Use --password-file PATH to read the password from a local file; omit it to keep an existing password.',
      'Example: apexrest connection add --name REF --ords-url https://msboard.apex.rest/ords/megasport/ --ords-username megasport --password-file PATH --json',
      'Configure each project read/deploy reference. Updating ORDS preserves its direct SQLcl alias.',
    );
  if (key === 'settings.configure' || key === 'settings.status')
    lines.push(
      '',
      'Machine-wide settings in APEXREST_HOME/settings.json for every project and host on this computer.',
      'apexrest settings configure --decision-api on|off --catalog on|off --usage-log on|off --json',
      '--decision-api: default OpenAI Decisions selection; a project decisionApi in apexrest.json overrides it.',
      'The global default reads the key only from the environment variable named by --api-key-env.',
      '--catalog off: reference search, read and select return CATALOG_DISABLED.',
      '--usage-log on: record operation duration and actual Decisions tokens locally; off by default.',
      'settings status adds catalog sizes and recent projects; APEXREST_USAGE=0 disables local usage records.',
    );
  if (key === 'usage.status' || key === 'usage.import')
    lines.push(
      '',
      'Local opt-in usage records in APEXREST_HOME/usage-log.json; at most 1000 entries.',
      'apexrest usage import --host codex|claude --file /abs/native-run.jsonl [--elapsed-ms N] [--counter-mode cumulative-session] --json',
      'Codex defaults to one completed fresh turn. Resumed or multi-turn session totals require explicit cumulative-session mode; any supplied elapsed time must cover the whole session.',
      'Import actual codex exec --json or claude -p --output-format json|stream-json counters; contents are never logged.',
      'Exact captures deduplicate; compatible cumulative revisions replace one known session entry. Unknown or overlapping counter scopes are refused.',
      'Historical records without a session identity remain unchanged. Host counters and plugin operation timings have separate scopes.',
      'MCP tool processes cannot observe the host model token usage. Missing counters remain unavailable.',
    );
  if (key === 'sqlcl.configure' || key === 'sqlcl.status')
    lines.push(
      '',
      'Select the Oracle backend for CLI and APEXREST MCP operations; existing sessions keep their mode.',
      'apexrest sqlcl configure --mode cli|mcp --database-transport direct|ords --json',
      'cli: SQLcl subprocess (default). mcp: official SQLcl stdio server (sql -mcp).',
      'direct: Oracle listener connection (default). ords: SQLcl OREST over HTTP(S), without port 1521.',
      'ORDS uses SQLcl CLI; select --mode cli with --database-transport ords.',
      'Configure the ORDS URL, username and password for each reference using connection add.',
      '--mcp-restrict-level 4|1: 4 is the default; 1 explicitly permits scripts but blocks host commands.',
      'Saved in APEXREST_HOME/sqlcl.json. No connection, download or Codex registration is changed.',
      'SQLcl MCP can write its own database audit log on connected operations. No silent CLI fallback.',
    );
  lines.push('', EXIT_CODES);
  console.log(lines.join('\n'));
}
try {
  if (argv.includes('--help') || argv.includes('-h')) {
    if (!knownHelpTarget())
      throw new Fault(
        'INVALID_INPUT',
        `Unknown command: ${argv.filter((a) => !a.startsWith('-')).join(' ')}. Use apexrest --help.`,
        2,
      );
    help();
  } else if (!argv.length) help();
  else if (argv[0] === '--job-worker') {
    if (argv.length !== 3) throw new Fault('INVALID_INPUT', 'Invalid internal job request.', 2);
    try {
      await executeJob(await loadProject(argv[1]!), argv[2]!, dispatch);
    } catch (error) {
      // The development broker took this job first: nothing to do and nothing to record.
      if (error instanceof Fault && error.code === 'JOB_ALREADY_CLAIMED') process.exit(0);
      // A worker that cannot begin (project or request errors) never ran
      // the operation; record that instead of leaving the job queued.
      await failQueuedJob(argv[1]!, argv[2]!, error).catch(() => undefined);
      throw error;
    }
  } else if (argv[0] === '--broker') {
    if (argv.length !== 2) throw new Fault('INVALID_INPUT', 'Invalid internal broker request.', 2);
    const { runBroker } = await import('../../core/src/broker.ts');
    const project = await loadProject(argv[1]!);
    await runBroker(project, dispatch);
    // The broker owns the compiler for queued intents. This is offline only.
    prewarmCompiler(project.root);
    // The broker serves until it is stopped or idle; its server keeps the process alive.
    await new Promise(() => undefined);
  } else if (argv[0] === 'mcp') {
    if (argv.length !== 1) throw new Fault('INVALID_INPUT', 'mcp accepts no arguments.', 2);
    const { startMcp } = await import('../../mcp/src/server.ts');
    await startMcp();
  } else {
    const selectedOp = argv[0] === '--version' ? { op: 'version', start: 1 } : selected;
    if (!(selectedOp.op in schemas)) throw new Fault('INVALID_INPUT', 'Unknown command. Use --help.', 2);
    const schema = schemas[selectedOp.op as Operation];
    const input: Record<string, unknown> = {};
    let index = 0,
      rest: string | undefined;
    for (let i = selectedOp.start; i < argv.length; i++) {
      const token = argv[i]!;
      if (token.startsWith('--')) {
        const name = token.slice(2).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
        if (name === 'json') continue;
        if (!(name in schema.shape) || name in input)
          throw new Fault('INVALID_INPUT', `Unknown or duplicate option: ${token}`, 2);
        if (isFlag(name, (schema.shape as Record<string, Field>)[name])) input[name] = true;
        else {
          const value = argv[++i];
          if (!value || value.startsWith('--'))
            throw new Fault('INVALID_INPUT', `Missing value for ${token}`, 2);
          if (name === 'files' || name === 'pages' || name === 'ids') {
            const files = [value];
            while (argv[i + 1] && !argv[i + 1]!.startsWith('--')) files.push(argv[++i]!);
            input[name] = files;
          } else if (
            name === 'confirmation' ||
            name === 'requests' ||
            name === 'operations' ||
            name === 'statements' ||
            name === 'components' ||
            name === 'design' ||
            name === 'entries' ||
            (name === 'request' &&
              ['project.recipe', 'project.author', 'project.context'].includes(selectedOp.op)) ||
            (name === 'query' && selectedOp.op === 'lov.edit')
          ) {
            try {
              input[name] = JSON.parse(value);
            } catch {
              if (name === 'design') throw new Fault('INVALID_INPUT', 'Design must be a JSON object.', 2);
              throw new Fault(
                'INVALID_INPUT',
                name === 'requests'
                  ? 'Metadata requests must be a JSON array of scoped requests.'
                  : 'Confirmation must be a JSON object bound to the reviewed plan digest.',
                2,
              );
            }
          } else input[name] = numbers.has(name) ? Number(value) : value;
        }
      } else {
        const field = positional[selectedOp.op]?.[index];
        if (field && !(field in input)) {
          index++;
          input[field] = token;
          if (variadic[selectedOp.op] === field) rest = field;
        } else if (!field && rest) input[rest] = input[rest] + ' ' + token;
        else throw new Fault('INVALID_INPUT', `Unexpected argument: ${token}`, 2);
      }
    }
    // This process exists only to serve the preview, so other processes may stop it (preview stop).
    const servesPreview =
      ['preview.start', 'compose.workflow', 'compose.resume'].includes(selectedOp.op) ||
      (selectedOp.op === 'project.scaffold' &&
        ['start', 'review', 'draft', 'draft-review'].includes(String(input.preview)));
    if (servesPreview) setPreviewOwner('cli');
    // A one-shot ship apply goes to a running development broker (resident compiler) when there
    // is one; otherwise this process prepares and applies it ("cold CLI").
    let result =
      selectedOp.op === 'ship'
        ? await (await import('../../core/src/ship-intent.ts')).shipThroughBroker(input, dispatch)
        : undefined;
    if (!result) {
      result = await dispatch(selectedOp.op, input);
      if (
        selectedOp.op === 'ship' &&
        input.mode === 'apply' &&
        result.data &&
        typeof result.data === 'object'
      )
        result = { ...result, data: { ...(result.data as object), provenance: 'cold-cli' } };
    }
    console.log(JSON.stringify(result, null, argv.includes('--json') ? 0 : 2));
    process.exitCode = result.exitCode;
    // The preview server keeps this process alive until it is interrupted.
    if (
      result.ok &&
      servesPreview &&
      (selectedOp.op === 'preview.start' ||
        (selectedOp.op === 'project.scaffold'
          ? (result.data as { preview?: { url?: string } })?.preview?.url
          : (result.data as { preview?: unknown })?.preview))
    )
      process.stderr.write('Preview running. Press Ctrl+C to stop.\n');
  }
} catch (e) {
  const result = failure(selected.op, e);
  console.log(JSON.stringify(result));
  process.exitCode = result.exitCode;
}
