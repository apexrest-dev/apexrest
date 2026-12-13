import { VERSION } from '../../core/src/version.ts';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  compilerPrewarmed,
  dispatch,
  prewarmCompiler,
  shutdownOracle,
  waitsForCompilerPrewarm,
} from '../../core/src/service.ts';
import { schemas, toolCatalog } from '../../core/src/operations.ts';
import type { Operation } from '../../core/src/operations.ts';
import { failure, Fault } from '../../core/src/result.ts';
import { parse, loadProject } from '../../core/src/config.ts';
import { JobService, settleInlineJobs } from '../../core/src/jobs.ts';
import { toolOutput } from './output.ts';
import {
  jobToolResult,
  jobWaitSeconds,
  runJobTool,
  shipWaitSeconds,
  prepareShipApplyPlan,
} from './job-tools.ts';
import {
  codexShipWaitSeconds,
  codexStatusWaitSeconds,
  hostFromClient,
  mcpHost,
  type McpHost,
} from './wait-policy.ts';
export { hostFromClient } from './wait-policy.ts';

const absoluteProject = z
  .string()
  .min(1)
  .max(4096)
  .refine(
    (value) =>
      path.isAbsolute(value) &&
      (process.platform !== 'win32' || /^(?:[A-Za-z]:[\\/]|[\\/]{2}[^\\/]+[\\/][^\\/]+)/.test(value)),
    'Provide the absolute project directory containing apexrest.json; the plugin runs from its installation directory.',
  )
  .describe('Absolute project root outside plugin cache.');

// Tools that work without a project: references are offline, status/doctor and
// project init/connections operate on the managed home.
// apex.validate needs a project only when no absolute sourceDir names the folder.
const projectOptional = new Set<Operation>(['reference', 'status', 'project', 'apex.validate']);
// MCP hosts may launch this process from a plugin cache. Keep this constraint
// at the transport boundary so the CLI retains its current-directory behavior.
function buildMcpSchemas(host?: McpHost) {
  const result = new Map<Operation, z.ZodType<Record<string, unknown>>>();
  for (const { operation, long } of toolCatalog) {
    const schema = schemas[operation];
    const transportSchema =
      'project' in schema.shape
        ? schema.safeExtend({
            project: projectOptional.has(operation) ? absoluteProject.optional() : absoluteProject,
          })
        : schema;
    const boundarySchema =
      operation === 'project'
        ? transportSchema.safeExtend({
            directory: absoluteProject.describe('Absolute directory for init.').optional(),
            passwordFile: absoluteProject.describe('Absolute private password file.').optional(),
            envFile: absoluteProject.describe('Absolute ignored local ENV credential file.').optional(),
          })
        : operation === 'apex.validate'
          ? transportSchema
              .safeExtend({
                sourceDir: z
                  .string()
                  .max(4096)
                  .refine((value) => path.isAbsolute(value), 'sourceDir must be an absolute path.')
                  .describe('Absolute app folder')
                  .optional(),
              })
              .refine(
                (input: Record<string, unknown>) =>
                  input.project !== undefined || input.sourceDir !== undefined,
                {
                  message: 'Provide project or an absolute sourceDir.',
                  path: ['project'],
                },
              )
          : operation === 'job' && host === 'codex'
            ? transportSchema.safeExtend({ waitSeconds: codexStatusWaitSeconds })
            : transportSchema;
    result.set(
      operation,
      long
        ? boundarySchema.safeExtend({
            waitSeconds:
              operation === 'ship'
                ? host === 'codex'
                  ? codexShipWaitSeconds
                  : shipWaitSeconds
                : jobWaitSeconds,
          })
        : boundarySchema,
    );
  }
  return result;
}
export const mcpSchemas = buildMcpSchemas();
let codexSchemas: ReturnType<typeof buildMcpSchemas> | undefined;
function schemasForHost(host?: McpHost) {
  if (host !== 'codex') return mcpSchemas;
  return (codexSchemas ??= buildMcpSchemas('codex'));
}
/** The advertised catalog and request parser must use the same client identity. */
export function mcpSchemasForClient(clientName?: string, registeredHost?: string) {
  return schemasForHost(mcpHost(clientName, registeredHost));
}
/** MCP supplies the schema dialect. A UUID format already describes the generated UUID pattern. */
function advertisedInput(schema: z.ZodType<Record<string, unknown>>) {
  const { $schema: _dialect, ...input } = z.toJSONSchema(schema, { target: 'draft-7', io: 'input' });
  for (const field of Object.values(input.properties ?? {})) {
    if (typeof field === 'object' && field.format === 'uuid') delete field.pattern;
  }
  return input as Tool['inputSchema'];
}
function toolsForHost(host?: McpHost): Tool[] {
  const selected = schemasForHost(host);
  return toolCatalog.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: advertisedInput(selected.get(t.operation)!),
    annotations: {
      readOnlyHint: t.readOnly,
      destructiveHint: t.destructive ?? false,
      idempotentHint: t.readOnly,
      openWorldHint: t.openWorld ?? false,
    },
  }));
}
export function listTools(clientName?: string, registeredHost?: string): Tool[] {
  return toolsForHost(mcpHost(clientName, registeredHost));
}
/** Database writes remain in a detached worker. */
export function detachedJob(operation: Operation, _input: Record<string, unknown>) {
  const tool = toolCatalog.find((t) => t.operation === operation);
  return tool?.worker ?? false;
}

