import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  previewCheck,
  previewStart
} from "./chunk-SVIW7PBM.mjs";
import "./chunk-QUCMI5LL.mjs";
import "./chunk-PHTDK5HR.mjs";
import "./chunk-PHS35Y35.mjs";
import "./chunk-BBN7UREP.mjs";
import "./chunk-L6YA6KX2.mjs";
import "./chunk-AKTUATR4.mjs";
import "./chunk-KAVOFZRP.mjs";
import "./chunk-PRW46OIX.mjs";
import "./chunk-SNZA445Z.mjs";
import "./chunk-2L4MDFTM.mjs";
import "./chunk-RG3GLVHK.mjs";
import "./chunk-A25X47LK.mjs";
import {
  previewPages
} from "./chunk-Q4KSO6XS.mjs";
import "./chunk-V7UDRSFE.mjs";
import "./chunk-X2WCE2OT.mjs";
import "./chunk-VMZOCFVW.mjs";
import "./chunk-ZDR6YJUN.mjs";
import "./chunk-ORCYZTID.mjs";
import "./chunk-U6H22PJL.mjs";
import "./chunk-6CFHBQDL.mjs";
import "./chunk-N3KQBIVW.mjs";
import "./chunk-IQJ7F2EJ.mjs";
import "./chunk-GLADIMS7.mjs";
import "./chunk-TYVKYRGK.mjs";
import "./chunk-6BX3QKN4.mjs";
import "./chunk-QJ7QJMYG.mjs";
import "./chunk-WNEH6APA.mjs";
import {
  Fault
} from "./chunk-RSHOSTPD.mjs";
import "./chunk-NNKK245H.mjs";

// packages/core/src/preview/scaffold.ts
async function previewScaffold(root, written, mode, signal, assetsDir) {
  const followup = "Keep the written files. Run apexrest_preview action:check separately with expectedRevision set to sourceDigest.";
  const checkedPages = previewPages(written.manifest, written.sourceDigest);
  const pages = checkedPages ?? written.pages.map((p) => String(p.id));
  const begin = performance.now();
  let checked;
  try {
    const preparation = {};
    const result = await previewCheck(
      root,
      { assetsDir, pages: checkedPages, expectedRevision: written.sourceDigest },
      signal,
      true,
      preparation
    );
    checked = {
      status: result.status,
      scope: result.scope,
      applicationRevision: result.applicationRevision,
      checkedPages: result.checkedPages,
      counts: result.counts,
      diagnostics: result.diagnostics,
      truncated: result.truncated,
      ..."notAppliedLocally" in result ? { notAppliedLocally: result.notAppliedLocally } : {}
    };
    if (result.applicationRevision !== written.sourceDigest)
      return {
        ...written,
        preview: { ...checked, status: "stale", code: "SOURCE_DRIFT" },
        nextAction: followup
      };
    if (signal?.aborted) throw new Fault("CANCELLED", "Preview cancelled after writing.", 6, "cancelled");
    if (result.status !== "checked") return { ...written, preview: checked, nextAction: followup };
    if (mode === "check")
      return {
        ...written,
        preview: { ...checked, durationMs: Math.round(performance.now() - begin) },
        nextAction: "Inspect local preview diagnostics. Browser and Oracle verification are separate."
      };
    const started = await previewStart(
      root,
      { assetsDir, ...mode === "review" ? { screenshotInbox: true, toolbar: false } : {} },
      result.sourceDir,
      preparation
    );
    return {
      ...written,
      preview: {
        ...checked,
        durationMs: Math.round(performance.now() - begin),
        url: started.url,
        reused: started.reused,
        mode: "sqlite",
        pages: started.pages.filter((p) => pages.includes(p.id)).map(({ id, url }) => ({ id, url })),
        ..."screenshotInbox" in started ? { screenshotInbox: started.screenshotInbox } : {}
      },
      nextAction: "Inspect the requested pages in the host browser. Local preview is not Oracle evidence."
    };
  } catch (error) {
    return {
      ...written,
      preview: {
        ...checked,
        status: "unavailable",
        code: error instanceof Fault ? error.code : "PREVIEW_FAILED"
      },
      nextAction: error instanceof Fault && error.code === "PREVIEW_ASSETS_MISSING" ? "Keep the written files. Set up preview assets and retry only the preview." : followup
    };
  }
}
export {
  previewScaffold
};
