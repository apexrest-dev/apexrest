import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  browserModeSchema
} from "./chunk-IONRYNQR.mjs";
import {
  assertValidationInstallation,
  composeMaterialize,
  composeMaterializeInput,
  composePlan,
  composePlanInput,
  effectiveInventory,
  journal,
  metadataInputSchema,
  readPlan,
  receiptMetrics
} from "./chunk-F7VXTPFS.mjs";
import {
  JOB_WAIT_MAX_SECONDS
} from "./chunk-VZ7C6MXG.mjs";
import {
  designSchema
} from "./chunk-WCJHXDFL.mjs";
import {
  blueprintSchema,
  digest,
  loadCatalog
} from "./chunk-2WSBDMUP.mjs";
import {
  ordsUrl,
  ordsUsername,
  savedConnectionName
} from "./chunk-PHS35Y35.mjs";
import {
  databaseTransport,
  sqlclMode,
  sqlclRestriction
} from "./chunk-AKTUATR4.mjs";
import {
  applicationManifest,
  previewPages
} from "./chunk-Q4KSO6XS.mjs";
import {
  correlationId,
  spanned
} from "./chunk-X2WCE2OT.mjs";
import {
  recordRevision,
  revisionOf,
  sourceInventory
} from "./chunk-U6H22PJL.mjs";
import {
  readDocument,
  safePath,
  semanticDigest
} from "./chunk-6CFHBQDL.mjs";
import {
  loadProject,
  refName,
  relativePath,
  toolchainProfile
} from "./chunk-GLADIMS7.mjs";
import {
  exists,
  hash,
  inventory,
  readJson,
  withLock,
  writeJson
} from "./chunk-WNEH6APA.mjs";
import {
  Fault,
  external_exports
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/composer/workflow.ts
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
var workflowInput = external_exports.strictObject({
  project: composePlanInput.shape.project,
  intent: external_exports.literal("local-generation"),
  outcome: external_exports.enum(["compiler-valid", "preview"]),
  blueprint: relativePath.default("app.blueprint.yaml"),
  profile: composePlanInput.shape.profile,
  operationId: external_exports.uuid().optional()
});
var resumeInput = external_exports.strictObject({
  project: composePlanInput.shape.project,
  operationId: external_exports.uuid()
});
var operationSchema = external_exports.strictObject({
  version: external_exports.literal(1),
  id: external_exports.uuid(),
  project: digest,
  request: workflowInput.omit({ project: true, operationId: true }),
  startedAt: external_exports.string(),
  attempts: external_exports.number().int().nonnegative(),
  plan: external_exports.strictObject({
    file: relativePath,
    digest,
    artifactId: external_exports.uuid(),
    validatedAt: external_exports.string(),
    inputDigest: digest,
    compiler: external_exports.string(),
    validationReceipt: receiptMetrics.optional()
  }).optional(),
  written: external_exports.strictObject({
    revision: digest,
    at: external_exports.string(),
    status: external_exports.enum(["materialized", "no-op", "reconciled"])
  }).optional(),
  preview: external_exports.strictObject({
    status: external_exports.enum(["failed", "cancelled", "ready"]),
    at: external_exports.string(),
    reason: external_exports.string().optional()
  }).optional()
});
var timestamp = () => (/* @__PURE__ */ new Date()).toISOString();
function checkCancellation(signal, id) {
  if (signal?.aborted)
    throw new Fault("CANCELLED", "Local generation cancelled.", 6, "cancelled", { operationId: id });
}
async function checkFinal(ctx, plan, operation) {
  const app = await safePath(ctx.root, ctx.config.application.sourceDir);
  const proof = operation.plan;
  if (proof.inputDigest !== revisionOf(effectiveInventory(ctx, plan)) || proof.inputDigest !== revisionOf(await inventory(app)) || plan.configurationDigest !== semanticDigest((await loadProject(ctx.root)).config) || plan.toolchainDigest !== hash(await readFile(await safePath(ctx.root, ctx.config.toolchain.lockFile))) || plan.blueprintDigest !== semanticDigest(await readDocument(ctx.root, plan.blueprintPath, blueprintSchema)) || plan.catalogDigest !== (await loadCatalog(ctx.root)).digest)
    throw new Fault(
      "COMPOSITION_DRIFT",
      "Sources, blueprint, configuration or compiler input changed. Review a new plan.",
      5,
      "conflict"
    );
  const revision = revisionOf(await sourceInventory(ctx));
  if (operation.written && revision !== operation.written.revision)
    throw new Fault("COMPOSITION_DRIFT", "Project revision changed since materialization.", 5, "conflict");
  return revision;
}
async function startLocal(ctx, pages, signal) {
  const { previewCheck, previewStart } = await import("./chunk-VQOKGQG6.mjs");
  const check = await previewCheck(ctx.root, pages ? { pages } : {}, signal);
  if (check.counts.error || check.pages.length === 0 || check.pages.some((page) => page.error || !page.bytes))
    throw new Fault("PREVIEW_RENDER_FAILED", "The local preview did not render the requested pages.", 1);
  const server = await previewStart(ctx.root, {});
  return {
    url: server.url,
    reused: server.reused,
    checkedPages: check.pages.map((p) => p.id),
    counts: check.counts,
    limitation: server.note
  };
}
async function composeWorkflow(ctx, input, oracle, signal, startPreview = startLocal) {
  const { project: _project, operationId, ...request } = input;
  const id = operationId ?? external_exports.uuid().safeParse(correlationId()).data ?? randomUUID();
  const file = await safePath(ctx.root, `.apexrest/composer/workflows/${id}.json`);
  const project2 = hash(ctx.root);
  return withLock(file + ".lock", async () => {
    let state;
    if (await exists(file)) {
      state = operationSchema.parse(await readJson(file));
      if (state.id !== id || state.project !== project2 || "intent" in request && semanticDigest(request) !== semanticDigest(state.request))
        throw new Fault(
          "OPERATION_CONFLICT",
          "The operation belongs to another request or project.",
          5,
          "conflict"
        );
    } else {
      if (!("intent" in request))
        throw new Fault("OPERATION_NOT_FOUND", "No local workflow with this operation ID.", 2);
      state = { version: 1, id, project: project2, request, startedAt: timestamp(), attempts: 0 };
    }
    const save = () => writeJson(file, state);
    state.attempts++;
    await save();
    checkCancellation(signal, id);
    if (!state.plan) {
      const out = `.apexrest/workflows/${id}/plan.json`;
      const planned = await spanned(
        "planning",
        () => composePlan(
          ctx,
          composePlanInput.parse({
            out,
            blueprint: state.request.blueprint,
            profile: state.request.profile
          }),
          oracle,
          signal
        )
      );
      if (planned.status !== "materializable" || planned.qualification !== "offline-compiler")
        throw new Fault("PLAN_BLOCKED", "Resolve Composer diagnostics before materializing.", 5, "blocked", {
          operationId: id,
          planDigest: planned.planDigest,
          artifactId: planned.artifactId,
          diagnostics: planned.diagnostics
        });
      const proof = planned.compiler;
      const plan2 = await readPlan(ctx, out, planned.planDigest);
      if (proof.status !== "passed" || proof.sourceDigest !== revisionOf(effectiveInventory(ctx, plan2)))
        throw new Fault("COMPOSITION_DRIFT", "The compiler result is for different input.", 5, "conflict");
      state.plan = {
        file: out,
        digest: planned.planDigest,
        artifactId: planned.artifactId,
        validatedAt: timestamp(),
        inputDigest: proof.sourceDigest,
        compiler: proof.compiler.version,
        ...proof.validationReceipt ? { validationReceipt: proof.validationReceipt } : {}
      };
      await save();
    }
    const plan = await readPlan(ctx, state.plan.file, state.plan.digest);
    if (plan.kind !== "composition" || plan.mode !== "offline" || plan.validation !== "compiler" || plan.status !== "materializable" || plan.blueprintPath !== state.request.blueprint || revisionOf(effectiveInventory(ctx, plan)) !== state.plan.inputDigest)
      throw new Fault("PLAN_TAMPERED", "Local workflow plan or proof changed.", 5);
    await assertValidationInstallation(
      oracle,
      state.plan.validationReceipt?.reference,
      state.plan.inputDigest
    );
    const previous = await journal(ctx);
    if (previous && previous.phase !== "completed")
      throw new Fault(
        "RECOVERY_REQUIRED",
        "Review the interrupted Composer journal and resume or restore it before continuing.",
        5,
        "conflict",
        { operationId: id }
      );
    if (!state.written) {
      checkCancellation(signal, id);
      const receiptFile = await safePath(ctx.root, ".apexrest/composer/receipt.json");
      const receipt = await exists(receiptFile) ? await readJson(receiptFile) : null;
      const committed = receipt?.planDigest === plan.digest && (previous?.plan.digest === plan.digest || !plan.operations.length);
      const result = committed ? "reconciled" : (await composeMaterialize(ctx, { plan: state.plan.file, expectedDigest: plan.digest }, signal)).status;
      if (result !== "no-op" && result !== "materialized" && result !== "reconciled")
        throw new Fault("RECOVERY_REQUIRED", "Unexpected Composer outcome. Inspect the journal.", 5);
      const revision = await checkFinal(ctx, plan, state);
      state.written = { status: result, at: timestamp(), revision };
      await save();
      await recordRevision(ctx.root, "validated", {
        revision,
        startedAt: state.startedAt,
        finishedAt: state.written.at,
        runId: id
      }).catch(() => void 0);
    }
    await checkFinal(ctx, plan, state);
    const manifest = await applicationManifest(ctx, plan.sourceInventory, effectiveInventory(ctx, plan), id);
    const pages = previewPages(manifest, state.plan.inputDigest);
    const summary = {
      operationId: id,
      planDigest: plan.digest,
      artifactId: state.plan.artifactId,
      profile: plan.lock?.compatibilityProfile,
      compiler: {
        status: "passed",
        version: state.plan.compiler,
        inputDigest: state.plan.inputDigest,
        at: state.plan.validatedAt,
        ...state.plan.validationReceipt ? { validationReceipt: state.plan.validationReceipt } : {}
      },
      materialization: state.written.status,
      revision: state.written.revision,
      manifest,
      changedPages: manifest.affectedPages,
      evidence: "offline-compiler",
      deployment: "not-run",
      browser: "not-observed",
      attempts: state.attempts,
      startedAt: state.startedAt
    };
    if (state.request.outcome === "compiler-valid")
      return {
        ...summary,
        status: "completed",
        completedAt: state.written.at,
        nextAction: "Review the local sources."
      };
    try {
      checkCancellation(signal, id);
      const preview = await startPreview(ctx, pages, signal);
      checkCancellation(signal, id);
      await checkFinal(ctx, plan, state);
      state.preview = { status: "ready", at: timestamp() };
      await save();
      return {
        ...summary,
        status: "completed",
        completedAt: state.preview.at,
        preview: { ...preview, status: "ready", scope: pages ? "pages" : "full" },
        evidence: "local-preview",
        nextAction: "Review the local preview."
      };
    } catch (error) {
      const cancelled = signal?.aborted || error instanceof Fault && error.status === "cancelled";
      const reason = error instanceof Fault ? error.code : "PREVIEW_FAILED";
      state.preview = { status: cancelled ? "cancelled" : "failed", at: timestamp(), reason };
      await save();
      throw new Fault(
        reason,
        "Local sources were materialized. Preview did not complete.",
        cancelled ? 6 : 1,
        cancelled ? "cancelled" : "failed",
        {
          ...summary,
          previewStatus: state.preview.status,
          compilerStatus: "passed",
          previewReason: reason,
          nextActions: [
            `After resolving the preview diagnostic, resume operationId ${id} in this project. Changed input requires a new plan.`
          ]
        }
      );
    }
  });
}

// packages/core/src/operations.ts
var project = external_exports.string().min(1).max(4096).optional();
var env = refName;
var base = { project };
var scaffoldPreview = external_exports.enum(["check", "start", "review", "draft", "draft-review"]);
var selectedImportPath = relativePath.refine(
  (file) => !/[\\*?\[\]]/.test(file) && !/^[A-Za-z]:/.test(file) && !file.startsWith("-") && file.split("/").every((part) => part !== "" && part !== "."),
  "Use normalized application-relative paths without globs or command flags"
);
var importOptions = {
  authorPlan: external_exports.string().regex(/^[a-f0-9]{64}$/u).optional().describe("Commit digest for its pages only."),
  pageConcurrency: external_exports.number().int().min(1).max(4).optional().describe("Import limit. Default 2, single batch 1."),
  mixedFile: relativePath.optional(),
  importMode: external_exports.enum(["auto", "full", "files", "none"]).default("auto"),
  files: external_exports.array(selectedImportPath).min(1).max(1e3).optional().describe("Application-relative paths for files mode.")
};
function checkImportOptions(value, ctx) {
  if (value.authorPlan && (value.plan || value.mode === "recover" || value.importMode !== "auto" || value.files || value.mixedFile))
    ctx.addIssue({
      code: "custom",
      path: ["authorPlan"],
      message: "Author delivery selects its own files. Do not combine with another scope, plan or recovery."
    });
  if (value.pageConcurrency !== void 0 && (value.plan || value.mode === "recover" || value.mixedFile || ["none", "full"].includes(value.importMode)))
    ctx.addIssue({
      code: "custom",
      path: ["pageConcurrency"],
      message: "Set pageConcurrency only when creating an auto or files plan."
    });
  if (value.mixedFile && (value.importMode !== "files" || value.files?.length !== 1 || value.mode && value.mode !== "plan"))
    ctx.addIssue({
      code: "custom",
      path: ["mixedFile"],
      message: "Use mixedFile with an explicit one-page plan. Apply the saved plan."
    });
  if (value.importMode === "files" !== (value.files !== void 0))
    ctx.addIssue({
      code: "custom",
      path: ["files"],
      message: "Supply files only with importMode files; files mode requires a nonempty list."
    });
  if (value.files && new Set(value.files.map((file) => file.replaceAll("\\", "/").replace(/^\.\//, ""))).size !== value.files.length)
    ctx.addIssue({ code: "custom", path: ["files"], message: "Selected file paths must be unique." });
}
var dependencies = {
  home: external_exports.string().optional(),
  yes: external_exports.boolean().default(false),
  nonInteractive: external_exports.boolean().default(false),
  offline: external_exports.boolean().default(false),
  cacheDir: external_exports.string().optional(),
  dryRun: external_exports.boolean().default(false),
  acceptOracleLicense: external_exports.boolean().default(false)
};
var previewSource = {
  ...base,
  sourceDir: external_exports.string().min(1).max(4096).optional().describe("APEXlang folder, default application.sourceDir")
};
var previewSelect = {
  ...previewSource,
  port: external_exports.number().int().min(1).max(65535).optional().describe("Port of a running preview")
};
var previewRun = {
  assetsDir: external_exports.string().min(1).max(4096).optional(),
  env: env.optional().describe(
    "DEV/QA/TEST environment of apexrest.json: application data and PL/SQL run in its Oracle database through the SQLcl saved connection; every request is rolled back"
  ),
  sampleRows: external_exports.number().int().min(0).max(200).optional().describe("Sample rows for auto-created missing tables")
};
var setup = {
  ...base,
  ...dependencies,
  from: external_exports.string().optional(),
  codexHome: external_exports.string().optional(),
  codex: external_exports.string().min(1).optional(),
  scope: external_exports.enum(["user", "project"]).default("user"),
  version: external_exports.string().optional(),
  nativeOnly: external_exports.boolean().default(false)
};
var schemas = {
  version: external_exports.strictObject({}),
  doctor: external_exports.strictObject(base),
  "sqlcl.status": external_exports.strictObject({}),
  "sqlcl.configure": external_exports.strictObject({
    mode: sqlclMode,
    mcpRestrictLevel: sqlclRestriction.optional(),
    databaseTransport: databaseTransport.optional()
  }),
  "panel.status": external_exports.strictObject(base),
  "settings.status": external_exports.strictObject({}),
  "settings.configure": external_exports.strictObject({
    decisionApi: external_exports.enum(["on", "off"]).optional().describe("Default OpenAI Decisions selection for projects without decisionApi"),
    apiKeyEnv: external_exports.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).optional().describe("Environment variable with the OpenAI key (default OPENAI_API_KEY)"),
    decisionTimeoutMs: external_exports.number().int().min(250).max(1e4).optional(),
    catalog: external_exports.enum(["on", "off"]).optional().describe("Reference catalog tools (search, read, select)"),
    usageLog: external_exports.enum(["on", "off"]).optional().describe("Opt-in local token counters and operation duration log")
  }),
  "usage.status": external_exports.strictObject({ limit: external_exports.number().int().min(1).max(1e3).default(20) }),
  "usage.import": external_exports.strictObject({
    host: external_exports.enum(["codex", "claude"]),
    file: external_exports.string().min(1).max(4096).describe("Native CLI JSON/JSON-lines output from one run"),
    counterMode: external_exports.enum(["cumulative-session"]).optional().describe("Explicitly identify complete Codex cumulative session captures, including resumed turns"),
    elapsedMs: external_exports.number().finite().min(0).max(7 * 864e5).optional().describe("Caller-measured elapsed time for that run")
  }),
  setup: external_exports.strictObject(setup),
  "dependencies.install": external_exports.strictObject({ ...base, ...dependencies }),
  "dependencies.uninstall": external_exports.strictObject({
    home: external_exports.string().optional(),
    dryRun: external_exports.boolean().default(false),
    yes: external_exports.boolean().default(false)
  }),
  "plugin.validate": external_exports.strictObject({ ...base, from: external_exports.string().optional() }),
  "plugin.install": external_exports.strictObject(setup),
  "plugin.update": external_exports.strictObject({ ...setup, version: external_exports.string().min(1) }),
  "plugin.uninstall": external_exports.strictObject({
    ...base,
    home: external_exports.string().optional(),
    codex: external_exports.string().min(1).optional(),
    keepRuntime: external_exports.boolean().default(false)
  }),
  "project.init": external_exports.strictObject({
    ...base,
    directory: external_exports.string().min(1),
    template: external_exports.enum(["blank-app", "customer-crm", "existing-app"]).default("blank-app"),
    alias: refName.optional(),
    profile: toolchainProfile.optional().describe("Starter APEX release. Defaults to the verified env or the latest reviewed profile."),
    env: env.optional().describe("Read the target release from this environment of --project. Omit for offline init.")
  }),
  "project.adopt": external_exports.strictObject({
    ...base,
    env,
    appId: external_exports.number().int().positive(),
    workingCopy: external_exports.boolean().default(false)
  }),
  "project.inspect": external_exports.strictObject({ ...base, detail: external_exports.enum(["full", "summary"]).default("full") }),
  "dev.start": external_exports.strictObject({ ...base }),
  "dev.status": external_exports.strictObject({ ...base }),
  "dev.stop": external_exports.strictObject({
    ...base,
    waitSeconds: external_exports.number().int().min(0).max(JOB_WAIT_MAX_SECONDS).default(30)
  }),
  "project.context": external_exports.strictObject({
    ...base,
    request: external_exports.record(external_exports.string(), external_exports.unknown()).optional(),
    page: external_exports.string().regex(/^\d{1,5}$/u).describe("Page number")
  }),
  "project.insert": external_exports.strictObject({
    ...base,
    page: external_exports.string().regex(/^\d{1,5}$/u).describe("Page number"),
    components: external_exports.record(external_exports.string(), external_exports.unknown()).describe("JSON scaffold fragment: {regions, items?, refreshes?}; see the scaffold guide"),
    expectedDigest: external_exports.string().regex(/^[a-f0-9]{64}$/u).optional(),
    dryRun: external_exports.boolean().default(false),
    context: external_exports.enum(["delta", "full", "none"]).default("delta").describe("Edited page context in the result: changed/inserted/removed targets (default), whole, none")
  }),
  "project.patch": external_exports.strictObject({
    ...base,
    page: external_exports.string().regex(/^\d{1,5}$/u).describe("Page number"),
    operations: external_exports.array(
      external_exports.strictObject({
        target: external_exports.string().min(1).max(300),
        property: external_exports.enum([
          "title",
          "label",
          "heading",
          "format",
          "sequence",
          "query",
          "visible",
          "template",
          "templateOptions",
          "column",
          "columnSpan",
          "startNewRow"
        ]),
        value: external_exports.string().max(1e5),
        columns: external_exports.array(
          external_exports.strictObject({
            name: external_exports.string().min(1).max(128),
            heading: external_exports.string().max(4e3).optional(),
            dataType: external_exports.enum(["varchar2", "number", "date", "timestamp"]).optional()
          })
        ).max(200).optional()
      })
    ).min(1).max(50).describe("JSON: [{target: page|region:ID|item:NAME|button:ID|column:REGION.COL, property, value}]"),
    expectedDigest: external_exports.string().regex(/^[a-f0-9]{64}$/u).optional().describe("Page file digest you read; required to write"),
    dryRun: external_exports.boolean().default(false),
    context: external_exports.enum(["delta", "full", "none"]).default("delta").describe("Edited page context in the result: changed/inserted/removed targets (default), whole, none")
  }),
  "project.edit": external_exports.strictObject({
    ...base,
    page: external_exports.string().regex(/^\d{1,5}$/u).describe("Page number"),
    operations: external_exports.array(
      external_exports.discriminatedUnion("op", [
        external_exports.strictObject({
          op: external_exports.literal("set"),
          target: external_exports.string().min(1).max(300),
          property: external_exports.enum([
            "title",
            "label",
            "heading",
            "format",
            "sequence",
            "query",
            "visible",
            "template",
            "templateOptions",
            "column",
            "columnSpan",
            "startNewRow"
          ]),
          value: external_exports.string().max(1e5),
          columns: external_exports.array(
            external_exports.strictObject({
              name: external_exports.string().min(1).max(128),
              heading: external_exports.string().max(4e3).optional(),
              dataType: external_exports.enum(["varchar2", "number", "date", "timestamp"]).optional()
            })
          ).max(200).optional()
        }),
        external_exports.strictObject({
          op: external_exports.literal("moveComponent"),
          component: external_exports.string().min(1).max(300).describe("item:NAME, button:ID or region:ID"),
          to: external_exports.strictObject({
            region: external_exports.string().min(1).max(255).optional(),
            slot: external_exports.string().min(1).max(64),
            sequence: external_exports.number().int().positive().optional()
          })
        }),
        external_exports.strictObject({
          op: external_exports.literal("bindLov"),
          item: external_exports.string().min(1).max(128),
          lov: external_exports.string().min(1).max(255).describe("Shared LOV id or name"),
          expectedLovDigest: external_exports.string().regex(/^[a-f0-9]{64}$/u).optional(),
          nullValue: external_exports.union([
            external_exports.literal(false),
            external_exports.strictObject({ display: external_exports.string().max(4e3), return: external_exports.string().max(4e3).optional() })
          ]).optional(),
          displayExtraValues: external_exports.boolean().optional(),
          cascade: external_exports.strictObject({
            parentItems: external_exports.array(external_exports.string().min(1).max(128)).min(1).max(20),
            itemsToSubmit: external_exports.array(external_exports.string().min(1).max(128)).max(50).optional(),
            parentRequired: external_exports.boolean().optional()
          }).nullable().optional()
        }),
        external_exports.strictObject({
          op: external_exports.literal("addDialogAction"),
          target: external_exports.strictObject({
            page: external_exports.number().int().min(1).max(99999),
            items: external_exports.record(external_exports.string().min(1).max(128), external_exports.string().max(4e3)).optional(),
            clearCache: external_exports.array(external_exports.number().int().min(1).max(99999)).max(30).optional()
          }),
          button: external_exports.strictObject({
            id: external_exports.string().min(1).max(255),
            label: external_exports.string().min(1).max(4e3),
            region: external_exports.string().min(1).max(255)
          }).optional(),
          link: external_exports.strictObject({
            region: external_exports.string().min(1).max(255),
            column: external_exports.string().min(1).max(128).optional(),
            linkText: external_exports.string().max(4e3).optional()
          }).optional(),
          refresh: external_exports.string().min(1).max(255).optional(),
          expectedTargetDigest: external_exports.string().regex(/^[a-f0-9]{64}$/u).optional()
        }),
        external_exports.strictObject({
          op: external_exports.literal("addColumn"),
          region: external_exports.string().min(1).max(255),
          sql: external_exports.string().max(1e5).describe("Complete SQL naming every column"),
          column: external_exports.strictObject({
            name: external_exports.string().min(1).max(128),
            heading: external_exports.string().max(4e3).optional(),
            dataType: external_exports.enum(["varchar2", "number", "date", "timestamp"]).optional(),
            format: external_exports.string().max(255).optional()
          }),
          after: external_exports.string().min(1).max(128).optional(),
          before: external_exports.string().min(1).max(128).optional()
        }),
        external_exports.strictObject({
          op: external_exports.literal("orderColumns"),
          region: external_exports.string().min(1).max(255),
          order: external_exports.array(external_exports.string().min(1).max(128)).min(1).max(200).describe("Every column, new display order"),
          visible: external_exports.record(external_exports.string().min(1).max(128), external_exports.boolean()).optional()
        }),
        external_exports.strictObject({
          op: external_exports.literal("addFilter"),
          item: external_exports.object({ name: external_exports.string().min(1).max(128), region: external_exports.string().min(1).max(255) }).passthrough().describe("Scaffold item: name P<page>_..., region, type, label, lov ..."),
          region: external_exports.record(external_exports.string(), external_exports.unknown()).optional().describe("Optional new scaffold region"),
          targets: external_exports.array(
            external_exports.strictObject({
              region: external_exports.string().min(1).max(255),
              sql: external_exports.string().max(1e5).optional(),
              columns: external_exports.array(
                external_exports.strictObject({
                  name: external_exports.string().min(1).max(128),
                  heading: external_exports.string().max(4e3).optional(),
                  dataType: external_exports.enum(["varchar2", "number", "date", "timestamp"]).optional()
                })
              ).max(200).optional(),
              series: external_exports.array(external_exports.strictObject({ id: external_exports.string().min(1).max(255), sql: external_exports.string().max(1e5) })).max(20).optional()
            })
          ).min(1).max(20)
        }),
        external_exports.strictObject({
          op: external_exports.literal("insert"),
          components: external_exports.record(external_exports.string(), external_exports.unknown()).describe("Scaffold fragment: {regions, items?, refreshes?}")
        })
      ])
    ).min(1).max(50).describe("JSON: [{op:set, target, property, value} | {op:insert, components}] on one page snapshot"),
    expectedDigest: external_exports.string().regex(/^[a-f0-9]{64}$/u).optional().describe("Page file digest you read; required to write"),
    dryRun: external_exports.boolean().default(false),
    context: external_exports.enum(["delta", "full", "none"]).default("delta").describe("Edited page context in the result: changed/inserted/removed targets (default), whole, none")
  }),
  "project.undo": external_exports.strictObject({ ...base }),
  "project.redo": external_exports.strictObject({ ...base }),
  "project.history": external_exports.strictObject({ ...base }),
  "entity.list": external_exports.strictObject({ ...base }),
  "project.author": external_exports.strictObject({
    ...base,
    env: env.optional(),
    request: external_exports.record(external_exports.string(), external_exports.unknown()).describe("Versioned authoring request with explicit kind and version. See the work skill reference.")
  }),
  "project.recipe": external_exports.strictObject({
    ...base,
    request: external_exports.record(external_exports.string(), external_exports.unknown()).describe(
      "JSON recipe: report-form, filtered-dashboard, master-detail, editable-grid, faceted-search, map-report, work-queue or event-calendar with entity and exact page bindings."
    ),
    env: env.optional(),
    dryRun: external_exports.boolean().default(false)
  }),
  "entity.check": external_exports.strictObject({
    ...base,
    entity: external_exports.string().regex(/^[a-z][a-z0-9-]{0,62}$/u).describe("Entity id (entities/<id>.json)"),
    env: env.optional().describe("Configured DEV/QA/TEST target for the connected check; omit for offline"),
    expectedDigest: external_exports.string().regex(/^[a-f0-9]{64}$/u).optional().describe("Contract digest you reviewed")
  }),
  "lov.context": external_exports.strictObject({
    ...base,
    lov: external_exports.string().min(1).max(255).describe("Shared LOV id or name")
  }),
  "lov.edit": external_exports.strictObject({
    ...base,
    lov: external_exports.string().min(1).max(255).describe("Shared LOV id or name"),
    entries: external_exports.array(external_exports.strictObject({ display: external_exports.string().min(1).max(4e3), return: external_exports.string().min(1).max(4e3) })).min(1).max(500).optional().describe("Static LOV: every entry in display order"),
    query: external_exports.strictObject({
      sql: external_exports.string().min(1).max(1e5),
      display: external_exports.string().min(1).max(128).optional(),
      return: external_exports.string().min(1).max(128).optional()
    }).optional().describe("SQL LOV: complete replacement query"),
    expectedDigest: external_exports.string().regex(/^[a-f0-9]{64}$/u).optional().describe("LOV file digest you read; required to write"),
    dryRun: external_exports.boolean().default(false)
  }),
  "project.scaffold": external_exports.strictObject({
    ...base,
    specFile: relativePath,
    designFile: relativePath.optional().describe("Jev 26.2 public UI requests for local scaffold targets"),
    design: designSchema.optional().describe("Inline Jev UI design instead of a design file"),
    preview: scaffoldPreview.optional().describe(
      "Check or serve written files. draft and draft-review preview an isolated copy without writing project source."
    ),
    env: env.optional()
  }).refine((value) => value.designFile === void 0 || value.design === void 0, {
    message: "Supply design or designFile, never both."
  }).refine((value) => !value.preview?.startsWith("draft") || !value.env, {
    message: "Drafts are SQLite previews. Omit env."
  }),
  "connection.add": external_exports.strictObject({
    ...base,
    name: refName,
    sqlclName: savedConnectionName.optional(),
    ordsUrl: ordsUrl.optional(),
    ordsUsername: ordsUsername.optional(),
    passwordFile: external_exports.string().min(1).max(4096).optional(),
    envFile: external_exports.string().min(1).max(4096).optional(),
    usernameKey: external_exports.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).optional(),
    passwordKey: external_exports.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).optional(),
    urlKey: external_exports.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).optional()
  }).refine(
    (value) => !!value.sqlclName || !!value.envFile || !!(value.ordsUrl && value.ordsUsername),
    "Supply a direct SQLcl name or ORDS URL and username."
  ),
  "connection.list": external_exports.strictObject({ ...base, saved: external_exports.boolean().default(false) }),
  "connection.test": external_exports.strictObject({
    ...base,
    name: savedConnectionName,
    saved: external_exports.boolean().default(false)
  }),
  "connection.remove": external_exports.strictObject({ ...base, name: refName }),
  "compose.workflow": workflowInput,
  "compose.resume": resumeInput,
  "compose.plan": composePlanInput,
  "compose.materialize": composeMaterializeInput,
  "docs.search": external_exports.strictObject({
    ...base,
    query: external_exports.string().min(1).max(256),
    corpus: external_exports.enum(["apexlang", "components", "patterns", "blocks", "blueprints"]).default("apexlang"),
    version: external_exports.string().optional(),
    kind: external_exports.enum(["grammar", "template", "contract", "guide"]).optional(),
    family: external_exports.string().min(1).max(200).optional(),
    profile: external_exports.string().max(200).optional(),
    status: external_exports.enum(["draft", "experimental", "verified", "deprecated", "revoked"]).optional(),
    locale: external_exports.enum(["en", "uk"]).optional(),
    include: external_exports.enum(["code", "metadata"]).optional().describe("search: include code or omit"),
    includeUnresolved: external_exports.boolean().default(false),
    cursor: external_exports.string().regex(/^[a-f0-9]{64}$/).optional(),
    offset: external_exports.number().int().min(0).max(1e4).default(0),
    limit: external_exports.number().int().min(1).max(8).default(3)
  }),
  "docs.select": external_exports.strictObject({
    ...base,
    request: external_exports.string().trim().min(1).max(4e3),
    component: external_exports.string().trim().min(1).max(200).optional(),
    screenshot: relativePath.optional(),
    version: external_exports.string().regex(/^26\.[12](?:@[A-Za-z0-9_.-]+)?$/).optional(),
    limit: external_exports.number().int().min(1).max(16).default(16)
  }),
  "docs.read": external_exports.strictObject({
    ...base,
    corpus: external_exports.enum(["apexlang", "components", "patterns", "blocks", "blueprints"]).optional(),
    profile: external_exports.string().min(1).max(200).optional(),
    id: external_exports.string().max(200),
    version: external_exports.string().optional(),
    offset: external_exports.number().int().min(0).default(0),
    limit: external_exports.number().int().min(1).max(8192).default(4096)
  }),
  "docs.sync": external_exports.strictObject({ version: external_exports.string().min(1), dryRun: external_exports.boolean().default(false) }),
  "metadata.read": metadataInputSchema.extend({ ...base, env }).strict(),
  "apex.generate": external_exports.strictObject({
    ...base,
    name: external_exports.string().min(1).max(120),
    output: relativePath,
    alias: refName.optional()
  }),
  "apex.sync": external_exports.strictObject({
    ...base,
    debugTimings: external_exports.boolean().optional(),
    env,
    action: external_exports.enum(["init", "status", "changes", "refresh", "invalidate"])
  }),
  "apex.calibrate": external_exports.strictObject({
    ...base,
    env,
    pages: external_exports.array(external_exports.string().regex(/^[1-9]\d{0,4}$/u)).min(1).max(5),
    attempts: external_exports.number().int().min(8).max(24).default(12),
    timeoutSeconds: external_exports.number().int().min(1).max(900).default(180)
  }),
  "apex.export-profile": external_exports.strictObject({
    ...base,
    env,
    action: external_exports.enum(["status", "observe", "automatic", "disable", "rollback"]).default("status"),
    admissionFile: relativePath.optional()
  }),
  "apex.export": external_exports.strictObject({ ...base, env, output: relativePath }),
  "apex.validate": external_exports.strictObject({
    ...base,
    sourceDir: external_exports.string().min(1).max(4096).optional().describe(
      "APEXlang folder with application.apx to validate instead of apexrest.json application.sourceDir; works without a project"
    ),
    debugTimings: external_exports.boolean().optional(),
    env: env.optional()
  }),
  "apex.diff": external_exports.strictObject({ ...base, env, comparison: external_exports.enum(["auto", "live"]).default("auto") }),
  "db.plan": external_exports.strictObject({ ...base, env }),
  "deploy.plan": external_exports.strictObject({ ...base, env, out: relativePath, ...importOptions }).superRefine(checkImportOptions),
  "deploy.apply": external_exports.strictObject({ ...base, plan: relativePath }),
  "deploy.status": external_exports.strictObject({ ...base, run: external_exports.uuid(), debugTimings: external_exports.boolean().optional() }),
  "deploy.reconcile": external_exports.strictObject({
    ...base,
    env,
    run: external_exports.uuid(),
    statements: external_exports.array(
      external_exports.strictObject({
        file: relativePath,
        checksum: external_exports.string().regex(/^[0-9a-f]{64}$/u).optional(),
        outcome: external_exports.enum(["applied", "not_applied"])
      })
    ).max(1e3).describe("JSON: [{file, outcome: applied|not_applied}] for every script of the run"),
    executionSettled: external_exports.boolean().optional().describe("A person verified on the target that the original server execution has stopped"),
    confirm: external_exports.string().max(200).optional().describe("<run id>:<plan digest prefix>, typed by the person"),
    userRequest: external_exports.string().min(1).max(4e3).describe("Literal instruction of the person who inspected the database")
  }),
  "deploy.restore-plan": external_exports.strictObject({ ...base, backup: external_exports.uuid(), out: relativePath }),
  "browser.open": external_exports.strictObject({
    ...base,
    env,
    browserMode: browserModeSchema.optional()
  }),
  "jobs.status": external_exports.strictObject({
    ...base,
    id: external_exports.uuid(),
    waitSeconds: external_exports.number().int().min(0).max(JOB_WAIT_MAX_SECONDS).default(0)
  }),
  "jobs.cancel": external_exports.strictObject({ ...base, id: external_exports.uuid() }),
  "artifacts.read": external_exports.strictObject({
    ...base,
    id: external_exports.uuid(),
    offset: external_exports.number().int().min(0).default(0),
    limit: external_exports.number().int().min(1).max(16384).default(4096)
  }),
  "preview.setup": external_exports.strictObject({
    zip: external_exports.string().min(1).max(4096).optional().describe("Local apex_26.2 zip; otherwise it is downloaded once"),
    assetsDir: external_exports.string().min(1).max(4096).optional(),
    sha256: external_exports.string().regex(/^[a-fA-F0-9]{64}$/).optional()
  }),
  "preview.start": external_exports.strictObject({
    ...previewSource,
    ...previewRun,
    screenshotInbox: external_exports.boolean().optional().describe("Open a one-time local page to save reviewed screenshots"),
    commit: external_exports.boolean().default(false).describe(
      "With env, on a database on this computer only: commit each successful request instead of rolling it back (working mode)"
    ),
    port: external_exports.number().int().min(0).max(65535).optional(),
    reset: external_exports.boolean().default(false),
    user: external_exports.string().min(1).max(128).optional(),
    toolbar: external_exports.boolean().optional()
  }),
  "preview.check": external_exports.strictObject({
    ...previewSource,
    ...previewRun,
    pages: external_exports.array(external_exports.string().min(1).max(255)).min(1).max(500).optional(),
    expectedRevision: external_exports.string().regex(/^[a-f0-9]{64}$/).optional()
  }),
  "preview.stop": external_exports.strictObject({ ...previewSelect, all: external_exports.boolean().default(false) }),
  "preview.comments": external_exports.strictObject({
    ...base,
    status: external_exports.enum(["open", "resolved", "all"]).default("open"),
    page: external_exports.string().min(1).max(64).optional().describe("Only comments of this page id")
  }),
  "preview.resolve": external_exports.strictObject({
    ...base,
    ids: external_exports.array(external_exports.string().min(1).max(64)).min(1).max(500).describe("Review comment ids (rc-...)"),
    note: external_exports.string().min(1).max(2e3).optional().describe("What was changed, shown next to the resolved comment"),
    reopen: external_exports.boolean().default(false)
  }),
  "preview.status": external_exports.strictObject(previewSelect),
  // Composite MCP operations. Each routes to the operations above so the CLI
  // keeps its granular commands while the agent sees one tool per concern.
  project: external_exports.strictObject({
    debugTimings: external_exports.boolean().optional(),
    ...base,
    action: external_exports.enum([
      "init",
      "adopt",
      "inspect",
      "scaffold",
      "patch",
      "context",
      "insert",
      "edit",
      "lov_context",
      "lov_edit",
      "entities",
      "entity_check",
      "recipe",
      "author",
      "undo",
      "redo",
      "connection_add",
      "connection_list",
      "connection_test"
    ]),
    dryRun: external_exports.boolean().optional(),
    specFile: relativePath.optional().describe("scaffold JSON"),
    designFile: relativePath.optional().describe("Jev 26.2 JSON"),
    // The routed operation validates the complete design before any file or provider access.
    design: external_exports.unknown().optional().describe("Jev JSON or designFile"),
    preview: scaffoldPreview.optional(),
    page: external_exports.string().optional(),
    operations: external_exports.array(external_exports.unknown()).optional(),
    components: external_exports.unknown().optional(),
    expectedDigest: external_exports.string().optional(),
    context: external_exports.enum(["delta", "full", "none"]).optional(),
    lov: external_exports.string().optional(),
    entity: external_exports.string().optional(),
    request: external_exports.unknown().optional(),
    // Validated by the routed operation's own schema (lov.edit); kept untyped here for catalog size.
    entries: external_exports.unknown().optional(),
    query: external_exports.unknown().optional(),
    directory: external_exports.string().min(1).optional().describe("init: new or empty directory"),
    template: external_exports.enum(["blank-app", "customer-crm", "existing-app"]).optional(),
    alias: refName.optional(),
    profile: toolchainProfile.optional().describe("init: profile override"),
    env: env.optional(),
    appId: external_exports.number().int().positive().optional(),
    workingCopy: external_exports.boolean().optional(),
    detail: external_exports.enum(["full", "summary"]).default("summary"),
    name: refName.optional().describe("connection name"),
    sqlclName: savedConnectionName.optional(),
    ordsUrl: ordsUrl.optional(),
    ordsUsername: ordsUsername.optional(),
    passwordFile: external_exports.string().min(1).max(4096).optional(),
    envFile: external_exports.string().min(1).max(4096).optional(),
    usernameKey: external_exports.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).optional(),
    passwordKey: external_exports.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).optional(),
    urlKey: external_exports.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).optional(),
    saved: external_exports.boolean().default(false)
  }),
  compose: external_exports.strictObject({
    ...base,
    action: external_exports.enum(["plan", "materialize", "workflow", "resume"]),
    blueprint: relativePath.optional(),
    profile: composePlanInput.shape.profile,
    out: relativePath.optional(),
    mode: external_exports.enum(["offline", "connected"]).optional(),
    env: env.optional(),
    validation: external_exports.enum(["compiler", "source-only"]).optional(),
    recovery: external_exports.enum(["recover-resume", "recover-restore"]).optional(),
    plan: relativePath.optional(),
    artifactId: external_exports.uuid().optional(),
    expectedDigest: composeMaterializeInput.shape.expectedDigest.optional(),
    intent: workflowInput.shape.intent.optional(),
    outcome: workflowInput.shape.outcome.optional(),
    operationId: external_exports.uuid().optional()
  }),
  reference: external_exports.strictObject({
    ...base,
    mode: external_exports.enum(["search", "read", "select"]),
    request: external_exports.string().trim().min(1).max(4e3).optional().describe("select: public UI needs"),
    component: external_exports.string().trim().min(1).max(200).optional().describe("select: tune with Jev"),
    screenshot: relativePath.optional().describe("select: send reviewed image to Jev"),
    query: external_exports.string().min(1).max(256).optional(),
    id: external_exports.string().min(1).max(200).optional().describe("read: exact ID, offline"),
    // Search applies this default at dispatch. Read infers the namespace of an unqualified input.
    corpus: external_exports.enum(["apexlang", "components", "patterns", "blocks", "blueprints"]).optional().meta({ default: "apexlang", description: "Read infers from ID unless pinned." }),
    version: external_exports.string().optional(),
    kind: external_exports.enum(["grammar", "template", "contract", "guide"]).optional(),
    family: external_exports.string().min(1).max(200).optional(),
    profile: external_exports.string().max(200).optional(),
    status: external_exports.enum(["draft", "experimental", "verified", "deprecated", "revoked"]).optional(),
    locale: external_exports.enum(["en", "uk"]).optional(),
    include: external_exports.enum(["code", "metadata"]).optional().describe("search: include code or omit"),
    includeUnresolved: external_exports.boolean().default(false),
    cursor: external_exports.string().regex(/^[a-f0-9]{64}$/).optional(),
    offset: external_exports.number().int().min(0).max(1e7).default(0),
    limit: external_exports.number().int().min(1).max(32768).optional().describe("search 1-8, select 1-16, read 1-8192 chars then nextOffset")
  }),
  ship: external_exports.strictObject({
    ...base,
    debugTimings: external_exports.boolean().optional(),
    env,
    mode: external_exports.enum(["plan", "apply", "recover"]).default("plan"),
    plan: relativePath.optional(),
    run: external_exports.uuid().optional(),
    confirmation: external_exports.strictObject({
      planDigest: external_exports.string().regex(/^[a-f0-9]{64}$/),
      userRequest: external_exports.string().min(1).max(2e3)
    }).optional(),
    ...importOptions,
    userRequest: external_exports.string().trim().min(1).max(16e3).describe("Literal human instruction authorizing this change")
  }).superRefine(checkImportOptions).superRefine((value, ctx) => {
    if (value.mode === "recover" && !value.run)
      ctx.addIssue({
        code: "custom",
        path: ["run"],
        message: "mode recover requires the interrupted run UUID."
      });
    if (value.mode !== "recover" && value.run)
      ctx.addIssue({ code: "custom", path: ["run"], message: "run applies to mode recover only." });
    if (value.mode !== "apply" && (value.plan || value.confirmation))
      ctx.addIssue({
        code: "custom",
        path: [value.plan ? "plan" : "confirmation"],
        message: "plan and confirmation apply to mode apply only."
      });
  }),
  // Internal: the detached worker's apply phase for apexrest_ship.
  "ship.apply": external_exports.strictObject({
    ...base,
    env,
    plan: relativePath,
    confirmation: external_exports.strictObject({
      planDigest: external_exports.string().regex(/^[a-f0-9]{64}$/),
      userRequest: external_exports.string().min(1).max(2e3)
    }).optional(),
    userRequest: external_exports.string().trim().min(1).max(16e3)
  }),
  // Internal: a captured ship intent (ship-intent.ts), prepared and applied in one job.
  "ship.intent": external_exports.strictObject({ ...base, env, intent: external_exports.uuid() }),
  "peer.status": external_exports.strictObject(base),
  "peer.review": external_exports.strictObject({
    ...base,
    plan: relativePath.optional().describe("Saved plan path from apexrest_ship mode:plan"),
    vendor: external_exports.enum(["codex", "claude"]).optional(),
    focus: external_exports.string().min(1).max(2e3).optional()
  }),
  peer: external_exports.strictObject({
    ...base,
    action: external_exports.enum(["status", "review"]).default("review"),
    plan: relativePath.optional().describe("review: saved plan path; omit for local sources"),
    vendor: external_exports.enum(["codex", "claude"]).optional().describe("codex from Claude Code, claude from Codex"),
    focus: external_exports.string().min(1).max(2e3).optional()
  }),
  job: external_exports.strictObject({
    ...base,
    action: external_exports.enum(["status", "cancel"]).default("status"),
    jobId: external_exports.uuid(),
    waitSeconds: external_exports.number().int().min(0).max(JOB_WAIT_MAX_SECONDS).default(0)
  }),
  status: external_exports.strictObject({ ...base, detail: external_exports.enum(["doctor", "project"]).default("project") }),
  preview: external_exports.strictObject({
    project,
    action: external_exports.enum(["setup", "start", "check", "stop", "status", "comments", "resolve"]),
    screenshotInbox: external_exports.boolean().optional(),
    sourceDir: external_exports.string().min(1).max(4096).optional(),
    env: env.optional(),
    commit: external_exports.boolean().optional(),
    zip: external_exports.string().min(1).max(4096).optional(),
    port: external_exports.number().int().min(0).max(65535).optional(),
    reset: external_exports.boolean().optional(),
    pages: external_exports.array(external_exports.string().min(1).max(255)).min(1).max(500).optional(),
    expectedRevision: external_exports.string().regex(/^[a-f0-9]{64}$/).optional(),
    ids: external_exports.array(external_exports.string()).optional(),
    note: external_exports.string().max(2e3).optional()
  })
};
var internalOperations = [
  "project",
  "compose",
  "reference",
  "ship.apply",
  "ship.intent",
  "job",
  "preview",
  "peer"
];
var toolCatalog = [
  {
    name: "apexrest_project",
    operation: "project",
    description: "Init/adopt/inspect/scaffold. Batch 26.2 pages in one author v1 changeSet. Private passwordFile/envFile.",
    readOnly: false,
    destructive: false,
    openWorld: true
  },
  {
    name: "apexrest_compose",
    operation: "compose",
    readOnly: false,
    openWorld: true,
    long: true,
    description: "Experimental. Plan to out with SQLcl or env metadata. Materialize via plan/artifactId + expectedDigest. Workflow: intent + outcome. Resume by operationId. No import."
  },
  {
    name: "apexrest_reference",
    operation: "reference",
    description: "Local catalog. Select needs project. Optional OpenAI Decisions or TypeSafe Jev.",
    readOnly: true,
    openWorld: true
  },
  {
    name: "apexrest_metadata_read",
    operation: "metadata.read",
    description: "Paged metadata by kind/schema or requests[] (max 8). Untrusted content.",
    readOnly: true,
    openWorld: true
  },
  {
    name: "apexrest_apex_validate",
    operation: "apex.validate",
    description: "Offline Oracle compile with located diagnostics and CodeScan/upgrade advice.",
    readOnly: true
  },
  {
    name: "apexrest_ship",
    operation: "ship",
    description: "Plan/apply/recover on DEV/QA/TEST only. Pass authorPlan once for parallel page groups with separate commits. Backup, drift and identity checks. Temporary userRequest grant.",
    readOnly: false,
    destructive: true,
    long: true,
    worker: true,
    openWorld: true
  },
  {
    name: "apexrest_apex_sync",
    operation: "apex.sync",
    description: "Single editor DEV/TEST. Local status, server changes. Reconcile before refresh.",
    readOnly: false,
    destructive: false,
    long: true,
    openWorld: true
  },
  {
    name: "apexrest_browser_open",
    operation: "browser.open",
    description: "Get APEX URL. Verify separately in host browser.",
    readOnly: false,
    destructive: false,
    openWorld: true
  },
  {
    name: "apexrest_preview",
    operation: "preview",
    description: "UT 26.2 preview only. SQLite or rolled-back DEV/QA/TEST env. Start for URLs, check for gaps, comments/resolve for review.",
    readOnly: false,
    destructive: false,
    openWorld: true
  },
  {
    name: "apexrest_peer_review",
    operation: "peer",
    description: "Read-only peer CLI for saved plan/local source. Required verdict gates apply. Status: sign-in.",
    readOnly: false,
    destructive: false,
    long: true,
    openWorld: true
  },
  {
    name: "apexrest_job",
    operation: "job",
    description: "Status/cancel by jobId. Wait per tool schema. Cancellation cannot confirm rollback.",
    readOnly: false,
    destructive: true
  },
  {
    name: "apexrest_artifact_read",
    operation: "artifacts.read",
    description: "Read sanitized text by ID and range.",
    readOnly: true
  },
  {
    name: "apexrest_status",
    operation: "status",
    description: "Local tools, settings, connections, sync, jobs, deploys, grants.",
    readOnly: true
  }
];

export {
  composeWorkflow,
  schemas,
  internalOperations,
  toolCatalog
};