export async function startMcp() {
  const server = new Server({ name: 'apexrest-apex', version: VERSION }, { capabilities: { tools: {} } });
  // MCP clients may pass a reduced environment; the initialize clientInfo names
  // the host, so peer review can pick the other vendor without an explicit input.
  server.oninitialized = () => {
    const host = hostFromClient(server.getClientVersion()?.name);
    if (host && !process.env.APEXREST_HOST) process.env.APEXREST_HOST = host;
  };
  let catalog: { host: McpHost | undefined; tools: Tool[] } | undefined;
  const runtime = path.join(path.dirname(fileURLToPath(import.meta.url)), 'apexrest.mjs');
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    const name = server.getClientVersion()?.name;
    const host = mcpHost(name, process.env.APEXREST_HOST);
    if (!catalog || catalog.host !== host) catalog = { host, tools: toolsForHost(host) };
    return { tools: catalog.tools };
  });
  server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
    const tool = toolCatalog.find((t) => t.name === request.params.name);
    let result;
    let project: string | undefined;
    try {
      if (!tool) throw new Fault('UNKNOWN_TOOL', 'Tool is not in the catalog.', 2);
      const name = server.getClientVersion()?.name;
      const host = mcpHost(name, process.env.APEXREST_HOST);
      const selected = schemasForHost(host);
      const shipWait = host === 'codex' ? codexShipWaitSeconds : shipWaitSeconds;
      const input = parse(selected.get(tool.operation)!, request.params.arguments ?? {});
      project = typeof input.project === 'string' ? input.project : undefined;
      const localSync = tool.operation === 'apex.sync' && input.action === 'status';
      const planOnly = tool.operation === 'ship' && input.mode === 'plan';
      const peerStatus = tool.operation === 'peer' && input.action === 'status';
      const inProcess = localSync || planOnly || peerStatus;
      if (inProcess) delete input.waitSeconds;
      // Operations that compile wait for a running compiler preload instead of starting beside it;
      // the local preview does not wait for it (see waitsForCompilerPrewarm).
      if (project && waitsForCompilerPrewarm(tool.operation, input)) await compilerPrewarmed(project);
      if (tool.long && !inProcess) {
        const jobs = new JobService(await loadProject(String(input.project)));
        // Routing of a ship apply without a saved plan is explicit: with a running development
        // broker, a captured intent is prepared and applied there (its resident compiler); without
        // one, this warm MCP process plans with its own compiler and a worker applies the plan, so
        // no second compiler starts only to move planning elsewhere.
        const { liveBroker } = await import('../../core/src/broker.ts');
        const resident =
          tool.operation === 'ship' &&
          input.mode === 'apply' &&
          typeof input.plan !== 'string' &&
          !!(await liveBroker((await loadProject(String(input.project))).root));
        if (resident) {
          // Queue a ship intent before any export or compiler work: the job prepares (validate,
          // plan) and applies it under one claim, so a superseded edit pays for neither and a
          // database write survives MCP termination. Configuration refusals stay immediate.
          const { waitSeconds } = input;
          const { captureShipIntent } = await import('../../core/src/ship-intent.ts');
          const ctx = await loadProject(String(input.project));
          const intent = await captureShipIntent(ctx, {
            env: String(input.env),
            userRequest: String(input.userRequest),
            ...(input.importMode ? { importMode: input.importMode as 'auto' | 'full' | 'files' } : {}),
            ...(typeof input.authorPlan === 'string' ? { authorPlan: input.authorPlan } : {}),
            ...(typeof input.pageConcurrency === 'number' ? { pageConcurrency: input.pageConcurrency } : {}),
            ...(Array.isArray(input.files) ? { files: input.files as string[] } : {}),
            client: 'mcp',
          });
          const job = await runJobTool(
            jobs,
            'ship.intent',
            { project: input.project, env: input.env, intent: intent.id, waitSeconds },
            runtime,
            extra.signal,
            { waitSchema: shipWait },
          );
          result = jobToolResult('ship.intent', job);
          result = {
            ...result,
            operation: 'ship',
            data: {
              ...(result.data as object),
              intent: { id: intent.id, revision: intent.revision, capturedAt: intent.createdAt },
              provenance: 'resident-mcp',
            },
          };
        } else if (tool.operation === 'ship' && input.mode === 'apply') {
          // A saved reviewed plan: the apply worker checks that exact plan before its grant.
          const { waitSeconds } = input;
          const planned = await prepareShipApplyPlan(input, (domainInput) =>
            dispatch('ship', domainInput, extra.signal),
          );
          if (!planned.ok) result = planned;
          else {
            const planPath = (planned.data as { planPath: string }).planPath;
            const job = await runJobTool(
              jobs,
              'ship.apply',
              {
                project: input.project,
                env: input.env,
                plan: planPath,
                userRequest: input.userRequest,
                confirmation: input.confirmation,
                waitSeconds,
              },
              runtime,
              extra.signal,
              { waitSchema: shipWait },
            );
            result = jobToolResult('ship.apply', job);
            result = {
              ...result,
              operation: 'ship',
              data: { ...(result.data as object), plan: planned.data, provenance: 'warm-mcp' },
            };
          }
        } else {
          const inline = detachedJob(tool.operation, input)
            ? undefined
            : (operation: string, domainInput: Record<string, unknown>) =>
                jobs.startInline(operation, domainInput, (op, args, signal, progress) =>
                  dispatch(op, args, signal, progress),
                );
          result = jobToolResult(
            tool.operation,
            // The boundary schema already allows ship its longer wait (recover included); use the same bound here.
            await runJobTool(jobs, tool.operation, input, runtime, extra.signal, {
              ...(inline ? { inline } : {}),
              ...(tool.operation === 'ship' ? { waitSchema: shipWait } : {}),
            }),
          );
        }
      } else result = await dispatch(tool.operation, input, extra.signal);
    } catch (e) {
      result = failure(tool?.operation ?? 'unknown', e);
    }
    // The first tool call of a session names the project: load its compiler while the agent works.
    if (project && result.ok && tool?.operation !== 'compose' && tool?.operation !== 'job')
      prewarmCompiler(project);
    return toolOutput(result, project);
  });
  const transport = new StdioServerTransport();
  // Pooled SQLcl sessions and in-process jobs belong to this process: settle
  // local jobs and close sessions when the host closes the transport.
  const shutdown = async () => {
    await settleInlineJobs();
    await shutdownOracle();
  };
  for (const signal of ['SIGTERM', 'SIGINT'] as const)
    process.once(signal, () => {
      void shutdown().finally(() => process.exit(0));
    });
  await server.connect(transport);
  server.onclose = () => {
    void shutdown().finally(() => process.exit(0));
  };
}
