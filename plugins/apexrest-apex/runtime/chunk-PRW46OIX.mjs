import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  sourceMmdVersion
} from "./chunk-6CFHBQDL.mjs";
import {
  toolchainProfile
} from "./chunk-GLADIMS7.mjs";
import {
  contained
} from "./chunk-WNEH6APA.mjs";

// toolchains/compatibility.json
var compatibility_default = {
  schemaVersion: 1,
  baseline: {
    node: "24.21.0",
    sqlcl: "26.3.0.260.1620",
    apex: "26.2",
    apexPatch: "26.2.1",
    mmd: "26.2.0+3479"
  },
  platforms: [
    {
      os: "darwin",
      arch: "arm64",
      client: "verified",
      oracleIntegration: "not-configured",
      sandbox: "unsupported"
    },
    {
      os: "linux",
      arch: "x64",
      client: "unverified",
      oracleIntegration: "not-configured",
      sandbox: "unverified"
    },
    {
      os: "win32",
      arch: "x64",
      client: "unverified",
      oracleIntegration: "not-configured",
      sandbox: "unsupported"
    },
    {
      os: "wsl2",
      arch: "x64",
      client: "unverified",
      oracleIntegration: "not-configured",
      sandbox: "unsupported"
    }
  ],
  nativeProfiles: {
    "codex-compat": {
      codex: "0.154.0",
      status: "verified"
    },
    portable: {
      codex: "0.154.0",
      status: "retired-codex-only-product",
      historicalResult: "mcp-not-discovered"
    }
  },
  profiles: [
    {
      id: "apex261-sqlcl261-mmd3102",
      apex: "26.1",
      sqlcl: "26.1.2.132.1334",
      mmd: "26.1.0+3102",
      qualification: "historical-offline-compiler",
      connectedQualification: "not-run-current-release"
    },
    {
      id: "apex262-sqlcl263-mmd3479",
      apex: "26.2",
      sqlcl: "26.3.0.260.1620",
      mmd: "26.2.0+3479",
      qualification: "partial-local",
      connectedQualification: "local-direct-cli-full-page-and-shared-lov-import",
      partialImport: {
        transport: "direct",
        mode: "cli",
        helpVerified: true,
        databaseImportVerified: true,
        scope: "Isolated local APEX26.2.0/DB23.26.3.0.0 fixture; explicit page and auto page/LOV imports verified, remote sibling bytes preserved, selected default omission recorded"
      },
      sqlclArtifact: {
        url: "https://download.oracle.com/otn_software/java/sqldeveloper/sqlcl-26.3.0.260.1620.zip",
        sha256: "eb0dca2becc30e9aa1c700ae71e5df6efde8a33d098d7d23405b6558bbb81a81",
        vendorSha1: "c858adea26aca18496a8b638b953285839fecbce",
        verification: "Downloaded official ZIP; SHA1 matched vendor page; SHA256 locally measured, not a vendor signature",
        asOf: "2026-10-06"
      },
      connectedEvidence: "docs/evidence/apex262-connected.json"
    }
  ]
};

// packages/core/src/profiles.ts
var reviewedProfiles = compatibility_default.profiles.filter(({ apex }) => toolchainProfile.safeParse(apex).success).sort((a, b) => b.apex.localeCompare(a.apex, "en", { numeric: true }));
var latestRelease = toolchainProfile.parse(reviewedProfiles[0]?.apex);
var profileLockName = (release = latestRelease) => release === "26.1" ? "toolchain.lock.json" : `toolchain-${release}.lock.json`;
function releaseFromMmd(mmd) {
  const existing = toolchainProfile.safeParse(mmd?.split(".").slice(0, 2).join("."));
  return existing.success ? existing.data : latestRelease;
}
async function projectRelease(ctx) {
  if (ctx.config.toolchain.profile) return ctx.config.toolchain.profile;
  const source = await contained(ctx.root, ctx.config.application.sourceDir);
  await contained(ctx.root, ctx.config.application.sourceDir + "/.apex/apexlang.json");
  return releaseFromMmd(await sourceMmdVersion(source));
}

export {
  reviewedProfiles,
  latestRelease,
  profileLockName,
  releaseFromMmd,
  projectRelease
};
