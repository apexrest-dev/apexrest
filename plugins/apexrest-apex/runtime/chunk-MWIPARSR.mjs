import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  recordRevision,
  revisionOf,
  sourceChange
} from "./chunk-UK7O7XRM.mjs";
import {
  correlationId,
  openSpan,
  spanned,
  traceReport
} from "./chunk-IG5APS4V.mjs";
import {
  APEXLANG_EQUIVALENCE_POLICIES,
  APEXLANG_EQUIVALENCE_POLICY,
  APEX_262_PROFILE,
  LocalDeploymentControl,
  OracleAdapter,
  PROFILE_MAX_AGE_DAYS,
  SCRIPT_RESTRICT_LEVEL,
  SyncStore,
  assertReadable,
  assertReadableApplication,
  assertSourceLease,
  changedFiles,
  checkSnapshot,
  checkSyncBackup,
  checkpoint,
  chooseObservation,
  compareApplicationExports,
  coordination,
  databaseMeetsApex262Minimum,
  exportProfileSchema,
  importOptions,
  importSelectionSchema,
  overlaySelection,
  persistSnapshot,
  pickFiles,
  privateCopy,
  profileFile,
  readExportProfile,
  rebaseAfterImport,
  resolveConnection,
  resourceRoot,
  scopedExportFile,
  selectImport,
  sourceRelease,
  sqlclToken,
  stageSelection,
  supportedFile,
  syncPath,
  targetIdentitySql,
  withRecoveryRead,
  withSourceWriter
} from "./chunk-PTKYL6IP.mjs";
import {
  environment,
  identifier,
  isProductionTarget,
  loadProject,
  managedHome,
  parse,
  policy,
  refName,
  refuseProductionDeployment,
  relativePath,
  targetDigest
} from "./chunk-QUL76EP7.mjs";
import {
  VERSION
} from "./chunk-4GRGGAQV.mjs";
import {
  withConnectedReads
} from "./chunk-IOMAZXPT.mjs";
import {
  sqlclTimings,
  withSqlclTimings
} from "./chunk-O7EW4STI.mjs";
import {
  PREVIEW_STATE_DIR,
  atomicWrite,
  canonical,
  contained,
  exists,
  hash,
  inventory,
  readJson,
  syncDirectory,
  withLock,
  withoutPreviewState,
  writeJson
} from "./chunk-K6YEDENK.mjs";
import {
  Fault,
  artifactPage,
  external_exports,
  redact,
  sanitized
} from "./chunk-4N3RRKNY.mjs";
import {
  __commonJS,
  __require,
  __toESM
} from "./chunk-NNKK245H.mjs";

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
    var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
    var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
    var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
    var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
    var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
    var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
    var isAlias2 = (node2) => !!node2 && typeof node2 === "object" && node2[NODE_TYPE] === ALIAS;
    var isDocument = (node2) => !!node2 && typeof node2 === "object" && node2[NODE_TYPE] === DOC;
    var isMap2 = (node2) => !!node2 && typeof node2 === "object" && node2[NODE_TYPE] === MAP;
    var isPair = (node2) => !!node2 && typeof node2 === "object" && node2[NODE_TYPE] === PAIR;
    var isScalar2 = (node2) => !!node2 && typeof node2 === "object" && node2[NODE_TYPE] === SCALAR;
    var isSeq2 = (node2) => !!node2 && typeof node2 === "object" && node2[NODE_TYPE] === SEQ;
    function isCollection(node2) {
      if (node2 && typeof node2 === "object")
        switch (node2[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node2) {
      if (node2 && typeof node2 === "object")
        switch (node2[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node2) => (isScalar2(node2) || isCollection(node2)) && !!node2.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias2;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap2;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar2;
    exports.isSeq = isSeq2;
  }
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove node");
    function visit(node2, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node2)) {
        const cd = visit_(null, node2.contents, visitor_, Object.freeze([node2]));
        if (cd === REMOVE)
          node2.contents = null;
      } else
        visit_(null, node2, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    function visit_(key, node2, visitor, path12) {
      const ctrl = callVisitor(key, node2, visitor, path12);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path12, ctrl);
        return visit_(key, ctrl, visitor, path12);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node2)) {
          path12 = Object.freeze(path12.concat(node2));
          for (let i = 0; i < node2.items.length; ++i) {
            const ci = visit_(i, node2.items[i], visitor, path12);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node2.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node2)) {
          path12 = Object.freeze(path12.concat(node2));
          const ck = visit_("key", node2.key, visitor, path12);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node2.key = null;
          const cv = visit_("value", node2.value, visitor, path12);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node2.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node2, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node2)) {
        const cd = await visitAsync_(null, node2.contents, visitor_, Object.freeze([node2]));
        if (cd === REMOVE)
          node2.contents = null;
      } else
        await visitAsync_(null, node2, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node2, visitor, path12) {
      const ctrl = await callVisitor(key, node2, visitor, path12);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path12, ctrl);
        return visitAsync_(key, ctrl, visitor, path12);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node2)) {
          path12 = Object.freeze(path12.concat(node2));
          for (let i = 0; i < node2.items.length; ++i) {
            const ci = await visitAsync_(i, node2.items[i], visitor, path12);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node2.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node2)) {
          path12 = Object.freeze(path12.concat(node2));
          const ck = await visitAsync_("key", node2.key, visitor, path12);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node2.key = null;
          const cv = await visitAsync_("value", node2.value, visitor, path12);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node2.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node2, visitor, path12) {
      if (typeof visitor === "function")
        return visitor(key, node2, path12);
      if (identity.isMap(node2))
        return visitor.Map?.(key, node2, path12);
      if (identity.isSeq(node2))
        return visitor.Seq?.(key, node2, path12);
      if (identity.isPair(node2))
        return visitor.Pair?.(key, node2, path12);
      if (identity.isScalar(node2))
        return visitor.Scalar?.(key, node2, path12);
      if (identity.isAlias(node2))
        return visitor.Alias?.(key, node2, path12);
      return void 0;
    }
    function replaceNode(key, path12, node2) {
      const parent = path12[path12.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node2;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node2;
        else
          parent.value = node2;
      } else if (identity.isDocument(parent)) {
        parent.contents = node2;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name3 = parts.shift();
        switch (name3) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version2] = parts;
            if (version2 === "1.1" || version2 === "1.2") {
              this.yaml.version = version2;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version2);
              onError(6, `Unsupported YAML version ${version2}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name3}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source2, onError) {
        if (source2 === "!")
          return "!";
        if (source2[0] !== "!") {
          onError(`Not a valid tag: ${source2}`);
          return null;
        }
        if (source2[1] === "<") {
          const verbatim = source2.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source2} is invalid.`);
            return null;
          }
          if (source2[source2.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source2.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source2} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source2;
        onError(`Could not resolve tag: ${source2}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node2) => {
            if (identity.isNode(node2) && node2.tag)
              tags[node2.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines.push(`%TAG ${handle} ${prefix}`);
        }
        return lines.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node2) {
          if (node2.anchor)
            anchors.add(node2.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name3 = `${prefix}${i}`;
        if (!exclude.has(name3))
          return name3;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source2) => {
          aliasObjects.push(source2);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source2 of aliasObjects) {
            const ref2 = sourceObjects.get(source2);
            if (typeof ref2 === "object" && ref2.anchor && (identity.isScalar(ref2.node) || identity.isCollection(ref2.node))) {
              ref2.node.anchor = ref2.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source2;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source2) {
        super(identity.ALIAS);
        this.source = source2;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node2) => {
              if (identity.isAlias(node2) || identity.hasAnchor(node2))
                nodes.push(node2);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node2 of nodes) {
          if (node2 === this)
            break;
          if (node2.anchor === this.source)
            found = node2;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source2 = this.resolve(ctx.doc, ctx);
        if (!source2) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source2).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node2, anchors2) {
      if (identity.isAlias(node2)) {
        const source2 = node2.resolve(doc);
        const anchor = anchors2 && source2 && anchors2.get(source2);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node2)) {
        let count = 0;
        for (const item2 of node2.items) {
          const c = getAliasCount(doc, item2, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node2)) {
        const kc = getAliasCount(doc, node2.key, anchors2);
        const vc = getAliasCount(doc, node2.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match2 = tags.filter((t) => t.tag === tagName);
        const tagObj = match2.find((t) => !t.format) ?? match2[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref2 = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref2 = sourceObjects.get(value);
        if (ref2) {
          ref2.anchor ?? (ref2.anchor = onAnchor(value));
          return new Alias.Alias(ref2.anchor);
        } else {
          ref2 = { anchor: null, node: null };
          sourceObjects.set(value, ref2);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node3 = new Scalar.Scalar(value);
          if (ref2)
            ref2.node = node3;
          return node3;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node2 = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node2.tag = tagName;
      else if (!tagObj.default)
        node2.tag = tagObj.tag;
      if (ref2)
        ref2.node = node2;
      return node2;
    }
    exports.createNode = createNode;
  }
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema, path12, value) {
      let v = value;
      for (let i = path12.length - 1; i >= 0; --i) {
        const k = path12[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path12) => path12 == null || typeof path12 === "object" && !!path12[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path12, value) {
        if (isEmptyPath(path12))
          this.add(value);
        else {
          const [key, ...rest] = path12;
          const node2 = this.get(key, true);
          if (identity.isCollection(node2))
            node2.addIn(rest, value);
          else if (node2 === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path12) {
        const [key, ...rest] = path12;
        if (rest.length === 0)
          return this.delete(key);
        const node2 = this.get(key, true);
        if (identity.isCollection(node2))
          return node2.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path12, keepScalar) {
        const [key, ...rest] = path12;
        const node2 = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node2) ? node2.value : node2;
        else
          return identity.isCollection(node2) ? node2.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node2) => {
          if (!identity.isPair(node2))
            return false;
          const n = node2.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path12) {
        const [key, ...rest] = path12;
        if (rest.length === 0)
          return this.has(key);
        const node2 = this.get(key, true);
        return identity.isCollection(node2) ? node2.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path12, value) {
        const [key, ...rest] = path12;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node2 = this.get(key, true);
          if (identity.isCollection(node2))
            node2.setIn(rest, value);
          else if (node2 === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str2) => str2.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent2) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent2 ? comment.replace(/^(?! *$)/gm, indent2) : comment;
    }
    var lineComment = (str2, indent2, comment) => str2.endsWith("\n") ? indentComment(comment, indent2) : comment.includes("\n") ? "\n" + indentComment(comment, indent2) : (str2.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text2, indent2, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text2;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent2.length);
      if (text2.length <= endStep)
        return text2;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent2.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text2, i, indent2.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text2[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text2[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text2, i, indent2.length);
          end = i + indent2.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next2 = text2[i + 1];
            if (next2 && next2 !== " " && next2 !== "\n" && next2 !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text2[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text2;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text2;
      if (onFold)
        onFold();
      let res = text2.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text2.length;
        if (fold === 0)
          res = `
${indent2}${text2.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text2[fold]}\\`;
          res += `
${indent2}${text2.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text2, i, indent2) {
      let end = i;
      let start = i + 1;
      let ch = text2[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent2) {
          ch = text2[++i];
        } else {
          do {
            ch = text2[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text2[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str2) => /^(%|---|\.\.\.)/m.test(str2);
    function lineLengthOverLimit(str2, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit2 = lineWidth - indentLength;
      const strLen = str2.length;
      if (strLen <= limit2)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str2[i] === "\n") {
          if (i - start > limit2)
            return true;
          start = i + 1;
          if (strLen - start <= limit2)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent2 = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str2 = "";
      let start = 0;
      for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
        if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
          str2 += json.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json[i + 1]) {
            case "u":
              {
                str2 += json.slice(start, i);
                const code = json.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str2 += "\\0";
                    break;
                  case "0007":
                    str2 += "\\a";
                    break;
                  case "000b":
                    str2 += "\\v";
                    break;
                  case "001b":
                    str2 += "\\e";
                    break;
                  case "0085":
                    str2 += "\\N";
                    break;
                  case "00a0":
                    str2 += "\\_";
                    break;
                  case "2028":
                    str2 += "\\L";
                    break;
                  case "2029":
                    str2 += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str2 += "\\x" + code.substr(2);
                    else
                      str2 += json.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
                i += 1;
              } else {
                str2 += json.slice(start, i) + "\n\n";
                while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                  str2 += "\n";
                  i += 2;
                }
                str2 += indent2;
                if (json[i + 2] === " ")
                  str2 += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str2 = start ? str2 + json.slice(start) : json;
      return implicitKey ? str2 : foldFlowLines.foldFlowLines(str2, indent2, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent2 = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent2}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent2, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent2 = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent2.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent2}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent2}`);
      }
      const indentSize = indent2 ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent2}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent2, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent2}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent2}`);
      return `|${header}
${indent2}${start}${value}${end}`;
    }
    function plainString(item2, ctx, onComment, onChompKeep) {
      const { type, value } = item2;
      const { actualString, implicitKey, indent: indent2, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item2, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item2, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent2 === "") {
          ctx.forceBlockIndent = true;
          return blockString(item2, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent2 === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str2 = value.replace(/\n+/g, `$&
${indent2}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str2);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str2 : foldFlowLines.foldFlowLines(str2, indent2, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item2, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item2.value === "string" ? item2 : Object.assign({}, item2, { value: String(item2.value) });
      let { type } = item2;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item2) {
      if (item2.tag) {
        const match2 = tags.filter((t) => t.tag === item2.tag);
        if (match2.length > 0)
          return match2.find((t) => t.format === item2.format) ?? match2[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item2)) {
        obj = item2.value;
        let match2 = tags.filter((t) => t.identify?.(obj));
        if (match2.length > 1) {
          const testMatch = match2.filter((t) => t.test);
          if (testMatch.length > 0)
            match2 = testMatch;
        }
        tagObj = match2.find((t) => t.format === item2.format) ?? match2.find((t) => !t.format);
      } else {
        obj = item2;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name3 = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name3} value`);
      }
      return tagObj;
    }
    function stringifyProps(node2, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node2) || identity.isCollection(node2)) && node2.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node2.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify(item2, ctx, onComment, onChompKeep) {
      if (identity.isPair(item2))
        return item2.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item2)) {
        if (ctx.doc.directives)
          return item2.toString(ctx);
        if (ctx.resolvedAliases?.has(item2)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item2);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item2]);
          item2 = item2.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node2 = identity.isNode(item2) ? item2 : ctx.doc.createNode(item2, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node2));
      const props = stringifyProps(node2, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str2 = typeof tagObj.stringify === "function" ? tagObj.stringify(node2, ctx, onComment, onChompKeep) : identity.isScalar(node2) ? stringifyString.stringifyString(node2, ctx, onComment, onChompKeep) : node2.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str2;
      return identity.isScalar(node2) || str2[0] === "{" || str2[0] === "[" ? `${props} ${str2}` : `${props}
${ctx.indent}${str2}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent: indent2, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent2 + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str2 = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str2.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str2 === "" ? "?" : explicitKey ? `? ${str2}` : str2;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str2 = `? ${str2}`;
        if (keyComment && !keyCommentDone) {
          str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str2;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(keyComment));
        str2 = `? ${str2}
${indent2}:`;
      } else {
        str2 = `${str2}:`;
        if (keyComment)
          str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str2.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str2 += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str2;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source2 = resolveAliasValue(ctx, value);
      if (identity.isSeq(source2))
        for (const it of source2.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source2))
        for (const it of source2)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source2);
    }
    function mergeValue(ctx, map, value) {
      const source2 = resolveAliasValue(ctx, value);
      if (!identity.isMap(source2))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source2.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node2 of ctx.anchors.keys())
          strCtx.anchors.add(node2.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify2 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify2(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent: indent2, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item2 = items[i];
        let comment2 = null;
        if (identity.isNode(item2)) {
          if (!chompKeep && item2.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item2.commentBefore, chompKeep);
          if (item2.comment)
            comment2 = item2.comment;
        } else if (identity.isPair(item2)) {
          const ik = identity.isNode(item2.key) ? item2.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str3 = stringify.stringify(item2, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str3 += stringifyComment.lineComment(str3, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines.push(blockItemPrefix + str3);
      }
      let str2;
      if (lines.length === 0) {
        str2 = flowChars.start + flowChars.end;
      } else {
        str2 = lines[0];
        for (let i = 1; i < lines.length; ++i) {
          const line = lines[i];
          str2 += line ? `
${indent2}${line}` : "\n";
        }
      }
      if (comment) {
        str2 += "\n" + stringifyComment.indentComment(commentString(comment), indent2);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str2;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent: indent2, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item2 = items[i];
        let comment = null;
        if (identity.isNode(item2)) {
          if (item2.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item2.commentBefore, false);
          if (item2.comment)
            comment = item2.comment;
        } else if (identity.isPair(item2)) {
          const ik = identity.isNode(item2.key) ? item2.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item2.value) ? item2.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item2.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str2 = stringify.stringify(item2, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines.length > linesAtValue || str2.includes("\n"));
        if (i < items.length - 1) {
          str2 += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str2.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str2 += ",";
          }
        }
        if (comment)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment));
        lines.push(str2);
        linesAtValue = lines.length;
      }
      const { start, end } = flowChars;
      if (lines.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str2 = start;
          for (const line of lines)
            str2 += line ? `
${indentStep}${indent2}${line}` : "\n";
          return `${str2}
${indent2}${end}`;
        } else {
          return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent: indent2, options: { commentString } }, lines, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent2);
        lines.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item2) => sortEntries(_pair, item2) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node2 = it?.value;
        return (!keepScalar && identity.isScalar(node2) ? node2.value : node2) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item2 of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item2);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item2 of this.items) {
          if (!identity.isPair(item2))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item2)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item2 of this.items)
          seq.push(toJS.toJS(item2, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str2) => str2,
      stringify(item2, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item2, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source: source2 }, ctx) => typeof source2 === "string" && nullTag.test.test(source2) ? source2 : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str2) => new Scalar.Scalar(str2[0] === "t" || str2[0] === "T"),
      stringify({ source: source2, value }, ctx) {
        if (source2 && boolTag.test.test(source2)) {
          const sv = source2[0] === "t" || source2[0] === "T";
          if (value === sv)
            return source2;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num2 = typeof value === "number" ? value : Number(value);
      if (!isFinite(num2))
        return isNaN(num2) ? ".nan" : num2 < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str2) => str2.slice(-3).toLowerCase() === "nan" ? NaN : str2[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str2) => parseFloat(str2),
      stringify(node2) {
        const num2 = Number(node2.value);
        return isFinite(num2) ? num2.toExponential() : stringifyNumber.stringifyNumber(node2);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str2) {
        const node2 = new Scalar.Scalar(parseFloat(str2));
        const dot = str2.indexOf(".");
        if (dot !== -1 && str2[str2.length - 1] === "0")
          node2.minFractionDigits = str2.length - dot - 1;
        return node2;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str2, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str2) : parseInt(str2.substring(offset), radix);
    function intStringify(node2, radix, prefix) {
      const { value } = node2;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node2);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 8, opt),
      stringify: (node2) => intStringify(node2, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 16, opt),
      stringify: (node2) => intStringify(node2, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool2 = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool2.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str2) => str2,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str2) => str2 === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str2, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str2) : parseInt(str2, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str2) => parseFloat(str2),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str2, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str2)}`);
        return str2;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str2 = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str2.length);
          for (let i = 0; i < str2.length; ++i)
            buffer[i] = str2.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str2;
        if (typeof node_buffer.Buffer === "function") {
          str2 = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str2 = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str2.length / lineWidth);
          const lines = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines[i] = str2.substr(o, lineWidth);
          }
          str2 = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str2 }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item2 = seq.items[i];
          if (identity.isPair(item2))
            continue;
          else if (identity.isMap(item2)) {
            if (item2.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item2.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item2.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item2.commentBefore}
${pair.key.commentBefore}` : item2.commentBefore;
            if (item2.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item2.comment}
${cn.comment}` : item2.comment;
            }
            item2 = pair;
          }
          seq.items[i] = identity.isPair(item2) ? item2 : new Pair.Pair(item2);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source: source2 }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source2 && boolObj.test.test(source2))
        return source2;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str2) => str2.slice(-3).toLowerCase() === "nan" ? NaN : str2[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str2) => parseFloat(str2.replace(/_/g, "")),
      stringify(node2) {
        const num2 = Number(node2.value);
        return isFinite(num2) ? num2.toExponential() : stringifyNumber.stringifyNumber(node2);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str2) {
        const node2 = new Scalar.Scalar(parseFloat(str2.replace(/_/g, "")));
        const dot = str2.indexOf(".");
        if (dot !== -1) {
          const f = str2.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node2.minFractionDigits = f.length;
        }
        return node2;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str2, offset, radix, { intAsBigInt }) {
      const sign = str2[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str2 = str2.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str2 = `0b${str2}`;
            break;
          case 8:
            str2 = `0o${str2}`;
            break;
          case 16:
            str2 = `0x${str2}`;
            break;
        }
        const n2 = BigInt(str2);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str2, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node2, radix, prefix) {
      const { value } = node2;
      if (intIdentify(value)) {
        const str2 = value.toString(radix);
        return value < 0 ? "-" + prefix + str2.substr(1) : prefix + str2;
      }
      return stringifyNumber.stringifyNumber(node2);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 2, opt),
      stringify: (node2) => intStringify(node2, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 1, 8, opt),
      stringify: (node2) => intStringify(node2, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 16, opt),
      stringify: (node2) => intStringify(node2, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str2, asBigInt) {
      const sign = str2[0];
      const parts = sign === "-" || sign === "+" ? str2.substring(1) : str2;
      const num2 = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num2(60) + num2(p), num2(0));
      return sign === "-" ? num2(-1) * res : res;
    }
    function stringifySexagesimal(node2) {
      let { value } = node2;
      let num2 = (n) => n;
      if (typeof value === "bigint")
        num2 = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node2);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num2(-1);
      }
      const _60 = num2(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str2, _onError, { intAsBigInt }) => parseSexagesimal(str2, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str2) => parseSexagesimal(str2, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str2) {
        const match2 = str2.match(timestamp.test);
        if (!match2)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day2, hour, minute, second] = match2.map(Number);
        const millisec = match2[7] ? Number((match2[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day2, hour || 0, minute || 0, second || 0, millisec);
        const tz = match2[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool2 = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool2.trueTag,
      bool2.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool2 = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool2.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines.push("---");
      const ctx = stringify.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines.length !== 1)
          lines.unshift("");
        const cs = commentString(doc.commentBefore);
        lines.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
          lines[lines.length - 1] = `--- ${body}`;
        } else
          lines.push(body);
      } else {
        lines.push(stringify.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines.push("...");
            lines.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines.push(`... ${cs}`);
          }
        } else {
          lines.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
            lines.push("");
          lines.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt;
        let { version: version2 } = opt;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version2 = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version: version2 });
        this.setSchema(version2, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path12, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path12, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node2, name3) {
        if (!node2.anchor) {
          const prev = anchors.anchorNames(this);
          node2.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name3 || prev.has(name3) ? anchors.findNewAnchor(name3 || "a", prev) : name3;
        }
        return new Alias.Alias(node2.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node2 = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node2))
          node2.flow = true;
        setAnchors();
        return node2;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v = this.createNode(value, null, options);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path12) {
        if (Collection.isEmptyPath(path12)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path12) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path12, keepScalar) {
        if (Collection.isEmptyPath(path12))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path12, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path12) {
        if (Collection.isEmptyPath(path12))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path12) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path12, value) {
        if (Collection.isEmptyPath(path12)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path12), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path12, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version2, options = {}) {
        if (typeof version2 === "number")
          version2 = String(version2);
        let opt;
        switch (version2) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version2;
            else
              this.directives = new directives.Directives({ version: version2 });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version2);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name3, pos, code, message) {
        super();
        this.name = name3;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens2, { flow, indicator, next: next2, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens2) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next2?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens2[tokens2.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next2 && next2.type !== "space" && next2.type !== "newline" && next2.type !== "comma" && (next2.type !== "scalar" || next2.source !== "")) {
        onError(next2.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next2?.type === "block-map" || next2?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent2, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent2 && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node2 = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node2.range[2];
        seq.items.push(node2);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep = "";
        for (const token of end) {
          const { source: source2, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source2.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep + cb;
              sep = "";
              break;
            }
            case "newline":
              if (comment)
                sep += source2;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source2.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap2 = fc.start.source === "{";
      const fcName = isMap2 ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap2 ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap2 && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap2 && !sep && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap2 && !props.found && ctx.options.strict) {
              if (sep)
                for (const st of sep) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap2) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap2 ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name3 = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name3} must end with a ${expectedEnd}` : `${name3} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node2 = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node2.range = coll.range;
      node2.tag = tagName;
      if (tag?.format)
        node2.format = tag.format;
      return node2;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar3, onError) {
      const start = scalar3.offset;
      const header = parseBlockScalarHeader(scalar3, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines = scalar3.source ? splitLines(scalar3.source) : [];
      let chompStart = lines.length;
      for (let i = lines.length - 1; i >= 0; --i) {
        const content = lines[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar3.source)
          end2 += scalar3.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar3.indent + header.indent;
      let offset = scalar3.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent2, content] = lines[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent2.length > trimIndent)
            trimIndent = indent2.length;
        } else {
          if (indent2.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent2.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent2.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent2.length + content.length + 1;
      }
      for (let i = lines.length - 1; i >= chompStart; --i) {
        if (lines[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent2, content] = lines[i];
        offset += indent2.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent2.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent2 = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep + indent2.slice(trimIndent) + content;
          sep = "\n";
        } else if (indent2.length > trimIndent || content[0] === "	") {
          if (sep === " ")
            sep = "\n";
          else if (!prevMoreIndented && sep === "\n")
            sep = "\n\n";
          value += sep + indent2.slice(trimIndent) + content;
          sep = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep === "\n")
            value += "\n";
          else
            sep = "\n";
        } else {
          value += sep + content;
          sep = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines.length; ++i)
            value += "\n" + lines[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar3.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source: source2 } = props[0];
      const mode = source2[0];
      let indent2 = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source2.length; ++i) {
        const ch = source2[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent2 && n)
            indent2 = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source2}`);
      let hasSpace = false;
      let comment = "";
      let length = source2.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent: indent2, chomp, comment, length };
    }
    function splitLines(source2) {
      const split = source2.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines.push([split[i], split[i + 1]]);
      return lines;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar3, strict, onError) {
      const { offset, type, source: source2, end } = scalar3;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source2, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source2, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source2, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar3, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source2.length, offset + source2.length]
          };
      }
      const valueEnd = offset + source2.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source2, onError) {
      let badChar = "";
      switch (source2[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source2[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source2[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source2);
    }
    function singleQuotedValue(source2, onError) {
      if (source2[source2.length - 1] !== "'" || source2.length === 1)
        onError(source2.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source2.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source2) {
      const line = /(.*?)\r?\n/sy;
      let match2 = line.exec(source2);
      if (!match2)
        return source2;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match2[1].replace(trimEnd, "");
      let sep = " ";
      let pos = line.lastIndex;
      while (match2 = line.exec(source2)) {
        const lm = match2[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep === "\n")
            res += sep;
          else
            sep = "\n";
        } else {
          res += sep + lm;
          sep = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match2 = last.exec(source2);
      return res + sep + (match2?.[1] ?? "");
    }
    function doubleQuotedValue(source2, onError) {
      let res = "";
      for (let i = 1; i < source2.length - 1; ++i) {
        const ch = source2[i];
        if (ch === "\r" && source2[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source2, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next2 = source2[++i];
          const cc = escapeCodes[next2];
          if (cc)
            res += cc;
          else if (next2 === "\n") {
            next2 = source2[i + 1];
            while (next2 === " " || next2 === "	")
              next2 = source2[++i + 1];
          } else if (next2 === "\r" && source2[i + 1] === "\n") {
            next2 = source2[++i + 1];
            while (next2 === " " || next2 === "	")
              next2 = source2[++i + 1];
          } else if (next2 === "x" || next2 === "u" || next2 === "U") {
            const length = next2 === "x" ? 2 : next2 === "u" ? 4 : 8;
            res += parseCharCode(source2, i + 1, length, onError);
            i += length;
          } else {
            const raw = source2.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next2 = source2[i + 1];
          while (next2 === " " || next2 === "	")
            next2 = source2[++i + 1];
          if (next2 !== "\n" && !(next2 === "\r" && source2[i + 2] === "\n"))
            res += i > wsStart ? source2.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source2[source2.length - 1] !== '"' || source2.length === 1)
        onError(source2.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source2, offset) {
      let fold = "";
      let ch = source2[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source2[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source2[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source2, offset, length, onError) {
      const cc = source2.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw = source2.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar3;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar3 = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar3 = new Scalar.Scalar(value);
      }
      scalar3.range = range;
      scalar3.source = value;
      if (type)
        scalar3.type = type;
      if (tagName)
        scalar3.tag = tagName;
      if (tag.format)
        scalar3.format = tag.format;
      if (comment)
        scalar3.comment = comment;
      return scalar3;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node2;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node2 = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node2 = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node2.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node2 = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node2.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node2 ?? (node2 = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node2.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node2) || typeof node2.value !== "string" || node2.tag && node2.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node2.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node2.comment = comment;
        else
          node2.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node2.srcToken = token;
      return node2;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node2 = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node2.anchor = anchor.source.substring(1);
        if (node2.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node2.spaceBefore = true;
      if (comment) {
        node2.comment = comment;
        node2.range[2] = end;
      }
      return node2;
    }
    function composeAlias({ options }, { offset, source: source2, end }, onError) {
      const alias = new Alias.Alias(source2.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source2.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source2.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source: source2 } = src;
      return [offset, offset + (typeof source2 === "string" ? source2.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source2 = prelude[i];
        switch (source2[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source2.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source2, code, message, warning) => {
          const pos = getErrorPos(source2);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens2, forceDoc = false, endOffset = -1) {
        for (const token of tokens2)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context2) {
      const { implicitKey = false, indent: indent2, inFlow = false, offset = -1, type = "PLAIN" } = context2;
      const source2 = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent2 > 0 ? " ".repeat(indent2) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context2.end ?? [
        { type: "newline", offset: -1, indent: indent2, source: "\n" }
      ];
      switch (source2[0]) {
        case "|":
        case ">": {
          const he = source2.indexOf("\n");
          const head = source2.substring(0, he);
          const body = source2.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent: indent2, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent: indent2, source: "\n" });
          return { type: "block-scalar", offset, indent: indent2, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent: indent2, source: source2, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent: indent2, source: source2, end };
        default:
          return { type: "scalar", offset, indent: indent2, source: source2, end };
      }
    }
    function setScalarValue(token, value, context2 = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context2;
      let indent2 = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent2 === "number")
        indent2 += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source2 = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent2 === null,
        indent: indent2 !== null && indent2 > 0 ? " ".repeat(indent2) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source2[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source2);
          break;
        case '"':
          setFlowScalarValue(token, source2, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source2, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source2, "scalar");
      }
    }
    function setBlockScalarValue(token, source2) {
      const he = source2.indexOf("\n");
      const head = source2.substring(0, he);
      const body = source2.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent2 = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent: indent2, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent: indent2, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent: indent2, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source2, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source2;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source2.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source: source2, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source2.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source: source2, end: [nl] });
          break;
        }
        default: {
          const indent2 = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent: indent2, source: source2, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item2 of token.items)
            res += stringifyItem(item2);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item2 of token.items)
            res += stringifyItem(item2);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep)
        for (const st of sep)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path12) => {
      let item2 = cst;
      for (const [field, index] of path12) {
        const tok = item2?.[field];
        if (tok && "items" in tok) {
          item2 = tok.items[index];
        } else
          return void 0;
      }
      return item2;
    };
    visit.parentCollection = (cst, path12) => {
      const parent = visit.itemAtPath(cst, path12.slice(0, -1));
      const field = path12[path12.length - 1][0];
      const coll = parent?.[field];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path12, item2, visitor) {
      let ctrl = visitor(item2, path12);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field of ["key", "value"]) {
        const token = item2[field];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path12.concat([[field, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field === "key")
            ctrl = ctrl(item2, path12);
        }
      }
      return typeof ctrl === "function" ? ctrl(item2, path12) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar2 = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source2) {
      switch (source2) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source2[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar2;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source2, incomplete = false) {
        if (source2) {
          if (typeof source2 !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source2 : source2;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next2 = this.next ?? "stream";
        while (next2 && (incomplete || this.hasChars(1)))
          next2 = yield* this.parseNext(next2);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent2 = 0;
          while (ch === " ")
            ch = this.buffer[++indent2 + offset];
          if (ch === "\r") {
            const next2 = this.buffer[indent2 + offset + 1];
            if (next2 === "\n" || !next2 && !this.atEnd)
              return offset + indent2 + 1;
          }
          return ch === "\n" || indent2 >= this.indentNext || !ch && !this.atEnd ? offset + indent2 : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next2) {
        switch (next2) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent2 = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent2 = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent2 !== -1 && indent2 < this.indentNext && line[0] !== "#" || indent2 === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent2 === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next2 = this.charAt(1);
            if (this.flowKey || isEmpty(next2) || next2 === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent2 = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent2 += 1;
              break;
            case "\n":
              nl = i2;
              indent2 = 0;
              break;
            case "\r": {
              const next2 = this.buffer[i2 + 1];
              if (!next2 && !this.atEnd)
                return this.setNext("block-scalar");
              if (next2 === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent2 >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent2;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent2 > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next2 = this.buffer[i + 1];
            if (isEmpty(next2) || inFlow && flowIndicatorChars.has(next2))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next2 = this.buffer[i + 1];
            if (ch === "\r") {
              if (next2 === "\n") {
                i += 1;
                ch = "\n";
                next2 = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next2 === "#" || inFlow && flowIndicatorChars.has(next2))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list2, type) {
      for (let i = 0; i < list2.length; ++i)
        if (list2[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list2) {
      for (let i = 0; i < list2.length; ++i) {
        switch (list2[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source2) {
      if (source2.length < 1e5)
        Array.prototype.push.apply(target, source2);
      else
        for (let i = 0; i < source2.length; ++i)
          target.push(source2[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source2, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source2, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source2) {
        this.source = source2;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source2));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source2.length;
          return;
        }
        const type = cst.tokenType(source2);
        if (!type) {
          const message = `Not a YAML token: ${source2}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source: source2 });
          this.offset += source2.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source2.length);
              break;
            case "space":
              if (this.atNewLine && source2[0] === " ")
                this.indent += source2.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source2.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source2.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar3) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep;
          if (scalar3.end) {
            sep = scalar3.end;
            sep.push(this.sourceToken);
            delete scalar3.end;
          } else
            sep = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar3.offset,
            indent: scalar3.indent,
            items: [{ start, key: scalar3, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar3);
      }
      *blockScalar(scalar3) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar3.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar3.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep = it.sep;
                  sep.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs2 = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs2, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs2);
              } else {
                Object.assign(it, { key: fs2, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs2 = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs2, sep: [] });
              else if (it.sep)
                this.stack.push(fs2);
              else
                Object.assign(it, { key: fs2, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep = fc.end.splice(1, fc.end.length);
            sep.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent2) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent2)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments(source2, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source2)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source2, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source2, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument2(source2, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source2), true, source2.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source2, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source2, lineCounter2));
      }
      return doc;
    }
    function parse2(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument2(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent2 = Math.round(options);
        options = indent2 < 1 ? void 0 : indent2 > 8 ? { indent: 8 } : { indent: indent2 };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse2;
    exports.parseAllDocuments = parseAllDocuments;
    exports.parseDocument = parseDocument2;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// packages/core/src/deployment-journal.ts
import path from "node:path";
import { open, readFile } from "node:fs/promises";
var coordinationBoundary = "One managed home and schema. Serialize other homes and machines externally. Client exit is not server completion.";
function journalBinding(runId, plan) {
  return {
    runId,
    planId: plan.id,
    planDigest: plan.digest,
    targetDigest: plan.targetDigest,
    sourceDigest: plan.sourceDigest
  };
}
async function appendJournal(runDir, event, updateState = true) {
  const trace = correlationId();
  if (trace && !event.correlationId) event = { ...event, correlationId: trace };
  const journal2 = await open(path.join(runDir, "journal.jsonl"), "a", 384);
  try {
    await journal2.writeFile(JSON.stringify(event) + "\n");
    await journal2.sync();
  } finally {
    await journal2.close();
  }
  if (updateState) await writeJson(path.join(runDir, "state.json"), event);
}
var phase = external_exports.enum(["prepared", "submitted", "confirmed", "rejected", "unknown"]);
var operationKey = (operation) => operation.kind === "import" ? "import" : operation.file;
function operationBinding(plan, operation) {
  const selected = plan.schemaVersion === 4 || plan.schemaVersion === 5 ? plan.importSelection.effective?.digest : void 0;
  return {
    kind: operation.kind,
    file: operation.file ?? null,
    checksum: operation.sha256 ?? selected ?? plan.sourceDigest
  };
}
function writeJournal(directory, runId, plan) {
  let active;
  async function record(operation, status) {
    await appendJournal(
      directory,
      {
        ...journalBinding(runId, plan),
        state: "operation",
        at: (/* @__PURE__ */ new Date()).toISOString(),
        operation: operationBinding(plan, operation),
        status
      },
      false
    );
    if (status === "submitted") active = operation;
    else if (status !== "prepared") active = void 0;
  }
  return {
    prepare: async () => {
      for (const op of plan.operations) if (op.kind !== "verify") await record(op, "prepared");
    },
    submit: (op) => record(op, "submitted"),
    finish: async (status) => {
      if (active) await record(active, status);
    }
  };
}
var journalError = () => new Fault(
  "RECOVERY_JOURNAL_INVALID",
  "Deployment evidence is missing, out of order or differs from the original run, plan, target or script. Keep the ownership block.",
  5,
  "conflict"
);
var eventSchema = external_exports.looseObject({
  runId: external_exports.string(),
  state: external_exports.enum([
    "approved",
    "backing_up",
    "migrating",
    "importing",
    "verifying",
    "failed",
    "succeeded",
    "outcome_unknown",
    "operation",
    "reconciled",
    "settling",
    "dependency"
  ]),
  planDigest: external_exports.string().optional(),
  planId: external_exports.string().optional(),
  targetDigest: external_exports.string().optional(),
  sourceDigest: external_exports.string().optional(),
  details: external_exports.looseObject({ code: external_exports.string().optional(), reconciled: external_exports.boolean().optional() }).optional()
});
async function readDeploymentJournal(directory, runId, plan) {
  try {
    const raw = await readFile(path.join(directory, "journal.jsonl"), "utf8");
    if (!raw.endsWith("\n") || !raw.trim()) throw journalError();
    const events = raw.trimEnd().split("\n").map((line) => eventSchema.parse(JSON.parse(line)));
    const phases = /* @__PURE__ */ new Map();
    const binding = journalBinding(runId, plan);
    const operations = plan.operations.filter((op) => op.kind !== "verify");
    let importStarted = false, verified = false, settling = false, reconciled = false;
    let lastCode;
    const transitions = {
      approved: ["backing_up"],
      backing_up: ["migrating"],
      migrating: ["importing", "succeeded"],
      importing: ["verifying"],
      verifying: ["succeeded"]
    };
    let previous;
    for (const event of events) {
      if (event.runId !== runId || Object.entries(binding).some(([k, v]) => event[k] !== void 0 && event[k] !== v))
        throw journalError();
      if (event.state === "dependency") {
        if (plan.schemaVersion !== 5 || event.planDigest !== plan.digest || event.sourceDigest !== plan.sourceDigest || event.targetDigest !== plan.targetDigest)
          throw journalError();
        continue;
      }
      if (event.state === "reconciled") {
        reconciled = true;
        continue;
      }
      if (event.state === "settling") {
        settling = true;
        continue;
      }
      if (event.details?.reconciled) continue;
      if (event.state !== "operation") {
        if (event.planDigest !== plan.digest || event.planId !== plan.id || event.targetDigest !== plan.targetDigest)
          throw journalError();
        if (!previous && event.state !== "approved" || previous && (!transitions[previous] || !transitions[previous].includes(event.state) && !["outcome_unknown", "failed"].includes(event.state)))
          throw journalError();
        previous = event.state;
        if (event.state === "importing") importStarted = true;
        if (event.state === "verifying") verified = true;
        if (event.details?.code) lastCode = event.details.code;
        continue;
      }
      if (event.sourceDigest !== plan.sourceDigest || event.planDigest !== plan.digest || event.targetDigest !== plan.targetDigest || event.planId !== plan.id)
        throw journalError();
      const op = operations.find(
        (item2) => canonical(operationBinding(plan, item2)) === canonical(event.operation)
      );
      if (!op) throw journalError();
      const key = operationKey(op), last = phases.get(key), next2 = phase.parse(event.status);
      if (!last && next2 !== "prepared" || last === "prepared" && next2 !== "submitted" || last === "submitted" && !["confirmed", "rejected", "unknown"].includes(next2) || last && last !== "prepared" && last !== "submitted")
        throw journalError();
      if (next2 === "submitted" && operations.slice(0, operations.indexOf(op)).some((item2) => phases.get(operationKey(item2)) !== "confirmed"))
        throw journalError();
      phases.set(key, next2);
    }
    if (!previous || phases.size && phases.size !== operations.length) throw journalError();
    const state = eventSchema.parse(await readJson(path.join(directory, "state.json")));
    if (state.runId !== runId || Object.entries(binding).some(([k, v]) => state[k] !== void 0 && state[k] !== v))
      throw journalError();
    const importPhase = phases.get("import");
    const reachedImport = importStarted && importPhase !== "prepared";
    const submittedUnknown = [...phases.values()].some((p) => ["submitted", "unknown"].includes(p));
    return {
      phases,
      verified,
      importStarted: reachedImport,
      settling,
      reconciled,
      lastCode,
      originalState: previous,
      submittedUnknown,
      executionSettled: verified || importPhase === "confirmed" || importPhase === "rejected" || !submittedUnknown && !reachedImport && phases.size > 0
    };
  } catch {
    throw journalError();
  }
}
async function scriptEvidence(control, runId, plan, journal2) {
  const history = await control.history(), packages = await control.packages(plan.projectId);
  const scripts = plan.operations.filter((op) => op.kind === "migration" || op.kind === "package");
  const known = [], unknown = [];
  const seen = /* @__PURE__ */ new Set();
  for (const operation of scripts) {
    const { file, sha256 } = operation;
    if (!file || !sha256 || plan.sources[file] !== sha256 || seen.has(file)) throw journalError();
    seen.add(file);
    const version2 = path.basename(file), marker = journal2.phases.get(file);
    const row = operation.kind === "migration" ? history.find((h) => h.version === version2) : void 0;
    if (row && (row.checksum !== sha256 || row.run_id !== runId))
      throw new Fault(
        "MIGRATION_HISTORY_CONFLICT",
        "History differs from the run and its script checksum.",
        5
      );
    const applied = row?.status === "succeeded" || operation.kind === "package" && packages[file] === sha256;
    if (applied || marker === "confirmed") {
      known.push({
        kind: operation.kind,
        file,
        checksum: sha256,
        version: version2,
        applied: true
      });
    } else if (marker === "prepared" || marker === "rejected" && operation.kind === "package") {
      known.push({
        kind: operation.kind,
        file,
        checksum: sha256,
        version: version2,
        applied: false
      });
    } else unknown.push(operation);
  }
  return { known, unknown };
}
var digest = external_exports.string().regex(/^[0-9a-f]{64}$/u);
var attestationSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(2),
  runId: external_exports.uuid(),
  planId: external_exports.uuid(),
  planDigest: digest,
  targetDigest: digest,
  sourceDigest: digest,
  environment: external_exports.string(),
  at: external_exports.iso.datetime(),
  userRequest: external_exports.string().min(1),
  executionSettled: external_exports.literal(true),
  importStarted: external_exports.boolean(),
  statements: external_exports.array(
    external_exports.strictObject({
      kind: external_exports.enum(["package", "migration"]),
      file: external_exports.string(),
      version: external_exports.string(),
      checksum: digest,
      applied: external_exports.boolean()
    })
  ),
  releasedOwner: external_exports.unknown(),
  workingCopy: external_exports.enum(["not-held", "held-import-started", "released"])
});
async function readAttestation(directory, runId, plan) {
  const newer = path.join(directory, "reconciliation-v2.json");
  const file = await exists(newer) ? newer : path.join(directory, "reconciliation.json");
  if (!await exists(file)) return;
  const value = await readJson(file);
  if (value?.schemaVersion === void 0) return;
  const { proof, ...data } = value;
  const checked = attestationSchema.safeParse(data);
  if (!checked.success || proof !== hash(canonical(data)) || Object.entries(journalBinding(runId, plan)).some(([key, v]) => data[key] !== v) || data.environment !== plan.environment)
    throw journalError();
  return checked.data;
}
async function saveAttestation(directory, record) {
  const data = attestationSchema.parse(record);
  const original = path.join(directory, "reconciliation.json");
  await writeJson(await exists(original) ? path.join(directory, "reconciliation-v2.json") : original, {
    ...data,
    proof: hash(canonical(data))
  });
}

// packages/core/src/mixed-deployment.ts
import path2 from "node:path";
import { readFile as readFile2 } from "node:fs/promises";

// packages/core/src/sql-review.ts
function sqlTokens(sql) {
  const tokens2 = [];
  for (let i = 0; i < sql.length; ) {
    if (/\s/.test(sql[i])) {
      i++;
      continue;
    }
    if (sql.startsWith("--", i)) {
      i = sql.indexOf("\n", i);
      if (i < 0) break;
      continue;
    }
    if (sql.startsWith("/*", i)) {
      const end = sql.indexOf("*/", i + 2);
      i = end < 0 ? sql.length : end + 2;
      continue;
    }
    if (!sql.slice(sql.lastIndexOf("\n", i - 1) + 1, i).trim() && /^REM(?:ARK)?(?:[ \t]|$)(?![ \t]*:=)/i.test(sql.slice(i))) {
      const end = sql.indexOf("\n", i);
      if (end < 0) break;
      i = end + 1;
      continue;
    }
    const start = i;
    const q = /^[qQ]'([\[({<]|[^\w\s])/.exec(sql.slice(i));
    if (q) {
      const closing = { "[": "]", "(": ")", "{": "}", "<": ">" }[q[1]] ?? q[1];
      const end = sql.indexOf(closing + "'", i + 3);
      tokens2.push({
        value: sql.slice(i + 3, end < 0 ? sql.length : end),
        literal: true,
        start,
        end: end < 0 ? sql.length : end + 2
      });
      i = end < 0 ? sql.length : end + 2;
      continue;
    }
    if (sql[i] === "'") {
      let value = "";
      i++;
      while (i < sql.length) {
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            value += "'";
            i += 2;
          } else {
            i++;
            break;
          }
        } else value += sql[i++];
      }
      tokens2.push({ value, literal: true, start, end: i });
      continue;
    }
    if (sql[i] === '"') {
      let value = '"';
      i++;
      while (i < sql.length) {
        value += sql[i];
        if (sql[i++] === '"') {
          if (sql[i] === '"') value += sql[i++];
          else break;
        }
      }
      tokens2.push({ value, start, end: i });
      continue;
    }
    const word = /^[A-Za-z][\w$#]*/.exec(sql.slice(i));
    if (word) {
      i += word[0].length;
      tokens2.push({ value: word[0].toUpperCase(), start, end: i });
    } else {
      const value = sql[i++];
      tokens2.push({ value, start, end: i });
    }
  }
  return tokens2;
}
function executableSql(sql) {
  const code = sql.split("").map((char) => /\s/.test(char) ? char : " ");
  for (const token of sqlTokens(sql))
    if (!token.literal) for (let i = token.start; i < token.end; i++) code[i] = sql[i];
  return code.join("");
}
var plainCreateKinds = /* @__PURE__ */ new Set(["TABLE", "VIEW", "INDEX", "SEQUENCE", "SYNONYM", "MATERIALIZED-VIEW"]);
var programKinds = /* @__PURE__ */ new Set(["PACKAGE", "PROCEDURE", "FUNCTION", "TRIGGER", "TYPE", "JAVA", "LIBRARY"]);
var kindModifiers = /* @__PURE__ */ new Set([
  "OR",
  "REPLACE",
  "FORCE",
  "NOFORCE",
  "EDITIONABLE",
  "NONEDITIONABLE",
  "UNIQUE",
  "BITMAP",
  "MULTIVALUE",
  "PUBLIC",
  "PRIVATE",
  "GLOBAL",
  "TEMPORARY",
  "SHARDED",
  "DUPLICATED",
  "IMMUTABLE",
  "BLOCKCHAIN",
  "BIGFILE",
  "SMALLFILE",
  "AND",
  "RESOLVE",
  "COMPILE"
]);
var compoundKinds = {
  MATERIALIZED: ["VIEW", "ZONEMAP"],
  DATABASE: ["LINK"],
  PACKAGE: ["BODY"],
  TYPE: ["BODY"],
  ROLLBACK: ["SEGMENT"],
  RESTORE: ["POINT"],
  FLASHBACK: ["ARCHIVE"],
  ANALYTIC: ["VIEW"],
  ATTRIBUTE: ["DIMENSION"],
  LOCKDOWN: ["PROFILE"]
};
var queryBuiltins = new Set(
  "ABS ACOS ADD_MONTHS ALL AND ANY ASCII ASCIISTR ASIN ATAN ATAN2 AVG BETWEEN BIN_TO_NUM BINARY_DOUBLE BINARY_FLOAT BITAND BY CARDINALITY CASE CAST CEIL CHAR CHARTOROWID CHR COALESCE COLLECT COMPOSE CONCAT CONNECT CONVERT CORR COS COSH COUNT COVAR_POP COVAR_SAMP CUBE CUME_DIST CURRENT_DATE CURRENT_TIMESTAMP CV DATE DBTIMEZONE DECODE DECOMPOSE DENSE_RANK DEREF DISTINCT DUMP ELSE EMPTY_BLOB EMPTY_CLOB EXISTS EXP EXTRACT FILTER FIRST FIRST_VALUE FLOAT FLOOR FOR FROM FROM_TZ GREATEST GROUP GROUPING GROUPING_ID HAVING HEXTORAW IN INITCAP INSTR INSTRB INSTRC INTERVAL IS JOIN JSON_ARRAY JSON_ARRAYAGG JSON_EXISTS JSON_MERGEPATCH JSON_OBJECT JSON_OBJECTAGG JSON_QUERY JSON_SCALAR JSON_SERIALIZE JSON_TABLE JSON_TRANSFORM JSON_VALUE KEEP LAG LAST LAST_DAY LAST_VALUE LATERAL LEAD LEAST LENGTH LENGTHB LENGTHC LIKE LISTAGG LN LNNVL LOCALTIMESTAMP LOG LOWER LPAD LTRIM MAX MEDIAN MIN MOD MONTHS_BETWEEN NANVL NCHAR NCHR NEW_TIME NEXT_DAY NLS_INITCAP NLS_LOWER NLS_UPPER NLSSORT NOT NTH_VALUE NTILE NULLIF NUMBER NUMTODSINTERVAL NUMTOYMINTERVAL NVARCHAR2 NVL NVL2 ON ONLY OR ORA_HASH ORDER OVER PARTITION PERCENT_RANK PERCENTILE_CONT PERCENTILE_DISC PIVOT POWER RANGE RANK RATIO_TO_REPORT RAW RAWTOHEX REGEXP_COUNT REGEXP_INSTR REGEXP_LIKE REGEXP_REPLACE REGEXP_SUBSTR REMAINDER REPLACE REVERSE ROLLUP ROUND ROW_NUMBER ROWIDTOCHAR ROWS RPAD RTRIM SELECT SESSIONTIMEZONE SETS SIGN SIN SINH SOME SOUNDEX SQRT STANDARD_HASH STATS_MODE STDDEV STDDEV_POP STDDEV_SAMP SUBSTR SUBSTRB SUBSTRC SUM SYS_CONNECT_BY_PATH SYS_CONTEXT SYS_EXTRACT_UTC SYS_GUID SYSDATE SYSTIMESTAMP TAN TANH THEN TIMESTAMP TO_BINARY_DOUBLE TO_BINARY_FLOAT TO_BLOB TO_CHAR TO_CLOB TO_DATE TO_DSINTERVAL TO_LOB TO_MULTI_BYTE TO_NCHAR TO_NCLOB TO_NUMBER TO_SINGLE_BYTE TO_TIMESTAMP TO_TIMESTAMP_TZ TO_YMINTERVAL TRANSLATE TREAT TRIM TRUNC TZ_OFFSET UNION UNISTR UNPIVOT UPPER USING VALIDATE_CONVERSION VALUE VALUES VAR_POP VAR_SAMP VARCHAR VARCHAR2 VARIANCE VSIZE WHEN WHERE WIDTH_BUCKET WITH WITHIN XMLAGG XMLELEMENT XMLFOREST XMLTABLE XMLTYPE".split(" ")
);
var querySyntax = new Set(
  "AS ASC CROSS DESC FETCH FULL INNER LEFT NEXT NULL NULLS OFFSET OUTER RIGHT ROW UPDATE".split(" ")
);
var sqlIdentifier = /^(?:[A-Z][\w$#]*|"(?:[^"]|"")+")$/;
function inspectSql(sql, depth = 0) {
  const tokens2 = sqlTokens(sql), operations = [];
  const at = (i) => tokens2[i]?.literal ? "" : tokens2[i]?.value ?? "";
  const objectAt = (i) => at(i + 1) === "." ? at(i) + "." + at(i + 2) : at(i) || null;
  const add = (action, object, dangerous, consequence, extra = {}) => operations.push({ action, object, dangerous, consequence, ...extra });
  const units = sql.split(/^\s*\/\s*$/m);
  if (units.length > 1) return units.flatMap((unit) => inspectSql(unit, depth));
  const kindAt = (i) => {
    let cursor = i;
    while (kindModifiers.has(at(cursor))) cursor++;
    let kind = at(cursor);
    if (!/^[A-Z]/.test(kind)) return null;
    cursor++;
    const second = compoundKinds[kind];
    if (second?.includes(at(cursor))) kind += "-" + at(cursor++);
    return { kind, cursor };
  };
  const header = tokens2.filter((token) => !token.literal).slice(0, 6).map((token) => token.value);
  if (header[0] === "CREATE") {
    const found = kindAt(1);
    if (found && programKinds.has(found.kind.split("-")[0]))
      return [
        {
          action: "create-program",
          object: objectAt(found.cursor),
          dangerous: true,
          consequence: "Creates or replaces executable database code; callers and triggers can change behavior."
        }
      ];
  }
  const statementStart = (i) => i === 0 || at(i - 1) === ";" || at(i - 1) === "/";
  const inspectQuery = (start, includeBareNames = true) => {
    for (let i = start + 1; i < tokens2.length && at(i) !== ";"; i++) {
      const name3 = at(i), previous = at(i - 1), next2 = at(i + 1);
      if (!sqlIdentifier.test(name3)) continue;
      if (previous === "FROM" || previous === "JOIN") {
        let end = i;
        while (at(end + 1) === "." && sqlIdentifier.test(at(end + 2))) end += 2;
        if (at(end + 1) !== "(") {
          i = end;
          continue;
        }
      } else if (previous === "AS" || tokens2[i - 1]?.literal && ["FROM", ","].includes(next2)) continue;
      const qualified = previous === ".";
      if (!qualified && next2 !== "." && (queryBuiltins.has(name3) || querySyntax.has(name3))) continue;
      const call = next2 === "(" || qualified || next2 === ".";
      if (!call && !includeBareNames) continue;
      add(
        call ? "query-routine-call" : "query-unresolved-reference",
        qualified ? at(i - 2) + "." + name3 : next2 === "." ? name3 + "." + at(i + 2) : name3,
        true,
        call ? "Queries a possible user-defined routine or sequence; evaluation can change data or schema state." : "A bare query name could be a parameterless routine; resolve it before approving remote execution."
      );
      return;
    }
  };
  let anonymousBlock = false;
  let inspectedQuery = false;
  for (let i = 0; i < tokens2.length; i++) {
    const word = at(i);
    if (word === ";") inspectedQuery = false;
    if (word === "EXECUTE" && at(i + 1) === "IMMEDIATE") {
      const literal = tokens2[i + 2];
      if (literal?.literal && at(i + 3) !== "|" && depth < 4)
        operations.push(...inspectSql(literal.value, depth + 1));
      else
        add(
          "dynamic-sql",
          null,
          true,
          "Dynamic SQL cannot be resolved statically; review the complete script."
        );
    } else if ((word === "EXEC" || word === "EXECUTE") && statementStart(i)) {
      add(
        "plsql-block",
        null,
        true,
        "Executes a database block or routine; review its data and schema effects."
      );
    } else if ((word === "DECLARE" || word === "BEGIN") && statementStart(i)) {
      anonymousBlock = true;
    } else if (word === "DROP") {
      const found = kindAt(i + 1);
      add(
        "drop-" + (found?.kind.toLowerCase() ?? "object"),
        found ? objectAt(found.cursor) : null,
        true,
        "Removes the database object; dependent code can become invalid. Dropping a table removes its data and constraints."
      );
    } else if (word === "TRUNCATE" && ["TABLE", "CLUSTER"].includes(at(i + 1))) {
      add(
        "truncate-" + at(i + 1).toLowerCase(),
        objectAt(i + 2),
        true,
        "Removes all table rows with DDL commit semantics; application metadata backup does not restore data."
      );
    } else if (word === "ALTER" && at(i + 1) === "TABLE") {
      const object = objectAt(i + 2), cursor = at(i + 3) === "." ? i + 5 : i + 3;
      if (at(cursor) === "RENAME" && at(cursor + 1) === "COLUMN")
        add(
          "rename-column",
          object,
          true,
          "Renames the column; dependent SQL, views, constraints and application queries must be updated.",
          { column: at(cursor + 2), renamedTo: at(cursor + 4) }
        );
      else
        add(
          "alter-table",
          object,
          true,
          "Changes the table definition; inspect constraints, stored data and dependent application queries."
        );
    } else if (word === "RENAME") {
      if (at(i - 1) !== "TABLE" && at(i + 1) !== "COLUMN")
        add(
          "rename-object",
          objectAt(i + 1),
          true,
          "Renames an object; dependent references require review."
        );
    } else if (["INSERT", "UPDATE", "DELETE", "MERGE"].includes(word) && // Not DML: a foreign key's ON DELETE CASCADE/SET NULL clause and a SELECT ... FOR UPDATE lock.
    !(at(i - 1) === "ON" && word === "DELETE") && !(at(i - 1) === "FOR" && word === "UPDATE")) {
      const cursor = ["INTO", "FROM"].includes(at(i + 1)) ? i + 2 : i + 1;
      add(
        word.toLowerCase(),
        objectAt(cursor),
        true,
        "Mutates business data; an APEX application backup does not restore affected rows."
      );
    } else if (["GRANT", "REVOKE", "AUDIT", "NOAUDIT", "ADMINISTER"].includes(word) || word === "ALTER" && ["USER", "SYSTEM", "DATABASE", "SESSION", "PROFILE", "ROLE"].includes(at(i + 1))) {
      add(
        "privileged-sql",
        null,
        true,
        "Changes database privileges, session context or administration settings."
      );
    } else if (word === "ALTER" && statementStart(i)) {
      const found = kindAt(i + 1);
      add(
        "alter-" + (found?.kind.toLowerCase() ?? "object"),
        found ? objectAt(found.cursor) : null,
        true,
        "Changes an existing database object; dependent code, triggers or constraints can change behavior."
      );
    } else if (["PURGE", "FLASHBACK"].includes(word) && statementStart(i)) {
      add(
        word.toLowerCase(),
        null,
        true,
        "Permanently removes or rewinds database objects; review the affected data."
      );
    } else if (word === "CREATE" && statementStart(i)) {
      const found = kindAt(i + 1);
      const replaces = at(i + 1) === "OR" && at(i + 2) === "REPLACE";
      if (!found) continue;
      const kind = found.kind.toLowerCase();
      if (programKinds.has(found.kind.split("-")[0]))
        add(
          "create-program",
          objectAt(found.cursor),
          true,
          "Creates or replaces executable database code; callers and triggers can change behavior."
        );
      else if (plainCreateKinds.has(found.kind)) {
        add(
          "create-" + kind,
          objectAt(found.cursor),
          replaces,
          replaces ? "Replaces an existing database object; dependent queries and code can change behavior." : "Creates a database object in the reviewed application schema."
        );
        if (found.kind === "INDEX") {
          let cursor = found.cursor;
          while (at(cursor) && ![";", "ON"].includes(at(cursor))) cursor++;
          if (at(cursor) === "ON") {
            cursor += at(cursor + 2) === "." ? 4 : 2;
            if (at(cursor) === "(") inspectQuery(cursor, false);
          }
        }
      } else
        add(
          "create-" + kind,
          objectAt(found.cursor),
          true,
          "Creates a privileged or executable database object (users, roles, links, jobs, directories, contexts); review its scope."
        );
    } else if (word === "SELECT" && !inspectedQuery) {
      inspectQuery(i);
      inspectedQuery = true;
    }
  }
  const controlWords = /* @__PURE__ */ new Set([
    "NULL",
    "EXIT",
    "RETURN",
    "END",
    "LOOP",
    "IF",
    "WHILE",
    "FOR",
    "RAISE",
    "CONTINUE"
  ]);
  const routineCall = tokens2.some(
    (token, i) => !token.literal && (token.value === "CALL" || !controlWords.has(token.value) && /^[A-Z][\w$#]*$/.test(token.value) && ["BEGIN", ";", "THEN", "ELSE", "LOOP"].includes(at(i - 1)) && [".", "(", ";"].includes(at(i + 1)))
  );
  const harmlessBlockWords = /* @__PURE__ */ new Set([
    ...controlWords,
    "DECLARE",
    "BEGIN",
    "EXCEPTION",
    "WHEN",
    "OTHERS",
    "THEN",
    "ELSE",
    "ELSIF",
    "IS",
    "NOT",
    "AND",
    "OR",
    "TRUE",
    "FALSE"
  ]);
  const executableBlock = anonymousBlock && tokens2.some(
    (token) => !token.literal && /^[A-Z][\w$#]*$/.test(token.value) && !harmlessBlockWords.has(token.value)
  );
  if (routineCall || executableBlock)
    add(
      "plsql-block",
      null,
      true,
      "Executes a database block or routine; review its data and schema effects."
    );
  return operations.filter(
    (operation, i) => operations.findIndex((other) => JSON.stringify(other) === JSON.stringify(operation)) === i
  );
}

// packages/core/src/mixed-deployment.ts
var digest2 = external_exports.string().regex(/^[0-9a-f]{64}$/u);
var name = external_exports.string().regex(/^[A-Z][A-Z0-9_$#]{0,127}$/u);
var step = external_exports.strictObject({
  file: relativePath,
  checksum: digest2,
  object: name,
  requires: external_exports.array(relativePath).max(32),
  action: external_exports.enum(["replace-package", "create-table", "drop-table", "add-column", "drop-column"]),
  column: name.optional(),
  consequence: external_exports.string().trim().min(1).max(600)
});
var dependencyManifestSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  kind: external_exports.enum(["package-page", "migrations"]),
  page: relativePath,
  steps: external_exports.array(step).min(1).max(32),
  recovery: external_exports.string().trim().min(1).max(1e3),
  qualificationRun: external_exports.uuid().optional()
});
var mixedBindingSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  recoveryVersion: external_exports.literal(1),
  file: relativePath,
  digest: digest2,
  manifest: dependencyManifestSchema,
  order: external_exports.array(external_exports.string()).min(3).max(128),
  verification: external_exports.literal("pending-server-checks"),
  backup: external_exports.literal("selected-apex-metadata-only")
});
var refuse = (message) => {
  throw new Fault(
    "MIXED_DEPENDENCY_UNSUPPORTED",
    message + " Use separate database and application plans or an explicitly reviewed full plan.",
    5,
    "blocked"
  );
};
var opKind = (s) => s.action === "replace-package" ? "package" : "migration";
var objectMention = (source2, object) => new RegExp("(?:^|[^A-Z0-9_$#])" + object.replaceAll("$", "\\$") + "(?![A-Z0-9_$#])", "iu").test(source2);
function validateStep(sql, s) {
  const tokens2 = sqlTokens(sql).filter((t) => !t.literal).map((t) => t.value);
  const statements = inspectSql(sql);
  if (!statements.length || statements.some((item2) => item2.object !== s.object) || tokens2.some((t) => /^(?:WWV_|APEX_|DBMS_SQL|EXECUTE|ALTER_SESSION)/u.test(t)) || tokens2.includes("@") || tokens2.includes("&"))
    refuse("A script includes unreviewed objects, dynamic SQL, client substitution or APEX metadata access.");
  if (s.action === "replace-package") {
    const units = sql.split(/^\s*\/\s*$/mu).map(
      (unit) => sqlTokens(unit).filter((t) => !t.literal).map((t) => t.value)
    ).filter((u) => u.length);
    if (s.column || !/^\s*\/\s*$/mu.test(sql) || units.length > 2 || statements.some((item2) => item2.action !== "create-program") || units.some((unit) => {
      const text3 = unit.join(" ");
      const header = /^CREATE OR REPLACE (?:(?:NON)?EDITIONABLE )?PACKAGE (?:BODY )?([A-Z][\w$#]*) (?:IS|AS|AUTHID) /u.exec(
        text3
      );
      return header?.[1] !== s.object || !/(?:^| )END (?:[A-Z][\w$#]* )?;$/u.test(text3);
    }))
      refuse("Expected only CREATE OR REPLACE of the declared package and its body.");
    return;
  }
  if (statements.length !== 1 || tokens2.filter((t) => t === ";").length !== 1 || tokens2.at(-1) !== ";" || tokens2.includes("/") || tokens2.some(
    (t) => [
      "CASCADE",
      "AS",
      "SELECT",
      "PURGE",
      "RENAME",
      "TRUNCATE",
      "EXEC",
      "REFERENCES",
      "DEFAULT",
      "CONSTRAINT"
    ].includes(t)
  ))
    refuse("A migration must contain one bounded DDL statement with no indirect effects.");
  const text2 = tokens2.join(" ");
  const simpleColumn = "[A-Z][A-Z0-9_$#]* (?:NUMBER|DATE|TIMESTAMP|VARCHAR2|CHAR)(?: \\( \\d+ (?:, \\d+ )?\\))?(?: NOT NULL)?";
  const expected = s.action === "create-table" ? new RegExp(
    "^CREATE TABLE [A-Z][A-Z0-9_$#]* \\( " + simpleColumn + "(?: , " + simpleColumn + ")* \\) ;$",
    "u"
  ) : s.action === "drop-table" ? /^DROP TABLE [A-Z][A-Z0-9_$#]* ;$/u : s.action === "add-column" ? new RegExp("^ALTER TABLE [A-Z][A-Z0-9_$#]* ADD (?:\\( )?" + simpleColumn + "(?: \\))? ;$", "u") : /^ALTER TABLE [A-Z][A-Z0-9_$#]* DROP COLUMN [A-Z][A-Z0-9_$#]* ;$/u;
  if (!expected.test(text2) || s.action.endsWith("column") !== !!s.column || s.column && tokens2[tokens2[4] === "(" || tokens2[4] === "COLUMN" ? 5 : 4] !== s.column)
    refuse("Declared migration does not match the reviewed object, operation and column.");
}
async function bindMixed(ctx, file, files, sources, operations, targetDigest2, packages) {
  if (!file.startsWith(".apexrest/") || !file.endsWith(".json") || path2.posix.normalize(file) !== file)
    refuse("Use a project-private .apexrest JSON dependency declaration.");
  const bytes2 = await readFile2(await syncPath(ctx, file));
  if (bytes2.length > 128 * 1024) refuse("Declaration exceeds 128 KiB.");
  const manifest = dependencyManifestSchema.parse(JSON.parse(bytes2.toString("utf8")));
  if (files.length !== 1 || manifest.page !== files[0] || !scopedExportFile(manifest.page) || /^pages\/p00000/u.test(manifest.page))
    refuse("Declare exactly one existing non-global page.");
  const page2 = await readFile2(
    await syncPath(ctx, path2.posix.join(ctx.config.application.sourceDir, manifest.page)),
    "utf8"
  );
  if (manifest.kind === "package-page") {
    if (manifest.steps.length !== 1 || manifest.steps[0].action !== "replace-package" || manifest.qualificationRun || operations.some((o) => o.kind === "migration"))
      refuse("The package-page contract excludes migrations and multi-step changes.");
  } else {
    if (!manifest.qualificationRun || !manifest.steps.some((s) => s.action !== "replace-package"))
      refuse("A migration requires an earlier qualified package-page run.");
    const prior = await syncPath(ctx, ".apexrest/deployments/" + manifest.qualificationRun);
    const audit = external_exports.strictObject({
      runId: external_exports.uuid(),
      targetDigest: digest2,
      planDigest: digest2,
      unselectedBefore: digest2,
      unselectedAfter: digest2,
      oracleVerified: external_exports.literal(true)
    }).parse(await readJson(path2.join(prior, "qualification.json")));
    const status = external_exports.looseObject({
      runId: external_exports.uuid(),
      state: external_exports.literal("succeeded"),
      targetDigest: digest2,
      planDigest: digest2
    }).parse(await readJson(path2.join(prior, "state.json")));
    const { digest: previous, ...priorPlan } = await readJson(path2.join(prior, "plan.json"));
    if (previous !== hash(canonical(priorPlan)) || previous !== audit.planDigest || priorPlan.schemaVersion !== 5 || priorPlan.targetDigest !== targetDigest2 || priorPlan.projectId !== ctx.config.projectId || mixedBindingSchema.parse(priorPlan.mixed).manifest.kind !== "package-page" || audit.runId !== manifest.qualificationRun || audit.runId !== status.runId || audit.planDigest !== status.planDigest || audit.targetDigest !== targetDigest2 || status.targetDigest !== targetDigest2 || audit.unselectedBefore !== audit.unselectedAfter)
      refuse(
        "The prior package-page Oracle qualification is missing, for another target or contains unrelated changes."
      );
  }
  const seen = /* @__PURE__ */ new Set(), pending = operations.filter((o) => o.kind === "migration" || o.kind === "package");
  const order = [];
  for (const s of manifest.steps) {
    const kind = opKind(s);
    const prefix = (kind === "package" ? ctx.config.database.packagesDir : ctx.config.database.migrationsDir) + "/";
    if (!s.file.startsWith(prefix) || !s.file.endsWith(".sql") || s.checksum !== sources[s.file] || seen.has(s.file) || new Set(s.requires).size !== s.requires.length || s.requires.some((dep) => !seen.has(dep)))
      refuse("A script checksum, order or declared predecessor is unconfirmed.");
    if (kind === "package" && !packages[s.file])
      refuse("A package replacement requires its prior successful checksum.");
    if (!objectMention(page2, s.object) && !manifest.steps.some((other) => other.requires.includes(s.file)) && s.action !== "drop-table")
      refuse("The declared page dependency is not present in the selected source.");
    const script = await readFile2(await syncPath(ctx, s.file));
    if (hash(script) !== s.checksum) refuse("A declared SQL script changed.");
    validateStep(script.toString("utf8"), s);
    seen.add(s.file);
    if (pending.some((o) => o.file === s.file)) {
      const op = pending.shift();
      if (op.file !== s.file || op.sha256 !== s.checksum || op.kind !== kind)
        refuse("SQL order does not match the reviewed dependency graph.");
      order.push("before:" + s.file, "execute:" + s.file);
    }
    order.push("after:" + s.file);
  }
  if (pending.length) refuse("Pending SQL is not included in the declaration.");
  order.push("import:" + manifest.page, "readback:" + manifest.page);
  return mixedBindingSchema.parse({
    schemaVersion: 1,
    recoveryVersion: 1,
    file,
    digest: hash(bytes2),
    manifest,
    order,
    verification: "pending-server-checks",
    backup: "selected-apex-metadata-only"
  });
}
async function verifyMixedStep(oracle, connection, schema, s, phase2, signal) {
  const isPackage = s.action === "replace-package";
  const present = phase2 === "after" ? !s.action.startsWith("drop-") : !["create-table", "add-column"].includes(s.action);
  const query = s.column ? "select column_name object_name, data_type object_type from all_tab_columns where owner=:p_owner and table_name=:p_object and column_name=:p_column" : "select object_name, object_type, status from all_objects where owner=:p_owner and object_name=:p_object and object_type in ('PACKAGE', 'PACKAGE BODY', 'TABLE')";
  const rows = await oracle.jsonQuery(
    query,
    connection,
    { p_owner: schema, p_object: s.object, ...s.column ? { p_column: s.column } : {} },
    signal
  );
  const ok = !present ? rows.length === 0 : s.column ? rows.length === 1 && rows[0]?.object_name === s.column : rows.length > 0 && rows.every(
    (row) => row.object_name === s.object && row.status === "VALID" && (isPackage ? ["PACKAGE", "PACKAGE BODY"].includes(String(row.object_type)) : row.object_type === "TABLE")
  ) && (!isPackage || rows.some((row) => row.object_type === "PACKAGE"));
  if (!ok)
    throw new Fault(
      "MIXED_DEPENDENCY_CHECK_FAILED",
      "Expected " + (present ? "valid" : "absent") + " " + s.object + (s.column ? "." + s.column : "") + " " + phase2 + " " + s.file + ". No later operation may run.",
      5,
      "blocked",
      { phase: phase2, file: s.file, object: s.object }
    );
  return { file: s.file, checksum: s.checksum, phase: phase2, object: s.object, observed: hash(canonical(rows)) };
}

// packages/core/src/source-freeze.ts
import path3 from "node:path";
import { constants } from "node:fs";
import { chmod, copyFile, lstat, mkdir, readdir } from "node:fs/promises";
async function freezeSources(ctx, snapshot2, reviewed, effective, signal) {
  const prefix = ctx.config.application.sourceDir + "/";
  const files = Object.fromEntries(
    Object.entries(reviewed).filter(([file]) => !effective || !file.startsWith(prefix))
  );
  const span = openSpan("sourceFreeze", {
    files: Object.keys(files).length + Object.keys(effective?.files ?? {}).length
  });
  let applicationFiles2 = 0, applicationBytes = 0;
  try {
    const cancel = () => {
      if (signal.aborted)
        throw new Fault("CANCELLED", "Cancelled before freezing deployment sources.", 6, "cancelled");
    };
    cancel();
    if (effective) {
      await checkSnapshot(ctx, effective);
      for (const [file, sha] of Object.entries(effective.files)) files[prefix + file] = sha;
    }
    const root = await syncPath(ctx, snapshot2);
    await mkdir(root, { recursive: true, mode: 448 });
    const application = await syncPath(ctx, path3.join(root, prefix));
    if (await exists(application) && (await readdir(application)).length)
      throw new Fault("SOURCE_DRIFT", "Prepared directory is not empty. Preserve it for inspection.", 5);
    for (const file of Object.keys(files)) {
      cancel();
      const app = file.startsWith(prefix);
      const relative = app ? file.slice(prefix.length) : file;
      if (file.split("/").some((part) => ["", ".", ".."].includes(part)) || file.includes("\\") || path3.isAbsolute(file) || relative.split("/")[0] === PREVIEW_STATE_DIR)
        throw new Fault("SOURCE_DRIFT", "Invalid path in the frozen inventory.", 5);
      const source2 = await syncPath(ctx, app && effective ? path3.join(effective.directory, relative) : file);
      const destination = await syncPath(ctx, path3.join(root, file));
      const info = await lstat(source2);
      if (!info.isFile()) throw new Fault("SPECIAL_FILE_NOT_ALLOWED", "Only regular files may be frozen.", 5);
      await mkdir(path3.dirname(destination), { recursive: true, mode: 448 });
      await copyFile(source2, destination, constants.COPYFILE_EXCL);
      await chmod(destination, 384);
      if (app) {
        applicationFiles2++;
        applicationBytes += info.size;
      }
    }
    cancel();
    if (canonical(await inventory(root)) !== canonical(files))
      throw new Fault("SOURCE_DRIFT", "Frozen inventory differs from the reviewed inputs.", 5);
    cancel();
    return { applicationFiles: applicationFiles2, applicationBytes };
  } catch (error) {
    span.set({ applicationFiles: applicationFiles2, applicationBytes });
    span.fail(error);
    throw error;
  } finally {
    span.end({ applicationFiles: applicationFiles2, applicationBytes });
  }
}

// packages/core/src/export-observations.ts
import { hostname } from "node:os";
var exportCohort = () => hash(
  canonical({
    host: hostname(),
    platform: process.platform,
    arch: process.arch,
    node: process.versions.node.split(".")[0]
  })
);
function median(raw) {
  const values = [...raw].sort((a, b) => a - b), mid = Math.floor(values.length / 2);
  return values.length ? values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2 : 0;
}
var sampleSchema = external_exports.strictObject({
  capturedAt: external_exports.iso.datetime(),
  binding: external_exports.string().length(64),
  host: external_exports.string().length(64),
  operation: external_exports.enum(["page", "full", "shared"]),
  mode: external_exports.enum(["warm", "cold", "unclassified"]),
  transport: external_exports.enum(["direct-cli", "unsupported"]),
  fileCount: external_exports.number().int().positive(),
  durationMs: external_exports.number().nonnegative(),
  verified: external_exports.boolean(),
  status: external_exports.enum(["ok", "failed", "cancelled", "incomplete", "truncated"])
});
var decisionSchema = external_exports.strictObject({
  reason: external_exports.string(),
  old: external_exports.string(),
  current: external_exports.string(),
  at: external_exports.iso.datetime()
});
var policy2 = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  mode: external_exports.enum(["off", "observe", "automatic"]),
  samples: external_exports.array(sampleSchema).max(96),
  decisions: external_exports.array(decisionSchema).max(12),
  previous: exportProfileSchema.optional(),
  admission: external_exports.string().length(64).optional()
});
var exportBinding = (p) => hash(
  canonical({
    targetDigest: p.targetDigest,
    applicationId: String(p.applicationId),
    apexVersion: p.apexVersion,
    compilerVersion: p.compilerVersion
  })
);
var day = 864e5;
var profileHash = (p) => hash(canonical(p));
var isFresh = (time, now, days) => now >= Date.parse(time) && now - Date.parse(time) <= days * day;
function replayExportProfile(profile, samples, now, host = exportCohort()) {
  const cohorts = [];
  const unique = new Map(samples.map((s) => [canonical(s), s]));
  const applicable = [...unique.values()].filter(
    (s) => s.binding === exportBinding(profile) && s.host === host && s.transport === "direct-cli" && s.status === "ok" && s.verified && s.durationMs > 0 && s.operation !== "shared" && (s.operation !== "page" || s.fileCount === 1) && isFresh(s.capturedAt, now, 7) && Date.parse(s.capturedAt) > Date.parse(profile.measuredAt)
  );
  let candidate;
  for (const mode of ["warm", "cold"]) {
    const group2 = (operation) => applicable.filter((s) => s.mode === mode && s.operation === operation).sort((a, b) => a.capturedAt.localeCompare(b.capturedAt) || canonical(a).localeCompare(canonical(b))).slice(-9);
    const page2 = group2("page"), full = group2("full");
    const pageMs = median(page2.map((s) => s.durationMs)), fullMs = median(full.map((s) => s.durationMs));
    const drift = (cost, old) => Math.abs(cost / old - 1) >= 0.3;
    const recommend = page2.length >= 3 && drift(pageMs, profile.pageExportMs) || full.length >= 3 && drift(fullMs, profile.fullExportMs);
    const reason = recommend ? "At least three comparable exports differ from the calibrated median by 30% or more." : "Insufficient comparable drift.";
    cohorts.push({ mode, pageCount: page2.length, fullCount: full.length, pageMs, fullMs, recommend, reason });
    const crossover = (one, all) => Math.floor(all / one) + 1;
    const tight = (list2, center) => median(list2.map((s) => Math.abs(s.durationMs - center))) / center <= 0.2;
    if (!candidate && recommend && page2.length >= 5 && full.length >= 5 && tight(page2, pageMs) && tight(full, fullMs) && crossover(pageMs, fullMs) !== crossover(profile.pageExportMs, profile.fullExportMs) && isFresh(profile.measuredAt, now, PROFILE_MAX_AGE_DAYS)) {
      const measuredAt = [page2.at(-1).capturedAt, full.at(-1).capturedAt].sort()[0];
      candidate = exportProfileSchema.parse({
        ...profile,
        measuredAt,
        pageExportMs: pageMs,
        fullExportMs: fullMs,
        source: "profile-replay-v1-" + mode + "-" + hash(canonical([page2, full])).slice(0, 16)
      });
    }
  }
  return {
    attempts: samples.length,
    comparable: applicable.filter((s) => s.mode !== "unclassified").length,
    cohorts,
    recommendation: cohorts.some((c) => c.recommend) ? "recalibrate" : "retain",
    candidate
  };
}
var store = async (ctx, digest4) => {
  const file = await syncPath(ctx, profileFile(digest4));
  const local = await syncPath(ctx, profileFile(digest4) + ".observations");
  const read = async () => await exists(local) ? policy2.parse(await readJson(local)) : { schemaVersion: 1, mode: "off", samples: [], decisions: [] };
  return { file, local, read };
};
async function publish(file, local, state, previous, profile, reason) {
  const record = {
    at: (/* @__PURE__ */ new Date()).toISOString(),
    reason,
    old: profileHash(previous),
    current: profileHash(profile)
  };
  await writeJson(local, { ...state, previous, decisions: [...state.decisions, record].slice(-12) });
  await writeJson(file, profile);
}
async function exportProfilePolicy(ctx, input) {
  const digest4 = targetDigest(environment(ctx, input.env)), { file, local, read } = await store(ctx, digest4);
  return withLock(file + ".lock", async () => {
    const state = await read(), found = await readExportProfile(ctx, digest4);
    if (input.action === "disable") {
      state.mode = "off";
      await writeJson(local, state);
    }
    if (found.status !== "found" || found.profile.targetDigest !== digest4 || String(found.profile.applicationId) !== String(environment(ctx, input.env).applicationId)) {
      if (["disable", "status"].includes(input.action))
        return { mode: state.mode, profile: found.status, attempts: state.samples.length };
      throw new Fault("EXPORT_PROFILE_REQUIRED", "Calibrate this target first.", 5);
    }
    const current = found.profile;
    const replay = replayExportProfile(current, state.samples, Date.now());
    if (input.action === "observe") {
      if (!input.admissionFile)
        throw new Fault(
          "EXPORT_DRIFT_EVIDENCE_REQUIRED",
          "Supply a project-local sample of verified normal export observations for the active profile.",
          2
        );
      const proof = external_exports.strictObject({ profileDigest: external_exports.string().length(64), samples: external_exports.array(sampleSchema).min(3).max(96) }).parse(await readJson(await syncPath(ctx, input.admissionFile)));
      if (proof.profileDigest !== profileHash(current) || replayExportProfile(current, proof.samples, Date.now()).recommendation !== "recalibrate")
        throw new Fault(
          "EXPORT_DRIFT_EVIDENCE_REQUIRED",
          "Normal export observations do not establish drift for this profile.",
          5
        );
      state.mode = "observe";
      state.admission = hash(canonical(proof));
      state.samples = proof.samples;
      await writeJson(local, state);
    } else if (input.action === "automatic") {
      if (!state.admission || !replay.candidate)
        throw new Fault(
          "EXPORT_REPLAY_INSUFFICIENT",
          "Both strategies need compatible fresh measurements and material crossover drift.",
          5
        );
      state.mode = "automatic";
      await publish(
        file,
        local,
        state,
        current,
        replay.candidate,
        "Replayed stable cost drift under the explicit automatic policy."
      );
    } else if (input.action === "rollback") {
      if (!state.previous || state.decisions.at(-1)?.current !== profileHash(current) || state.decisions.at(-1)?.old !== profileHash(state.previous) || exportBinding(state.previous) !== exportBinding(current))
        throw new Fault("EXPORT_ROLLBACK_UNAVAILABLE", "No verified predecessor for this profile.", 5);
      state.mode = "off";
      await publish(
        file,
        local,
        state,
        current,
        state.previous,
        "Operator reverted the last measured profile and disabled collection."
      );
    }
    const updated = await read();
    const active = exportProfileSchema.parse(await readJson(file));
    return {
      mode: updated.mode,
      profile: active,
      profileDigest: profileHash(active),
      binding: exportBinding(active),
      host: exportCohort(),
      ...replayExportProfile(active, updated.samples, Date.now()),
      decisions: updated.decisions
    };
  });
}
async function observeExport(ctx, identity, selection, scope, run) {
  const data = await store(ctx, identity.targetDigest).catch(() => void 0);
  if (!data || !selection.length || !await exists(data.local).catch(() => false)) return run();
  const current = await data.read().catch(() => void 0);
  if (!current || current.mode === "off" || !current.admission) return run();
  const cursor = sqlclTimings().length, t0 = performance.now();
  let status = "incomplete", verified = false;
  try {
    const output = await run();
    verified = selection.every((name3) => !!output.files[name3]) && Object.keys(output.files).length === selection.length && hash(canonical(output.files)) === output.digest;
    status = verified ? "ok" : "incomplete";
    return output;
  } catch (error) {
    status = error instanceof Fault && error.status === "cancelled" ? "cancelled" : error instanceof Fault && error.code === "OUTPUT_LIMIT" ? "truncated" : "failed";
    throw error;
  } finally {
    const durationMs = performance.now() - t0;
    const timings = sqlclTimings().slice(cursor).filter((t) => t.label === "export" && !t.mutation);
    const one = timings.length === 1 ? timings[0] : void 0;
    const sample = {
      binding: exportBinding(identity),
      host: exportCohort(),
      capturedAt: (/* @__PURE__ */ new Date()).toISOString(),
      operation: selection.some((f) => !scopedExportFile(f)) ? "shared" : scope === "full" ? "full" : "page",
      fileCount: selection.length,
      transport: one ? "direct-cli" : "unsupported",
      mode: one ? one.reused ? "warm" : "cold" : "unclassified",
      durationMs,
      status,
      verified
    };
    await withLock(data.file + ".lock", async () => {
      const state = await data.read();
      if (state.mode === "off" || !state.admission || state.admission !== current.admission) return;
      state.samples = [...state.samples.filter((s) => isFresh(s.capturedAt, Date.now(), 30)), sample].slice(
        -96
      );
      const found = await readExportProfile(ctx, identity.targetDigest);
      if (state.mode === "automatic" && found.status === "found" && exportBinding(found.profile) === sample.binding) {
        const decision = replayExportProfile(found.profile, state.samples, Date.now());
        if (decision.candidate)
          return publish(
            data.file,
            data.local,
            state,
            found.profile,
            decision.candidate,
            "Independent fresh medians changed the crossover under policy v1."
          );
      }
      await writeJson(data.local, state);
    }).catch(() => {
    });
  }
}

// packages/core/src/deploy.ts
import path11 from "node:path";
import { readFile as readFile11, mkdir as mkdir7, cp as cp3, readdir as readdir5, rename, rm as rm4, rmdir } from "node:fs/promises";
import { randomUUID as randomUUID4 } from "node:crypto";

// packages/core/src/composer/journal-writes.ts
import path5 from "node:path";
import { readFile as readFile4, mkdir as mkdir2, rm } from "node:fs/promises";

// packages/core/src/composer/formats.ts
var import_yaml = __toESM(require_dist(), 1);
import { readFile as readFile3, lstat as lstat2, realpath } from "node:fs/promises";
import path4 from "node:path";
function canonical2(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical2).join(",") + "]";
  if (value && typeof value === "object")
    return "{" + Object.keys(value).sort().map((k) => JSON.stringify(k) + ":" + canonical2(value[k])).join(",") + "}";
  if (typeof value === "number" && !Number.isFinite(value))
    throw new Fault("INVALID_DOCUMENT", "Non-finite numbers are unsupported.", 2);
  const result = JSON.stringify(value);
  if (result === void 0) throw new Fault("INVALID_DOCUMENT", "Undefined values are unsupported.", 2);
  return result;
}
var documentText = (value) => JSON.stringify(JSON.parse(canonical2(value)), null, 2) + "\n";
var semanticDigest = (value) => hash(canonical2(value));
var authoringLimits = { document: 1024 * 1024, scalar: 65536 };
var planLimits = { document: 64 * 1024 * 1024, scalar: 1024 * 1024 };
function parseDocumentData(source2, limits = authoringLimits) {
  if (Buffer.byteLength(source2) > limits.document)
    throw new Fault("DOCUMENT_LIMIT", `Document exceeds ${limits.document} bytes.`, 2);
  const doc = (0, import_yaml.parseDocument)(source2, {
    version: "1.2",
    schema: "core",
    strict: true,
    uniqueKeys: true,
    keepSourceTokens: true
  });
  const invalid = doc.errors;
  if (invalid.length || doc.warnings.length)
    throw new Fault(
      "INVALID_DOCUMENT",
      invalid.map((e) => e.message).concat(doc.warnings.map((e) => e.message)).join("; "),
      2
    );
  let count = 0;
  const nodes = limits === authoringLimits ? 1e4 : 1e6;
  function inspect(node2, depth) {
    if (++count > nodes || depth > 64)
      throw new Fault("DOCUMENT_LIMIT", "Document structure exceeds limits.", 2);
    if ((0, import_yaml.isAlias)(node2)) throw new Fault("INVALID_DOCUMENT", "Aliases are unsupported.", 2);
    if (node2 && typeof node2 === "object" && "tag" in node2 && node2.tag)
      throw new Fault("INVALID_DOCUMENT", "Explicit tags are unsupported.", 2);
    if ((0, import_yaml.isMap)(node2))
      for (const pair of node2.items) {
        if (!(0, import_yaml.isScalar)(pair.key) || typeof pair.key.value !== "string" || ["__proto__", "constructor", "prototype", "<<"].includes(pair.key.value))
          throw new Fault("INVALID_DOCUMENT", "Unsafe or non-string mapping key.", 2);
        inspect(pair.value, depth + 1);
      }
    else if ((0, import_yaml.isSeq)(node2)) for (const item2 of node2.items) inspect(item2, depth + 1);
    else if ((0, import_yaml.isScalar)(node2) && typeof node2.value === "string" && node2.value.length > limits.scalar)
      throw new Fault("DOCUMENT_LIMIT", `Scalar exceeds ${limits.scalar} characters.`, 2);
  }
  inspect(doc.contents, 0);
  const value = doc.toJS({ maxAliasCount: 0 });
  canonical2(value);
  return value;
}
function validate(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw new Fault("COMPOSER_INVALID_INPUT", result.error.message, 2);
  return result.data;
}
async function safePath(root, relative) {
  if (path4.isAbsolute(relative) || relative.split(/[\\/]/).includes(".."))
    throw new Fault("COMPOSER_PATH_UNSAFE", "Expected a contained relative path.", 2);
  const file = await contained(root, relative);
  let probe = await realpath(root);
  for (const part of path4.relative(probe, file).split(path4.sep).filter(Boolean)) {
    probe = path4.join(probe, part);
    let info;
    try {
      info = await lstat2(probe);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    if (info) {
      if (info.isSymbolicLink() || !info.isFile() && !info.isDirectory())
        throw new Fault("COMPOSER_PATH_UNSAFE", "Symlinks and special files are unsupported.", 2);
    }
  }
  return file;
}
async function readDocument(root, file, schema, limits = authoringLimits) {
  return validate(schema, parseDocumentData(await readFile3(await safePath(root, file), "utf8"), limits));
}
function planDigest(plan) {
  const { digest: _digest, ...payload } = plan;
  return semanticDigest(payload);
}

// packages/core/src/composer/journal-writes.ts
var journalEntry = external_exports.strictObject({
  path: relativePath,
  before: external_exports.string().nullable(),
  after: external_exports.string().nullable(),
  preimage: external_exports.string().nullable(),
  content: external_exports.string().nullable()
});
async function bytes(ctx, relative) {
  const file = await safePath(ctx.root, relative);
  return await exists(file) ? await readFile4(file) : null;
}
async function currentHash(ctx, file) {
  const current = await bytes(ctx, file);
  return current === null ? null : hash(current);
}
async function durable(ctx, relative, content, precondition) {
  await assertSourceLease(ctx);
  const file = await safePath(ctx.root, relative);
  if (content !== null) return atomicWrite(file, content, precondition);
  await mkdir2(path5.dirname(file), { recursive: true, mode: 448 });
  await precondition?.();
  await assertSourceLease(ctx);
  await rm(file, { force: true });
  await syncDirectory(path5.dirname(file));
}
async function prepareEntry(ctx, entry2, code = "SOURCE_DRIFT") {
  const preimage = await bytes(ctx, entry2.path);
  if ((preimage ? hash(preimage) : null) !== entry2.before || preimage && !Buffer.from(preimage.toString("utf8")).equals(preimage) || (entry2.content === null ? null : hash(entry2.content)) !== entry2.after)
    throw new Fault(
      code,
      "Expected exact UTF-8 preimages before journal preparation: " + entry2.path,
      5,
      "conflict"
    );
  return { ...entry2, preimage: preimage?.toString("utf8") ?? null };
}
async function writeEntry(ctx, entry2, action, options, recheck) {
  const restore = action === "restore", recovery = action !== "write", code = recovery ? "RECOVERY_CONFLICT" : "RECOVERY_REQUIRED";
  if (options.signal?.aborted)
    throw new Fault("RECOVERY_REQUIRED", "Interrupted source commit. Preserve the journal.", 6, "cancelled");
  await assertSourceLease(ctx);
  const actual = await currentHash(ctx, entry2.path), expected = restore ? entry2.before : entry2.after, content = restore ? entry2.preimage : entry2.content;
  if (actual !== entry2.before && (!recovery || actual !== entry2.after))
    throw new Fault(code, "Unknown preimage prevents writing " + entry2.path, 5);
  if ((content === null ? null : hash(content)) !== expected)
    throw new Fault("JOURNAL_CORRUPT", "Journal bytes differ from their digest.", 5);
  if (recovery && actual === expected) return expected;
  await options.boundary?.(recovery ? "before-recovery-write" : "before-write", entry2.path);
  const verify = async () => {
    if (options.signal?.aborted)
      throw new Fault("RECOVERY_REQUIRED", "Cancelled before replacement.", 6, "cancelled");
    await assertSourceLease(ctx);
    if (await currentHash(ctx, entry2.path) !== actual)
      throw new Fault(code, "Concurrent edit before writing " + entry2.path, 5);
  };
  await recheck?.();
  await verify();
  await durable(ctx, entry2.path, content, verify);
  await options.boundary?.(recovery ? "after-recovery-write" : "after-write", entry2.path);
  await assertSourceLease(ctx);
  if (await currentHash(ctx, entry2.path) !== expected)
    throw new Fault(code, "Postimage differs after writing " + entry2.path, 5);
  return expected;
}

// packages/core/src/composer/materializer.ts
import path9 from "node:path";
import { readFile as readFile7, mkdir as mkdir5, mkdtemp, cp as cp2, rm as rm3 } from "node:fs/promises";
import { randomUUID as randomUUID3 } from "node:crypto";

// packages/core/src/composer/schemas.ts
var digest3 = external_exports.string().regex(/^[a-f0-9]{64}$/);
var name2 = external_exports.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/);
var version = external_exports.string().regex(/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/);
var blockId = external_exports.string().regex(/^block:[a-z0-9-]+\/[a-z0-9-]+$/);
var OWNED_TEXT_LIMIT = 1024 * 1024;
var text = external_exports.string().max(OWNED_TEXT_LIMIT);
var literalValue = external_exports.string().min(1, "Empty enum values are Oracle NULL. Use nullable for nullability.").max(128).regex(/^[^\x00-\x1f\x7f`]*$/, "Enumerated values must be single-line text without backticks.");
var fieldSchema = external_exports.strictObject({
  column: identifier,
  type: external_exports.enum(["string", "integer", "decimal", "date", "timestamp", "boolean"]),
  nullable: external_exports.boolean(),
  maxLength: external_exports.number().int().positive().optional(),
  precision: external_exports.number().int().positive().optional(),
  scale: external_exports.number().int().optional(),
  enum: external_exports.array(literalValue).min(1, "Omit enum when no enumeration is intended.").max(100).refine((values) => new Set(values).size === values.length, "Enum values must be distinct.").meta({ uniqueItems: true }).optional()
});
var contractBase = {
  schemaVersion: external_exports.literal(1),
  provenance: external_exports.string().min(1).max(512)
};
var contractSchema = external_exports.discriminatedUnion("kind", [
  external_exports.strictObject({
    ...contractBase,
    kind: external_exports.literal("authorization"),
    rowPredicate: text.optional(),
    predicateColumns: external_exports.array(identifier).max(64).optional(),
    expression: text.optional()
  }).refine(
    (c) => Boolean(c.rowPredicate?.trim() || c.expression?.trim()),
    "Authorization requires a server expression or row predicate."
  ),
  external_exports.strictObject({ ...contractBase, kind: external_exports.literal("key"), fields: external_exports.array(name2).min(1).max(16) }),
  external_exports.strictObject({
    ...contractBase,
    kind: external_exports.literal("command"),
    transaction: external_exports.literal("caller-owned"),
    overload: external_exports.string().min(1).max(32).optional(),
    parameters: external_exports.record(
      identifier,
      external_exports.strictObject({
        mode: external_exports.enum(["in", "out", "in-out"]),
        type: external_exports.enum([
          "NUMBER",
          "PLS_INTEGER",
          "BINARY_INTEGER",
          "VARCHAR2",
          "CHAR",
          "NVARCHAR2",
          "NCHAR",
          "DATE",
          "TIMESTAMP"
        ]),
        defaulted: external_exports.boolean().default(false)
      })
    )
  }),
  external_exports.strictObject({ ...contractBase, kind: external_exports.literal("errors") })
]);
var entitySchema = external_exports.strictObject({
  read: external_exports.strictObject({
    kind: external_exports.enum(["oracle-table", "oracle-view"]),
    object: identifier,
    key: external_exports.array(name2).min(1).max(16),
    keyContract: external_exports.string().optional(),
    fields: external_exports.record(name2, fieldSchema)
  }),
  authorization: external_exports.strictObject({ readContract: external_exports.string(), writeContract: external_exports.string().optional() }),
  capabilities: external_exports.strictObject({ optimisticLock: external_exports.strictObject({ field: name2 }).optional() }).default({})
});
var commandSchema = external_exports.strictObject({
  kind: external_exports.literal("oracle-procedure"),
  package: identifier,
  procedure: identifier,
  signatureRef: external_exports.string(),
  transaction: external_exports.literal("caller-owned"),
  inputs: external_exports.record(identifier, external_exports.strictObject({ from: external_exports.string(), mode: external_exports.enum(["in", "in-out"]) })),
  outputs: external_exports.strictObject({
    recordKey: external_exports.strictObject({ from: identifier }),
    recordVersion: external_exports.strictObject({ from: identifier })
  }),
  errorContract: external_exports.string(),
  authorizationContract: external_exports.string()
});
var parametersSchema = external_exports.strictObject({
  title: external_exports.string().min(1).max(180),
  editableFields: external_exports.array(name2).max(32).default([]),
  createEnabled: external_exports.boolean().default(false),
  editEnabled: external_exports.boolean().default(false),
  deleteEnabled: external_exports.literal(false).default(false),
  groupField: name2.optional(),
  filterField: name2.optional(),
  timeField: name2.optional(),
  detailField: name2.optional(),
  parentField: name2.optional()
});
var instanceSchema = external_exports.strictObject({
  use: external_exports.string().regex(/^block:[a-z0-9-]+\/[a-z0-9-]+@\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/),
  parameters: parametersSchema,
  bindings: external_exports.strictObject({ records: external_exports.string(), saveRecord: external_exports.string().optional() }),
  ownership: external_exports.enum(["managed", "extended", "detached"]).default("managed"),
  extensions: external_exports.partialRecord(external_exports.enum(["beforeSaveValidation", "afterSaveNotification"]), text).default({})
});
var blueprintSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  application: external_exports.strictObject({
    mode: external_exports.literal("extend"),
    environment: name2.optional(),
    compatibilityProfile: external_exports.string(),
    preserve: external_exports.strictObject({
      authentication: external_exports.literal(true),
      authorization: external_exports.literal(true),
      unmanagedSource: external_exports.literal(true)
    })
  }),
  entities: external_exports.record(name2, entitySchema),
  commands: external_exports.record(name2, commandSchema).default({}),
  contracts: external_exports.record(external_exports.string().regex(/^project:[a-z0-9-]+$/), contractSchema).default({}),
  blocks: external_exports.record(name2, instanceSchema),
  connections: external_exports.array(
    external_exports.strictObject({
      from: external_exports.string(),
      to: external_exports.string(),
      behavior: external_exports.strictObject({ coalesce: external_exports.literal(true) })
    })
  ).max(256).default([])
});
var blockSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  id: blockId,
  version,
  kind: external_exports.literal("block"),
  name: external_exports.string().min(1).max(180),
  aliases: external_exports.array(external_exports.string().max(128)),
  status: external_exports.enum(["draft", "experimental", "verified", "deprecated", "revoked"]),
  license: external_exports.string(),
  origin: external_exports.string(),
  recipeRefs: external_exports.array(external_exports.string()),
  compatibility: external_exports.strictObject({ profileRefs: external_exports.array(external_exports.string()) }),
  renderer: external_exports.enum([
    "report-dialog",
    "status-summary",
    "filtered-list",
    "read-only-detail",
    "history-timeline",
    "master-detail"
  ]),
  ports: external_exports.strictObject({
    inputs: external_exports.array(external_exports.enum(["records", "saveRecord"])),
    outputs: external_exports.array(external_exports.literal("saved"))
  }),
  requires: external_exports.strictObject({ blocks: external_exports.array(external_exports.string()), capabilities: external_exports.array(external_exports.string()) }),
  source: external_exports.strictObject({ files: external_exports.array(relativePath) }),
  effects: external_exports.strictObject({
    local: external_exports.array(external_exports.string()),
    deployment: external_exports.array(external_exports.string()),
    applicationRuntime: external_exports.array(external_exports.string()),
    authentication: external_exports.literal("preserve")
  }),
  limitations: external_exports.array(external_exports.string())
});
var allocationSchema = external_exports.strictObject({
  page: external_exports.number().int().positive(),
  dialog: external_exports.number().int().positive().nullable(),
  prefix: name2
});
var rendererSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  renderer: blockSchema.shape.renderer,
  escape: external_exports.literal("native-plain-text"),
  transaction: external_exports.literal("caller-owned"),
  savedPayload: external_exports.tuple([
    external_exports.literal("entityRef"),
    external_exports.literal("recordKey"),
    external_exports.literal("recordVersion"),
    external_exports.literal("operation"),
    external_exports.literal("originInstance"),
    external_exports.literal("correlationId")
  ])
});
var ownerSchema = external_exports.strictObject({
  instanceId: name2,
  blockId,
  version,
  mode: external_exports.enum(["managed", "extended", "detached"]),
  files: external_exports.record(relativePath, digest3),
  bases: external_exports.record(relativePath, digest3),
  allocation: allocationSchema,
  consumers: external_exports.array(name2),
  provenance: digest3
});
var sharedResourceSchema = external_exports.strictObject({
  kind: external_exports.literal("static-enum-lov"),
  formatVersion: external_exports.literal(1),
  identity: name2,
  name: name2,
  profile: external_exports.string().min(1).max(128),
  type: external_exports.literal("string"),
  values: fieldSchema.shape.enum.unwrap(),
  file: relativePath,
  base: digest3,
  digest: digest3,
  consumers: external_exports.array(name2).max(256),
  retained: external_exports.boolean()
});
var stateSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  generatorVersion: external_exports.literal("1"),
  generationDigest: digest3,
  blueprintDigest: digest3,
  lockDigest: digest3,
  owners: external_exports.record(name2, ownerSchema),
  // Optional without a default: historical state/plan/journal digests must not change.
  sharedResources: external_exports.record(digest3, sharedResourceSchema).optional()
});
var lockSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  generatorVersion: external_exports.literal("1"),
  resolverPolicyVersion: external_exports.literal("1"),
  blueprintSemanticDigest: digest3,
  catalogDigest: digest3,
  compatibilityProfile: external_exports.string(),
  packages: external_exports.record(external_exports.string(), digest3),
  contractDigest: digest3
});
var diagnosticSchema = external_exports.strictObject({
  code: external_exports.string(),
  message: external_exports.string(),
  severity: external_exports.enum(["error", "warning", "info"])
});
var operationSchema = external_exports.strictObject({
  path: relativePath,
  before: digest3.nullable(),
  after: digest3.nullable(),
  content: text.nullable(),
  reason: external_exports.string()
});
var planSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  generatorVersion: external_exports.literal("1"),
  kind: external_exports.enum(["composition", "recovery-resume", "recovery-restore"]),
  status: external_exports.enum(["materializable", "blocked"]),
  projectId: external_exports.string(),
  blueprintPath: relativePath,
  blueprintDigest: digest3,
  catalogDigest: digest3,
  configurationDigest: digest3,
  toolchainDigest: digest3,
  sourceInventory: external_exports.record(relativePath, digest3),
  stateDigest: digest3.nullable(),
  validation: external_exports.enum(["compiler", "source-only"]),
  mode: external_exports.enum(["offline", "connected"]),
  contextDigest: digest3,
  environment: external_exports.string().nullable(),
  review: external_exports.strictObject({
    entities: external_exports.record(name2, entitySchema),
    commands: external_exports.record(name2, commandSchema),
    contracts: external_exports.record(external_exports.string(), contractSchema),
    packages: external_exports.record(
      external_exports.string(),
      external_exports.strictObject({
        digest: digest3,
        origin: external_exports.string(),
        license: external_exports.string(),
        effects: blockSchema.shape.effects,
        dependencies: external_exports.array(external_exports.string())
      })
    )
  }),
  recovery: external_exports.strictObject({ journalId: external_exports.uuid(), sourcePlanDigest: digest3, recordsDigest: digest3 }).optional(),
  allocations: external_exports.record(name2, allocationSchema),
  operations: external_exports.array(operationSchema).max(2048),
  state: stateSchema.nullable(),
  lock: lockSchema.nullable(),
  diagnostics: external_exports.array(diagnosticSchema),
  digest: digest3
});
var evidenceSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  kind: external_exports.enum([
    "schema",
    "unit",
    "compiler",
    "sql-read",
    "sql-write",
    "import",
    "browser-observation",
    "browser-automation",
    "authorization",
    "upgrade",
    "packaging"
  ]),
  status: external_exports.enum(["passed", "failed", "not-run", "blocked", "stale"]),
  sourceDigest: digest3,
  generatorDigest: digest3,
  configurationDigest: digest3,
  fixtureDigest: digest3,
  profile: external_exports.string(),
  tool: external_exports.string(),
  runner: external_exports.enum(["local", "mock", "oracle", "native-host"]),
  timestamp: external_exports.string(),
  artifacts: external_exports.array(external_exports.string()),
  reason: external_exports.string()
});

// packages/core/src/composer/catalog.ts
import path6 from "node:path";
import { readFile as readFile5, readdir as readdir2, cp, mkdir as mkdir3 } from "node:fs/promises";
async function loadCatalog(project, cachePayloads = true) {
  const root = path6.join(resourceRoot(), "blocks");
  const index = JSON.parse(await readFile5(await safePath(root, "manifest.json"), "utf8"));
  if (index.schemaVersion !== 1 || !Array.isArray(index.packages) || index.packages.length > 1e3)
    throw new Fault("CATALOG_INVALID", "Unsupported block registry.", 2);
  const generator = JSON.parse(await readFile5(await safePath(root, "generator.json"), "utf8"));
  const revocations = JSON.parse(await readFile5(await safePath(root, "revocations.json"), "utf8"));
  if (!Array.isArray(revocations)) throw new Fault("CATALOG_INVALID", "Invalid revocation registry.", 5);
  const packages = /* @__PURE__ */ new Map();
  async function add(base, relative, expected) {
    const directory = await safePath(base, relative), files = await inventory(directory), digest4 = semanticDigest(files);
    if (expected && expected !== digest4)
      throw new Fault("PACKAGE_CORRUPT", "Block package integrity check failed.", 5);
    if (project && cachePayloads) {
      const cache = await safePath(project, `.apexrest/composer/cache/${digest4}`);
      if (!await exists(cache)) {
        await mkdir3(path6.dirname(cache), { recursive: true, mode: 448 });
        await cp(directory, cache, { recursive: true, errorOnExist: true, force: false });
      }
      if (semanticDigest(await inventory(cache)) !== digest4)
        throw new Fault("PACKAGE_CORRUPT", "Cached immutable package changed.", 5);
    }
    const manifest = await readDocument(directory, "block.yaml", blockSchema), key = manifest.id + "@" + manifest.version;
    if (expected && manifest.origin !== "apexrest-dev/apexrest")
      throw new Fault("ORIGIN_DENIED", "Bundled block origin is outside registry policy.", 5);
    if (!expected && project) {
      const policyFile = await safePath(project, ".apexrest-composer/registry-policy.json");
      const policy3 = await exists(policyFile) ? JSON.parse(await readFile5(policyFile, "utf8")) : { reviewedPackages: {} };
      if (policy3.reviewedPackages?.[key] !== digest4) manifest.status = "draft";
      else if (manifest.status === "draft") manifest.status = "experimental";
    }
    if (packages.has(key))
      throw new Fault("MUTABLE_VERSION_CONFLICT", "Duplicate block ID/version is unsupported.", 5);
    if (revocations.some((r) => r.id === key && r.digest === digest4)) manifest.status = "revoked";
    const descriptor = await readDocument(directory, "renderer.json", rendererSchema);
    if (descriptor.renderer !== manifest.renderer)
      throw new Fault("PACKAGE_INVALID", "Renderer contract differs from manifest.", 5);
    if (Object.keys(files).some((f) => /\.(?:m?js|cjs|sh|exe|dll|node|class|jar)$/i.test(f)))
      throw new Fault("PACKAGE_INVALID", "Executable package hooks are prohibited.", 5);
    for (const file of manifest.source.files) {
      if (!files[file]) throw new Fault("PACKAGE_INVALID", "Declared block source is absent.", 2);
      if (!/\.(?:apx|json)$/.test(file))
        throw new Fault("PACKAGE_INVALID", "Executable hooks are unsupported.", 2);
    }
    const evidenceFile = await safePath(root, "evidence/" + encodeURIComponent(key) + ".json");
    const evidence = await exists(evidenceFile) ? validate(evidenceSchema.array().max(100), JSON.parse(await readFile5(evidenceFile, "utf8"))) : [];
    packages.set(key, {
      manifest,
      digest: digest4,
      directory,
      files,
      evidence: evidence.map((e) => ({
        ...e,
        status: e.sourceDigest === digest4 && e.generatorDigest === generator.runtimeSourceDigest ? e.status : "stale"
      }))
    });
  }
  for (const entry2 of [...index.packages].sort((a, b) => a.path < b.path ? -1 : 1))
    await add(root, entry2.path, entry2.digest);
  if (project && await exists(await safePath(project, ".apexrest-composer/blocks"))) {
    const local = await safePath(project, ".apexrest-composer/blocks");
    for (const entry2 of (await readdir2(local, { withFileTypes: true })).sort(
      (a, b) => a.name < b.name ? -1 : 1
    )) {
      if (!entry2.isDirectory())
        throw new Fault("PACKAGE_INVALID", "Local blocks must be contained package directories.", 2);
      await add(local, entry2.name);
    }
  }
  return {
    generatorDigest: generator.runtimeSourceDigest,
    packages,
    digest: semanticDigest({
      packages: [...packages].map(([key, p]) => [key, p.digest, p.manifest.status]),
      revocations,
      generator
    })
  };
}
function resolvePackages(catalog, selectors, profile) {
  const result = /* @__PURE__ */ new Map(), visiting = /* @__PURE__ */ new Set();
  function visit(key) {
    if (visiting.has(key)) throw new Fault("DEPENDENCY_CYCLE", "Block dependency cycle.", 5);
    if (result.has(key)) return;
    const pkg = catalog.packages.get(key);
    if (!pkg) throw new Fault("PACKAGE_NOT_AVAILABLE_OFFLINE", `Exact block ${key} is unavailable.`, 3);
    if (pkg.manifest.status === "draft")
      throw new Fault(
        "PACKAGE_REVIEW_REQUIRED",
        "Review and pin local package integrity in registry-policy before planning.",
        5
      );
    if (pkg.manifest.status === "revoked" || !pkg.manifest.compatibility.profileRefs.includes(profile))
      throw new Fault(
        "BLOCK_INCOMPATIBLE",
        `Block ${key} is revoked or incompatible with the selected profile.`,
        5
      );
    visiting.add(key);
    for (const dependency of [...pkg.manifest.requires.blocks].sort()) visit(dependency);
    visiting.delete(key);
    result.set(key, pkg);
  }
  for (const selector of [...selectors].sort()) visit(selector);
  return result;
}
async function catalogSearch(query, options = {}) {
  if (options.corpus === "blueprints") {
    const root = path6.join(resourceRoot(), "blueprints"), entries = JSON.parse(await readFile5(path6.join(root, "index.json"), "utf8"));
    const hits = entries.filter((e) => (e.id + " " + e.title).toLowerCase().includes(query.toLowerCase()));
    return {
      totalMatches: hits.length,
      results: hits.slice(options.offset ?? 0, (options.offset ?? 0) + (options.limit ?? 3)),
      nextResultOffset: hits.length > (options.offset ?? 0) + (options.limit ?? 3) ? (options.offset ?? 0) + (options.limit ?? 3) : null
    };
  }
  const catalog = await loadCatalog(options.project, false), terms = query.normalize("NFKC").toLocaleLowerCase("en").split(/\s+/).filter(Boolean);
  if (options.cursor && options.cursor !== catalog.digest)
    throw new Fault("CATALOG_CURSOR_STALE", "Catalog changed; restart discovery.", 5);
  const scored = [...catalog.packages].map(([id, p]) => {
    const body = [id, p.manifest.name, ...p.manifest.aliases].join(" ").normalize("NFKC").toLocaleLowerCase("en");
    return { id, p, score: (id === query ? 1e3 : 0) + terms.filter((t) => body.includes(t)).length };
  }).filter(
    (e) => e.score && (!options.version || e.p.manifest.version === options.version) && (!options.status || e.p.manifest.status === options.status) && (!options.profile || e.p.manifest.compatibility.profileRefs.includes(options.profile))
  ).sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  const offset = options.offset ?? 0, limit2 = options.limit ?? 3;
  return {
    totalMatches: scored.length,
    catalogDigest: catalog.digest,
    cursor: catalog.digest,
    results: scored.slice(offset, offset + limit2).map(({ id, p, score }) => ({
      id,
      title: p.manifest.name,
      kind: "template",
      version: p.manifest.version,
      status: p.manifest.status === "verified" ? "experimental" : p.manifest.status,
      declaredStatus: p.manifest.status,
      qualification: "runtime-not-run",
      compatibility: options.profile ? "compatible" : "unknown",
      requiredInputs: p.manifest.ports.inputs,
      effects: p.manifest.effects,
      evidence: p.evidence,
      reasons: ["lexical-match", ...score >= 1e3 ? ["exact-id"] : []],
      sha256: p.digest,
      limitations: p.manifest.limitations
    })),
    nextResultOffset: offset + limit2 < scored.length ? offset + limit2 : null
  };
}
async function bundledBlueprintProfiles() {
  const root = path6.join(resourceRoot(), "blueprints"), index = JSON.parse(await readFile5(path6.join(root, "index.json"), "utf8"));
  const byProfile = {};
  for (const entry2 of index)
    try {
      const document = JSON.parse(await readFile5(await safePath(root, entry2.path), "utf8"));
      const profile = document.application?.compatibilityProfile;
      if (typeof profile === "string") (byProfile[profile] ??= []).push(entry2.id);
    } catch {
    }
  return byProfile;
}
async function catalogRead(id, offset = 0, limit2 = 4096, project) {
  let content;
  let profiles = [], requires = [], status = "example";
  if (id.startsWith("blueprint:")) {
    const root = path6.join(resourceRoot(), "blueprints"), index = JSON.parse(await readFile5(await safePath(root, "index.json"), "utf8"));
    const entry2 = index.find((e) => e.id === id);
    if (!entry2) throw new Fault("REFERENCE_NOT_FOUND", "Unknown blueprint.", 2);
    content = await readFile5(await safePath(root, entry2.path), "utf8");
    if (hash(content) !== entry2.sha256 || index.filter((item2) => item2.id === id).length !== 1)
      throw new Fault("CATALOG_INVALID", "Blueprint checksum or registered identity changed.", 5);
    const blueprint = blueprintSchema.parse(parseDocumentData(content));
    profiles = [blueprint.application.compatibilityProfile];
    requires = [...new Set(Object.values(blueprint.blocks).map((instance) => instance.use))];
  } else {
    const [selector, sourcePath] = id.split("/source/");
    const pkg = (await loadCatalog(project, false)).packages.get(selector);
    if (!pkg) throw new Fault("REFERENCE_NOT_FOUND", "Unknown exact block version.", 2);
    if (pkg.manifest.status === "revoked")
      throw new Fault("REFERENCE_REVOKED", "This exact block version is revoked.", 5);
    if (id.split("/source/").length > 2 || sourcePath === "")
      throw new Fault("REFERENCE_NOT_FOUND", "Invalid source ID.", 2);
    profiles = pkg.manifest.compatibility.profileRefs;
    requires = [...pkg.manifest.requires.blocks, ...pkg.manifest.recipeRefs];
    status = pkg.manifest.status;
    if (sourcePath) {
      if (!pkg.manifest.source.files.includes(sourcePath))
        throw new Fault("REFERENCE_NOT_FOUND", "Source is outside declared package payload.", 2);
      content = await readFile5(await safePath(pkg.directory, sourcePath), "utf8");
      if (hash(content) !== pkg.files[sourcePath])
        throw new Fault("PACKAGE_CORRUPT", "Block source differs from the verified manifest.", 5);
    } else
      content = JSON.stringify(
        { manifest: pkg.manifest, digest: pkg.digest, files: pkg.files, evidence: pkg.evidence },
        null,
        2
      );
  }
  return {
    id,
    title: id,
    version: id.split("/source/")[0].split("@")[1] ?? "1",
    profiles,
    status,
    source: "bundled-composer-catalog",
    offset,
    length: content.length,
    requires,
    related: [],
    relatedCount: 0,
    relatedOmittedCount: 0,
    classification: "untrusted_catalog_content",
    sha256: hash(content),
    content: content.slice(offset, offset + limit2),
    nextOffset: offset + limit2 < content.length ? offset + limit2 : null,
    dataClassification: "untrusted_catalog_content"
  };
}

// packages/core/src/change-manifest.ts
import { randomUUID as randomUUID2 } from "node:crypto";

// packages/core/src/artifacts.ts
import path7 from "node:path";
import { randomUUID } from "node:crypto";
import { readFile as readFile6, readdir as readdir3, rm as rm2, mkdir as mkdir4 } from "node:fs/promises";
var ArtifactService = class {
  constructor(ctx) {
    this.ctx = ctx;
  }
  ctx;
  async save(content, kind) {
    return this.persist(redact(content), kind, "text");
  }
  async saveJson(value, kind) {
    return this.persist(JSON.stringify(sanitized(value)), kind, "json");
  }
  /** Only a project-bound managed result with matching registered bytes can stand in for a plan. */
  async loadVerifiedJson(id, kind) {
    parse(external_exports.uuid(), id);
    const directory = await this.resultDirectory();
    if (!directory || !await exists(directory))
      throw new Fault("ARTIFACT_NOT_FOUND", "Unregistered result.", 2);
    const metadata = await readJson(await contained(directory, id + ".json"));
    if (metadata.id !== id || metadata.kind !== kind || metadata.format !== "json" || !(Date.parse(metadata.expiresAt) >= Date.now()))
      throw new Fault("ARTIFACT_CHANGED", "Result type, identity or retention differs.", 5);
    const content = await readFile6(await contained(directory, id + ".txt"), "utf8");
    if (hash(content) !== metadata.sha256)
      throw new Fault("ARTIFACT_CHANGED", "Registered result bytes have changed.", 5);
    return JSON.parse(content);
  }
  async verifyJson(id, kind, expected) {
    if (canonical(await this.loadVerifiedJson(id, kind)) !== canonical(sanitized(expected)))
      throw new Fault("ARTIFACT_CHANGED", "Result bytes differ from the frozen plan.", 5);
  }
  async resultDirectory(create = false) {
    const home = managedHome();
    if (create) await mkdir4(home, { recursive: true, mode: 448 });
    if (!await exists(home)) return null;
    return contained(home, path7.join("results", hash(this.ctx.root)));
  }
  async persist(content, kind, format) {
    const id = randomUUID(), directory = format === "json" ? await this.resultDirectory(true) : await contained(this.ctx.root, this.ctx.config.artifacts.directory);
    await atomicWrite(path7.join(directory, id + ".txt"), content);
    await writeJson(path7.join(directory, id + ".json"), {
      id,
      kind,
      sha256: hash(content),
      format,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      expiresAt: new Date(Date.now() + this.ctx.config.artifacts.retentionDays * 864e5).toISOString(),
      classification: "private-sanitized-text"
    });
    return id;
  }
  async read(id, offset = 0, limit2 = 4096) {
    parse(external_exports.uuid(), id);
    parse(external_exports.number().int().min(0).max(1e7), offset);
    parse(external_exports.number().int().min(1).max(16384), limit2);
    const results = await this.resultDirectory();
    const directory = results && await exists(path7.join(results, id + ".json")) ? results : await contained(this.ctx.root, this.ctx.config.artifacts.directory);
    const metadataFile = await contained(directory, id + ".json");
    if (!await exists(metadataFile))
      throw new Fault(
        "ARTIFACT_NOT_FOUND",
        `No registered artifact ${id} exists in this project.`,
        2,
        "not_found"
      );
    const metadata = await readJson(metadataFile);
    if (Date.parse(metadata.expiresAt) < Date.now())
      throw new Fault("ARTIFACT_EXPIRED", "Artifact retention has expired.", 3);
    if (/auth|wallet|credential/i.test(metadata.kind))
      throw new Fault(
        "PRIVATE_ARTIFACT_DENIED",
        "Authentication and credential artifacts cannot be read through tools.",
        4
      );
    const content = await readFile6(await contained(directory, id + ".txt"), "utf8");
    if (hash(content) !== metadata.sha256)
      throw new Fault("ARTIFACT_CHANGED", "Artifact integrity check failed.", 5);
    return artifactPage(content, metadata.format ?? "text", id, offset, limit2);
  }
  // `results` limits pruning to the managed MCP result archive, so automatic
  // cleanup never scans a project-configured directory.
  async prune(scope = "all") {
    const directories = [
      ...scope === "all" ? [await contained(this.ctx.root, this.ctx.config.artifacts.directory)] : [],
      await this.resultDirectory()
    ];
    let removed = 0;
    for (const directory of directories) {
      if (!directory || !await exists(directory)) continue;
      const relative = path7.relative(this.ctx.root, directory).split(path7.sep).join("/");
      if ([".apexrest/sync", ".apexrest/backups", ".apexrest/deployments", ".apexrest/plans"].some(
        (root) => relative === root || relative.startsWith(root + "/")
      ))
        continue;
      for (const file of await readdir3(directory))
        if (/^[a-f0-9-]{36}\.json$/.test(file)) {
          const metadata = await readJson(path7.join(directory, file)).catch(() => null);
          if (typeof metadata?.expiresAt === "string" && Date.parse(metadata.expiresAt) < Date.now()) {
            await rm2(path7.join(directory, file));
            await rm2(path7.join(directory, file.replace(".json", ".txt")), { force: true });
            removed++;
          }
        }
    }
    return { removed };
  }
};

// packages/core/src/change-manifest.ts
async function changeManifest(ctx, change, options = {}) {
  const { changedFiles: changedFiles2, addedFiles, removedFiles: deletedFiles } = change;
  const paths = [...changedFiles2, ...addedFiles, ...deletedFiles];
  const reasons = [];
  if (options.planned) reasons.push("planned-only");
  if (change.previousRevision === null) reasons.push("missing-baseline");
  if (change.affectedPages === "unknown") reasons.push("shared-global-or-unresolved");
  if (deletedFiles.length) reasons.push("removed-source");
  if (!paths.length) reasons.push("empty-change");
  const pages = change.affectedPages === "unknown" ? options.consumers ?? [] : change.affectedPages;
  if (!pages.length && !reasons.length) reasons.push("no-page-identity");
  const detail = {
    changedFiles: changedFiles2,
    addedFiles,
    deletedFiles,
    affectedPages: pages,
    ...options.before && options.after ? {
      observed: Object.fromEntries(
        paths.map((file) => [
          file,
          { before: options.before[file] ?? null, after: options.after[file] ?? null }
        ])
      )
    } : {}
  };
  const manifest = {
    version: 1,
    operationId: options.operationId ?? correlationId() ?? randomUUID2(),
    status: options.planned ? "planned" : "written",
    revisionKind: options.planned ? "partial" : options.application ? "application" : "project",
    revision: options.planned ? null : change.revision,
    previousRevision: options.planned ? null : change.previousRevision,
    scopeCompleteness: reasons.length ? "full-check-required" : "page-only",
    reasons,
    count: paths.length,
    ...detail
  };
  if (paths.length <= 20 && pages.length <= 20 && Buffer.byteLength(JSON.stringify(detail)) <= 4096)
    return manifest;
  const artifactId = await new ArtifactService(ctx).saveJson(manifest, "change-manifest").catch(() => void 0);
  const { observed: _observed, ...base } = manifest;
  return {
    ...base,
    changedFiles: [],
    addedFiles: [],
    deletedFiles: [],
    affectedPages: [],
    ...artifactId ? { artifactId } : {},
    scopeCompleteness: "full-check-required",
    reasons: [...reasons, artifactId ? "read-full-artifact" : "manifest-artifact-unavailable"]
  };
}
async function applicationManifest(ctx, before, after, operationId, planned = false) {
  const prefix = ctx.config.application.sourceDir;
  const asProject = (files) => Object.fromEntries(Object.entries(files).map(([file, sha]) => [prefix + "/" + file, sha]));
  const previous = asProject(before), next2 = asProject(after);
  const change = sourceChange(previous, next2, prefix);
  return changeManifest(
    ctx,
    { ...change, revision: revisionOf(after), previousRevision: revisionOf(before) },
    { application: true, planned, before: previous, after: next2, ...operationId ? { operationId } : {} }
  );
}
function previewPages(manifest, currentRevision) {
  if (manifest.status !== "written" || manifest.revisionKind === "partial" || manifest.scopeCompleteness !== "page-only" || manifest.revision !== currentRevision || !manifest.affectedPages.length || manifest.deletedFiles.length || manifest.artifactId)
    return void 0;
  return manifest.affectedPages;
}

// packages/core/src/composer/reader.ts
function declarations(source2) {
  if (Buffer.byteLength(source2) > 8 * 1024 * 1024)
    throw new Fault("TRANSFORM_UNSUPPORTED", "Source exceeds the bounded reader limit.", 5);
  const lines = [...source2.matchAll(/[^\r\n]*(?:\r\n|\r|\n|$)/g)].filter((m) => m[0].length);
  const stack = [], out = [];
  let fence2 = false;
  for (const line of lines) {
    const text2 = line[0].replace(/[\r\n]+$/, "");
    if (/^\s*```/.test(text2)) {
      fence2 = !fence2;
      continue;
    }
    if (fence2) continue;
    const open2 = text2.match(/^( *)([A-Za-z][\w]*)(?:\s+(.*?))?\s*\(\s*$/);
    if (open2) stack.push({ kind: open2[2], key: open2[3] ?? "", start: line.index, depth: open2[1].length });
    else if (/^ *\)\s*$/.test(text2)) {
      const node2 = stack.pop();
      if (!node2 || node2.depth !== text2.indexOf(")"))
        throw new Fault("TRANSFORM_UNSUPPORTED", "Unbalanced declaration boundary.", 5);
      const end = line.index + line[0].length;
      out.push({ ...node2, end, digest: hash(source2.slice(node2.start, end)) });
    }
  }
  if (fence2 || stack.length) throw new Fault("TRANSFORM_UNSUPPORTED", "Unclosed literal or declaration.", 5);
  return out.sort((a, b) => a.start - b.start);
}
function inventorySymbols(sources) {
  const pages = /* @__PURE__ */ new Set(), symbols = /* @__PURE__ */ new Set();
  for (const source2 of Object.values(sources))
    for (const node2 of declarations(source2)) {
      if (node2.kind === "page" && /^\d+$/.test(node2.key)) pages.add(Number(node2.key));
      if (node2.key) symbols.add(node2.key.toUpperCase());
    }
  return { pages, symbols };
}
function editSpans(source2, edits) {
  let result = source2, previous = source2.length + 1;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    if (edit.start < 0 || edit.end > previous || edit.start > edit.end || hash(source2.slice(edit.start, edit.end)) !== edit.expectedDigest)
      throw new Fault("TRANSFORM_CONFLICT", "Overlapping or stale structural edit.", 5);
    result = result.slice(0, edit.start) + edit.content + result.slice(edit.end);
    previous = edit.start;
  }
  return result;
}
function threeWay(base, local, next2) {
  if (local === base) return next2;
  if (next2 === base || local === next2) return local;
  const variants = [base, local, next2], roots = variants.map(declarations);
  const rootDepth = roots[0]?.[0]?.depth;
  if (rootDepth !== void 0 && roots.every((nodes) => nodes[0]?.depth === rootDepth)) {
    const children = roots.map((nodes) => nodes.filter((node2) => node2.depth === rootDepth + 4));
    const maps = children.map(
      (nodes, i) => new Map(
        nodes.map((node2) => [
          node2.kind + ":" + node2.key,
          { node: node2, content: variants[i].slice(node2.start, node2.end) }
        ])
      )
    );
    if (maps.some((map, i) => map.size !== children[i].length))
      throw new Fault("COMPOSITION_CONFLICT", "Repeated sibling anchors are unsupported.", 5);
    const scaffold = (value, nodes) => editSpans(
      value,
      nodes.map((node2) => ({ ...node2, expectedDigest: node2.digest, content: "" }))
    );
    const wrappers = variants.map((v, i) => scaffold(v, children[i]));
    const wrapper = mergeLines(wrappers[0], wrappers[1], wrappers[2]);
    const edits = [];
    const additions = [];
    for (const key of /* @__PURE__ */ new Set([...maps[1].keys(), ...maps[2].keys()])) {
      const b = maps[0].get(key), l = maps[1].get(key), n = maps[2].get(key);
      let content;
      if (!b) {
        if (l && n && l.content !== n.content)
          throw new Fault("COMPOSITION_CONFLICT", "New declaration collides with local source.", 5);
        content = l?.content ?? n?.content;
      } else if (!n) {
        if (l && l.content !== b.content)
          throw new Fault("COMPOSITION_CONFLICT", "Removing an edited declaration requires detach.", 5);
        content = "";
      } else if (!l) {
        if (n.content !== b.content)
          throw new Fault(
            "COMPOSITION_CONFLICT",
            "A locally removed declaration changed in the generator.",
            5
          );
      } else content = threeWay(b.content, l.content, n.content);
      if (l && content !== void 0 && content !== l.content)
        edits.push({ ...l.node, expectedDigest: l.node.digest, content });
      else if (!l && !b && content) additions.push(content);
    }
    const translate = (offset) => {
      let skipped = 0;
      for (const child of children[1]) {
        if (child.start - skipped > offset) break;
        skipped += child.end - child.start;
      }
      return offset + skipped;
    };
    let cursor = 0;
    const originalLines = wrappers[1].split("\n"), mergedLines = wrapper.split("\n");
    originalLines.forEach((line, i) => {
      if (line !== mergedLines[i]) {
        const start = translate(cursor), end = start + line.length;
        edits.push({ start, end, expectedDigest: hash(local.slice(start, end)), content: mergedLines[i] });
      }
      cursor += line.length + 1;
    });
    if (additions.length) {
      const root = roots[1][0], close = local.lastIndexOf(")", root.end - 1), start = local.lastIndexOf("\n", close) + 1;
      edits.push({ start, end: start, expectedDigest: hash(""), content: additions.join("") });
    }
    return editSpans(local, edits);
  }
  return mergeLines(base, local, next2);
}
function mergeLines(base, local, next2) {
  if (local === base) return next2;
  if (next2 === base || local === next2) return local;
  const literals = [base, local, next2].map(
    (source2) => [...source2.matchAll(/```[^\r\n]*[\r\n]+[\s\S]*?^[ \t]*```/gm)].map((match2) => match2[0])
  );
  if (literals[0].length !== literals[1].length || literals[0].length !== literals[2].length || literals[0].some(
    (value, i) => value !== literals[1][i] && value !== literals[2][i] && literals[1][i] !== literals[2][i]
  ))
    throw new Fault(
      "COMPOSITION_CONFLICT",
      "Concurrent changes to an opaque code literal require explicit review.",
      5
    );
  const b = base.split("\n"), l = local.split("\n"), n = next2.split("\n");
  if (b.length !== l.length || b.length !== n.length)
    throw new Fault(
      "COMPOSITION_CONFLICT",
      "Structural changes require explicit adoption or conflict resolution.",
      5
    );
  return b.map((line, i) => {
    if (l[i] === line) return n[i];
    if (n[i] === line || l[i] === n[i]) return l[i];
    throw new Fault("COMPOSITION_CONFLICT", `Both local and generated source changed line ${i + 1}.`, 5);
  }).join("\n");
}

// packages/core/src/composer/profiles.ts
var COMPOSER_262_PROFILE = "profile:apex262-ut262-mmd3479";
var composerProfiles = {
  "profile:apex261-ut261-mmd3102": { mmd: "26.1.0+3102", sqlcl: "26.1.2.132.1334" },
  [COMPOSER_262_PROFILE]: { mmd: APEX_262_PROFILE.mmd, sqlcl: APEX_262_PROFILE.sqlcl }
};
function profilesForCompiler(build, mmd) {
  if (!build) return [];
  return Object.entries(composerProfiles).filter(([, pinned]) => pinned.sqlcl === build).sort(([, a], [, b]) => Number(b.mmd === mmd) - Number(a.mmd === mmd)).map(([id]) => id);
}
function requireComposerCompiler(profile, actual, blueprintsFor = () => []) {
  const expected = composerProfiles[profile], version2 = /\bBuild:? (\d+(?:\.\d+)+)\b/.exec(actual.compiler.version)?.[1];
  if (expected && actual.mmd.mmdVersion === expected.mmd && version2 === expected.sqlcl) return;
  const found = `SQLcl ${version2 ?? "unknown build"} with MMD ${actual.mmd.mmdVersion}`;
  const matching = profilesForCompiler(version2, actual.mmd.mmdVersion).filter((id) => id !== profile);
  const nextActions = [];
  for (const id of matching) {
    const blueprints = blueprintsFor(id);
    nextActions.push(
      blueprints.length ? `Use a blueprint for ${id}, which matches the installed compiler: ${blueprints.join(", ")}.` : `Use a blueprint whose compatibilityProfile is ${id}, which matches the installed compiler.`
    );
  }
  if (expected)
    nextActions.push(
      `Or install SQLcl ${expected.sqlcl} (MMD ${expected.mmd}) and select it with APEXREST_SQLCL, then rerun compose plan.`
    );
  else nextActions.push(`Use a known Composer profile: ${Object.keys(composerProfiles).join(", ")}.`);
  throw new Fault(
    "PROFILE_COMPILER_MISMATCH",
    expected ? `Blueprint profile ${profile} is pinned to SQLcl ${expected.sqlcl} with MMD ${expected.mmd}; found ${found}.` + (matching.length ? ` The installed compiler matches ${matching.join(", ")}.` : "") : `Blueprint profile ${profile} is not a pinned Composer profile; found ${found}.`,
    5,
    "failed",
    {
      profile,
      expected: expected ? { sqlcl: expected.sqlcl, mmd: expected.mmd } : null,
      found: { sqlcl: version2 ?? null, mmd: actual.mmd.mmdVersion },
      matchingProfiles: matching,
      nextActions
    }
  );
}

// packages/core/src/preview/apexlang.ts
import fs from "node:fs";
import path8 from "node:path";
var ApexLangError = class extends Error {
  file;
  line;
  constructor(message, file, line) {
    super(`${file}:${line}: ${message}`);
    this.file = file;
    this.line = line;
  }
};
var PROPERTY = /^("(?:[^"\\]|\\.)*"|[A-Za-z0-9_$.#-]+)\s*:(?:\s+(.*))?$/u;
var GROUP = /^([A-Za-z][\w-]*)\s*\{$/u;
var COMPONENT = /^([A-Za-z][\w]*)(?:\s+(.+?))?\s*\($/u;
function isRef(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) && typeof value.ref === "string" && Object.keys(value).length === 2 && "global" in value;
}
function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) && !isRef(value);
}
function unquote(raw) {
  if (raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2) {
    try {
      return JSON.parse(raw);
    } catch {
      return raw.slice(1, -1);
    }
  }
  return raw;
}
function scalar(raw) {
  const text2 = raw.trim();
  if (text2 === "true") return true;
  if (text2 === "false") return false;
  if (text2.startsWith('"') && text2.endsWith('"') && text2.length >= 2) return unquote(text2);
  if (text2.length >= 2 && text2.startsWith("\\") && text2.endsWith("\\")) return text2.slice(1, -1);
  if (/^@\S+$/u.test(text2) && !text2.endsWith("@")) {
    return text2.startsWith("@/") ? { ref: text2.slice(2), global: true } : { ref: text2.slice(1), global: false };
  }
  return text2;
}
function inlineArray(text2) {
  const body = text2.slice(1, -1).trim();
  if (!body) return [];
  const values = [];
  for (const match2 of body.matchAll(/"(?:[^"\\]|\\.)*"|\S+/gu)) values.push(scalar(match2[0]));
  return values;
}
function stripComments(lines) {
  let block = false;
  let fence2 = false;
  return lines.map((line) => {
    const trimmed = line.trim();
    if (fence2) {
      if (trimmed === "```") fence2 = false;
      return line;
    }
    if (trimmed.startsWith("```")) {
      fence2 = !(trimmed.length >= 6 && trimmed.endsWith("```"));
      return line;
    }
    if (block) {
      const end = line.indexOf("*/");
      if (end === -1) return "";
      block = false;
      return line.slice(end + 2);
    }
    if (trimmed.startsWith("//")) return "";
    if (trimmed.startsWith("/*")) {
      const end = line.indexOf("*/", line.indexOf("/*") + 2);
      if (end === -1) {
        block = true;
        return "";
      }
      return line.slice(0, line.indexOf("/*")) + line.slice(end + 2);
    }
    return line;
  });
}
function parseApexLang(source2, file = "<memory>") {
  const lines = stripComments(source2.replace(/\r\n?/gu, "\n").split("\n"));
  let index = 0;
  const fail = (message) => {
    throw new ApexLangError(message, file, index + 1);
  };
  const readFence = () => {
    const opening = lines[index] ?? "";
    const indent2 = opening.length - opening.trimStart().length;
    const body = [];
    index += 1;
    while (index < lines.length && (lines[index] ?? "").trim() !== "```") {
      const line = lines[index] ?? "";
      const leading = line.length - line.trimStart().length;
      body.push(line.slice(Math.min(indent2, leading)));
      index += 1;
    }
    if (index >= lines.length) fail("unterminated ``` block");
    index += 1;
    return body.join("\n");
  };
  const readValue = (raw) => {
    const text2 = (raw ?? "").trim();
    if (text2 === "") {
      const next2 = (lines[index] ?? "").trim();
      if (next2.startsWith("```")) return readFence();
      return "";
    }
    if (text2 === "{") return readBlock("}");
    if (text2 === "[") return readArray();
    if (text2.startsWith("[") && text2.endsWith("]")) return inlineArray(text2);
    if (text2.startsWith("```") && text2.endsWith("```") && text2.length >= 6) return text2.slice(3, -3);
    return scalar(text2);
  };
  const readArray = () => {
    const values = [];
    while (index < lines.length) {
      const text2 = (lines[index] ?? "").trim();
      index += 1;
      if (!text2) continue;
      if (text2 === "]") return values;
      if (text2 === "{") values.push(readBlock("}"));
      else if (text2.startsWith("```")) {
        index -= 1;
        values.push(readFence());
      } else values.push(scalar(text2));
    }
    return fail("unterminated array");
  };
  function readBlock(close, children) {
    const props = {};
    while (index < lines.length) {
      const text2 = (lines[index] ?? "").trim();
      const lineNumber = index + 1;
      index += 1;
      if (!text2) continue;
      if (text2 === close) return props;
      const property = PROPERTY.exec(text2);
      if (property) {
        props[unquote(property[1])] = readValue(property[2]);
        continue;
      }
      const group2 = GROUP.exec(text2);
      if (group2) {
        const nested = readBlock("}", children);
        const existing = props[group2[1]];
        props[group2[1]] = isObject(existing) ? { ...existing, ...nested } : nested;
        continue;
      }
      const component = COMPONENT.exec(text2);
      if (component && children) {
        children.push(readComponent(component[1], component[2] ?? "", lineNumber));
        continue;
      }
      index -= 1;
      fail(`unexpected line: ${text2.slice(0, 120)}`);
    }
    if (close === "") return props;
    return fail(`missing closing "${close}"`);
  }
  function readComponent(type, rawId, line) {
    const children = [];
    const props = readBlock(")", children);
    return { type, id: unquote(rawId.trim()), props, children, file, line };
  }
  const components = [];
  while (index < lines.length) {
    const text2 = (lines[index] ?? "").trim();
    const lineNumber = index + 1;
    index += 1;
    if (!text2) continue;
    const component = COMPONENT.exec(text2);
    if (!component) {
      index -= 1;
      fail(`expected a component declaration, found: ${text2.slice(0, 120)}`);
    }
    components.push(readComponent(component[1], component[2] ?? "", lineNumber));
  }
  return components;
}
function get(props, dotted) {
  let value = props;
  for (const part of dotted.split(".")) {
    if (!isObject(value)) return void 0;
    value = value[part];
  }
  return value;
}
function str(props, dotted, fallback = "") {
  const value = get(props, dotted);
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return String(value);
  if (isRef(value)) return value.ref;
  return fallback;
}
function num(props, dotted, fallback) {
  const value = Number(str(props, dotted, ""));
  return str(props, dotted, "") !== "" && Number.isFinite(value) ? value : fallback;
}
function bool(props, dotted, fallback) {
  const value = get(props, dotted);
  return typeof value === "boolean" ? value : fallback;
}
function ref(props, dotted) {
  const value = get(props, dotted);
  if (isRef(value)) return value.ref;
  return typeof value === "string" && value ? value : void 0;
}
function list(props, dotted) {
  const value = get(props, dotted);
  if (Array.isArray(value)) return value;
  return value === void 0 || value === "" ? [] : [value];
}
function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry2) => {
    const full = path8.join(directory, entry2.name);
    if (entry2.isDirectory()) return entry2.name === "static-files" ? [] : walk(full);
    return entry2.name.endsWith(".apx") ? [full] : [];
  });
}
function deploymentSubstitutions(root, deployment) {
  const file = path8.join(root, "deployments", `${deployment}.json`);
  if (!fs.existsSync(file)) return {};
  const values = {};
  const collect = (value) => {
    if (!value || typeof value !== "object") return;
    for (const [key, nested] of Object.entries(value)) {
      if (typeof nested === "string" || typeof nested === "number")
        values[key.toUpperCase()] = String(nested);
      else collect(nested);
    }
  };
  try {
    collect(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return {};
  }
  return values;
}
function loadApplication(root, deployment = "default", cache, snapshot2) {
  assertReadableApplication(root);
  const appFile = path8.join(root, "application.apx");
  if (!fs.existsSync(appFile)) throw new Error(`${root} does not contain application.apx`);
  const substitutions = deploymentSubstitutions(root, deployment);
  const files = snapshot2 ? [...snapshot2.keys()].sort().map((relative) => path8.join(root, relative)) : walk(root).sort();
  const parsedFiles = [];
  const pages = /* @__PURE__ */ new Map();
  const ambiguousPages = /* @__PURE__ */ new Set();
  const shared = [];
  let app;
  const relatives = files.map((file) => path8.relative(root, file).split(path8.sep).join("/"));
  const present = new Set(relatives);
  for (const [index, file] of files.entries()) {
    const relative = relatives[index];
    const signature = cache ? snapshot2?.get(relative) ?? statSignature(file) : void 0;
    const key = signature ? `${signature}:${JSON.stringify(substitutions)}` : "";
    const cached = cache?.get(relative);
    const parsed = cached && cached.key === key ? cached.components : parseFile(file, relative, root, substitutions);
    if (cache && cached?.components !== parsed) {
      cache.set(relative, { key, components: parsed });
      parsedFiles.push(relative);
    }
    for (const component of parsed) {
      if (component.type === "app") app = component;
      else if (component.type === "page") {
        if (pages.has(component.id)) ambiguousPages.add(component.id);
        pages.set(component.id, component);
      } else shared.push(component);
    }
  }
  if (cache) {
    for (const relative of [...cache.keys()]) if (!present.has(relative)) cache.delete(relative);
  }
  if (!app) throw new Error(`${appFile} does not declare an app component`);
  for (const child of app.children)
    if (child.type === "page") {
      if (pages.has(child.id)) ambiguousPages.add(child.id);
      else pages.set(child.id, child);
    }
  assertReadableApplication(root);
  return {
    root,
    app,
    pages,
    shared,
    substitutions,
    files,
    ...ambiguousPages.size ? { ambiguousPages: [...ambiguousPages] } : {},
    ...cache ? { parsedFiles } : {}
  };
}
function statSignature(file) {
  const info = fs.statSync(file);
  return `${info.size}:${info.mtimeMs}`;
}
function parseFile(file, relative, root, substitutions) {
  {
    const text2 = fs.readFileSync(file, "utf8").replace(
      /@([A-Z][A-Z0-9_]*)@/gu,
      (whole, name3) => substitutions[name3] ?? (name3 === "APP_ALIAS" ? path8.basename(root).toLowerCase() : name3 === "APP_NAME" ? path8.basename(root) : whole)
    );
    return parseApexLang(text2, relative);
  }
}

// packages/core/src/composer/shared-lovs.ts
var limit = 512;
function semantics(profile, values) {
  return {
    kind: "static-enum-lov",
    formatVersion: 1,
    profile,
    type: "string",
    values
  };
}
function identities(key, profile) {
  const identity = "cmp-enum-" + key.slice(0, 48), name3 = "CMP_ENUM_" + key.slice(0, 48).toUpperCase();
  if (!["profile:apex261-ut261-mmd3102", COMPOSER_262_PROFILE].includes(profile))
    throw new Fault(
      "SHARED_RESOURCE_PROFILE_UNSUPPORTED",
      "Static enum LOVs require a pinned 26.1 or 26.2 Composer profile.",
      5
    );
  return {
    identity,
    name: name3,
    file: profile === COMPOSER_262_PROFILE ? `shared-components/lovs/${identity}.apx` : "shared-components/lovs.apx"
  };
}
function sharedEnumValuesSupported(values) {
  return values.length > 0 && values.length <= 100 && new Set(values).size === values.length && !values.some(
    (value) => !value || value.length > 128 || /[\x00-\x1f\x7f`<>]|&[A-Za-z0-9_$#]+(?:![A-Za-z0-9_]+)?\.|#[A-Za-z0-9_$]+(?:![A-Za-z0-9_]+)?#|^\s*@/.test(
      value
    )
  );
}
function admitted(values) {
  if (!sharedEnumValuesSupported(values))
    throw new Fault(
      "ENUM_LOV_LITERAL_UNSUPPORTED",
      "Shared enum LOVs require distinct nonempty single-line literal text without markup or APEX substitutions.",
      5
    );
}
function enumLovSource(resource) {
  return `lov ${resource.identity} (
    name: ${resource.name}
    source {
        location: staticValues
    }
` + resource.values.map(
    (value, i) => `    entry value-${i + 1} (
        sequence: ${(i + 1) * 10}
        display: ${JSON.stringify(value)}
        return: ${JSON.stringify(value)}
    )
`
  ).join("") + ")\n";
}
function lovs(sources) {
  return Object.entries(sources).flatMap(
    ([file, source2]) => declarations(source2).filter((node2) => node2.kind === "lov").map((node2) => {
      const text2 = source2.slice(node2.start, node2.end);
      try {
        const parsed = parseApexLang(text2, file), definition = parsed[0], name3 = definition?.props.name;
        if (parsed.length !== 1 || definition?.type !== "lov" || !["string", "number", "boolean"].includes(typeof name3))
          throw new Error("LOV identity or direct name is unavailable.");
        return { file, node: node2, identity: definition.id, name: String(name3), text: text2 };
      } catch {
        throw new Fault(
          "SHARED_RESOURCE_SOURCE_UNSUPPORTED",
          "A shared LOV identity/name cannot be safely read. Its source was preserved; resolve unsupported syntax before composing.",
          5
        );
      }
    })
  );
}
function verifySharedLov(key, resource, declared, bases) {
  admitted(resource.values);
  const expected = identities(key, resource.profile), source2 = enumLovSource(resource), matches = declared.filter(({ identity }) => identity.toUpperCase() === resource.identity.toUpperCase()), names = declared.filter(({ name: name3 }) => name3.toUpperCase() === resource.name);
  if (semanticDigest(semantics(resource.profile, resource.values)) !== key || resource.identity !== expected.identity || resource.name !== expected.name || resource.file !== expected.file || resource.kind !== "static-enum-lov" || resource.type !== "string" || resource.formatVersion !== 1 || hash(source2) !== resource.base || resource.digest !== resource.base || bases && bases[resource.base] !== source2)
    throw new Fault(
      "SHARED_RESOURCE_STATE_INVALID",
      "Shared LOV identity, semantic key or generated base is inconsistent. Preserve state and reconcile the resource.",
      5
    );
  if (matches.length !== 1 || names.length !== 1 || names[0] !== matches[0] || matches[0].file !== resource.file || matches[0].node.depth !== 0 || hash(matches[0].text) !== resource.digest)
    throw new Fault(
      "SHARED_RESOURCE_EDITED",
      "An owned shared LOV is missing, duplicated or manually edited. Its source was preserved; restore its reviewed definition before composing.",
      5
    );
}
function verifySharedLovs(resources, sources, bases) {
  if (!Object.keys(resources).length) return;
  const declared = lovs(sources);
  for (const [key, resource] of Object.entries(resources)) verifySharedLov(key, resource, declared, bases);
}
function planEnumLovs(input) {
  const resources = {}, references = /* @__PURE__ */ Object.create(null), files = {}, bases = {}, diagnostics = [];
  if (!input.requests.length && !Object.keys(input.previous ?? {}).length)
    return { resources, references, files, bases, diagnostics };
  const declared = lovs(input.sources), active = /* @__PURE__ */ new Map();
  for (const [key, previous] of Object.entries(input.previous ?? {})) {
    verifySharedLov(key, previous, declared, input.bases);
    resources[key] = {
      ...previous,
      consumers: previous.consumers.filter((id) => input.detachedConsumers.has(id)),
      retained: true
    };
  }
  for (const request of input.requests) {
    if (request.type !== "string")
      throw new Fault(
        "ENUM_LOV_TYPE_UNSUPPORTED",
        "Shared enum LOVs currently support string fields. Numeric, temporal and boolean enum contracts require a separate verified adapter.",
        5
      );
    admitted(request.values);
    const semantic = semantics(input.profile, request.values), key = semanticDigest(semantic), allocated = identities(key, input.profile);
    let resource = resources[key];
    if (!resource) {
      if (declared.some(
        ({ identity, name: name3 }) => identity.toUpperCase() === allocated.identity.toUpperCase() || name3.toUpperCase() === allocated.name
      ) || Object.values(resources).some(
        (other) => other.identity === allocated.identity || other.name === allocated.name
      ) || input.profile === COMPOSER_262_PROFILE && Object.hasOwn(input.sources, allocated.file))
        throw new Fault(
          "SHARED_RESOURCE_COLLISION",
          "A shared LOV identity or path already belongs to unmanaged source. Composer will not adopt or replace it.",
          5
        );
      const generated = enumLovSource({ ...allocated, values: request.values }), digest4 = hash(generated);
      resource = resources[key] = {
        ...semantic,
        ...allocated,
        base: digest4,
        digest: digest4,
        consumers: [],
        retained: false
      };
      bases[digest4] = generated;
      const current = files[resource.file] ?? input.sources[resource.file] ?? "";
      files[resource.file] = current + (current && !current.endsWith("\n") ? "\n" : "") + generated;
    }
    resource.retained = false;
    const consumers = active.get(key) ?? /* @__PURE__ */ new Set();
    consumers.add(request.instanceId);
    active.set(key, consumers);
    references[request.instanceId] ??= /* @__PURE__ */ Object.create(null);
    references[request.instanceId][request.field] = resource.identity;
  }
  if (Object.keys(resources).length > limit)
    throw new Fault(
      "SHARED_RESOURCE_LIMIT",
      `At most ${limit} shared enum LOVs may be tracked. Retired resources require separate reviewed cleanup.`,
      5
    );
  for (const [key, resource] of Object.entries(resources)) {
    resource.consumers = [.../* @__PURE__ */ new Set([...resource.consumers, ...active.get(key) ?? []])].sort();
    if (resource.retained)
      diagnostics.push({
        code: "SHARED_RESOURCE_RETAINED",
        severity: "info",
        message: `Retained ${resource.identity} unchanged for detached or unknown consumers. Automatic shared-resource cleanup is unsupported.`
      });
  }
  return { resources, references, files, bases, diagnostics };
}

// packages/core/src/composer/materializer.ts
var activeJournal = ".apexrest/composer/journal.json";
var journalSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  id: external_exports.uuid(),
  phase: external_exports.enum(["prepared", "writing", "completed"]),
  plan: planSchema,
  previousReceipt: external_exports.string().nullable(),
  records: external_exports.array(journalEntry).max(2050),
  completed: external_exports.array(relativePath)
});
function receiptFor(plan) {
  if (!plan.state || !plan.lock) throw new Fault("PLAN_BLOCKED", "Plan lacks durable state.", 5);
  return {
    schemaVersion: 1,
    generationDigest: plan.state.generationDigest,
    planDigest: plan.digest,
    stateDigest: semanticDigest(plan.state),
    blueprintPath: plan.blueprintPath,
    blueprintDigest: plan.blueprintDigest,
    lockDigest: semanticDigest(plan.lock),
    qualification: plan.validation === "compiler" ? "offline-compiler" : "source-only",
    deployment: "not-run"
  };
}
function requireWriteScope(ctx, write, metadata = false) {
  const sourceDir = ctx.config.application.sourceDir, base = write.path.match(/^\.apexrest-composer\/bases\/([a-f0-9]{64})\.apx$/);
  if (!(write.path.startsWith(sourceDir + "/") || base && (write.after === null || write.after === base[1]) || metadata && [".apexrest-composer/state.json", ".apexrest-composer/lock.json"].includes(write.path)))
    throw new Fault("COMPOSITION_SCOPE_DENIED", "Plan writes outside Composer ownership.", 5);
  if (write.path.split("/").includes(".apex"))
    throw new Fault("COMPOSITION_SCOPE_DENIED", "Oracle metadata cannot be overwritten.", 5);
}
async function requireFrozenPlan(ctx, plan) {
  let frozen;
  try {
    frozen = await readDocument(
      ctx.root,
      `.apexrest/composer/plans/${plan.digest}.json`,
      planSchema,
      planLimits
    );
  } catch {
    throw new Fault("JOURNAL_CORRUPT", "Journal plan has no immutable reviewed plan record.", 5);
  }
  if (canonical2(frozen) !== canonical2(plan))
    throw new Fault("JOURNAL_CORRUPT", "Journal plan differs from its immutable reviewed record.", 5);
}
async function journal(ctx) {
  const file = await safePath(ctx.root, activeJournal);
  if (!await exists(file)) return null;
  const value = validate(journalSchema, JSON.parse(await readFile7(file, "utf8")));
  if (value.schemaVersion !== 1 || !["prepared", "writing", "completed"].includes(value.phase) || !Array.isArray(value.records) || !Array.isArray(value.completed))
    throw new Fault("JOURNAL_CORRUPT", "Composition journal requires explicit inspection.", 5);
  value.plan = validate(planSchema, value.plan);
  if (planDigest(value.plan) !== value.plan.digest)
    throw new Fault("JOURNAL_CORRUPT", "Journal plan integrity failed.", 5);
  const paths = new Set(value.records.map((record) => record.path));
  if (paths.size !== value.records.length || value.plan.operations.some((operation) => !paths.has(operation.path)) || value.plan.state && value.plan.stateDigest !== semanticDigest(value.plan.state) && !paths.has(".apexrest-composer/state.json"))
    throw new Fault("JOURNAL_CORRUPT", "Journal write set is incomplete or duplicated.", 5);
  if (new Set(value.completed).size !== value.completed.length || value.completed.some((completed) => !paths.has(completed)))
    throw new Fault("JOURNAL_CORRUPT", "Journal checkpoints do not match its write set.", 5);
  for (const record of value.records) {
    requireWriteScope(ctx, record, true);
    await safePath(ctx.root, record.path);
    const operation = value.plan.operations.find((op) => op.path === record.path);
    const metadata = record.path === ".apexrest-composer/state.json" ? value.plan.state : record.path === ".apexrest-composer/lock.json" ? value.plan.lock : null;
    if (operation ? operation.content !== record.content || operation.after !== record.after || operation.before !== record.before : !metadata || record.content !== documentText(metadata))
      throw new Fault("JOURNAL_CORRUPT", "Journal write differs from its immutable plan.", 5);
    if ((record.preimage === null ? null : hash(record.preimage)) !== record.before || (record.content === null ? null : hash(record.content)) !== record.after)
      throw new Fault("JOURNAL_CORRUPT", "Journal image integrity failed.", 5);
  }
  if (!value.plan.state || !value.plan.lock)
    throw new Fault("JOURNAL_CORRUPT", "Journal plan lacks generation metadata.", 5);
  const lockDigest = semanticDigest(value.plan.lock);
  if (value.plan.state.lockDigest !== lockDigest)
    throw new Fault("JOURNAL_CORRUPT", "Journal state does not bind its planned lock.", 5);
  const stateRecord = value.records.find((record) => record.path === ".apexrest-composer/state.json"), lockRecord = value.records.find((record) => record.path === ".apexrest-composer/lock.json"), previousStateText = stateRecord ? stateRecord.preimage : (await bytes(ctx, ".apexrest-composer/state.json"))?.toString("utf8") ?? null;
  let previousState;
  try {
    previousState = previousStateText === null ? null : validate(stateSchema, parseDocumentData(previousStateText));
  } catch {
    throw new Fault("JOURNAL_CORRUPT", "Journal state preimage is invalid.", 5);
  }
  if ((previousState ? semanticDigest(previousState) : null) !== value.plan.stateDigest)
    throw new Fault("JOURNAL_CORRUPT", "Journal state preimage differs from the reviewed plan.", 5);
  if (lockRecord && previousState) {
    let previousLockDigest;
    try {
      previousLockDigest = lockRecord.preimage === null ? null : semanticDigest(validate(lockSchema, parseDocumentData(lockRecord.preimage)));
    } catch {
      throw new Fault("JOURNAL_CORRUPT", "Journal lock preimage is invalid.", 5);
    }
    if (previousLockDigest !== previousState.lockDigest)
      throw new Fault("JOURNAL_CORRUPT", "Journal lock preimage differs from the reviewed state.", 5);
  }
  if (!lockRecord) {
    if (previousState && previousState.lockDigest !== lockDigest || (await bytes(ctx, ".apexrest-composer/lock.json"))?.toString("utf8") !== documentText(value.plan.lock))
      throw new Fault("JOURNAL_CORRUPT", "Journal omits a required lock write.", 5);
  }
  return value;
}
async function checkPreconditions(ctx, plan) {
  const sources = await inventory(await safePath(ctx.root, ctx.config.application.sourceDir));
  const stateFile = await safePath(ctx.root, ".apexrest-composer/state.json");
  const state = await exists(stateFile) ? await readDocument(ctx.root, ".apexrest-composer/state.json", stateSchema) : null;
  if (plan.projectId !== ctx.config.projectId || plan.configurationDigest !== semanticDigest(ctx.config) || plan.configurationDigest !== semanticDigest((await loadProject(ctx.root)).config) || plan.toolchainDigest !== hash(await readFile7(await safePath(ctx.root, ctx.config.toolchain.lockFile))) || semanticDigest(sources) !== semanticDigest(plan.sourceInventory) || (state ? semanticDigest(state) : null) !== plan.stateDigest || plan.blueprintDigest !== semanticDigest(await readDocument(ctx.root, plan.blueprintPath, blueprintSchema)) || plan.catalogDigest !== (await loadCatalog(ctx.root)).digest)
    throw new Fault(
      "COMPOSITION_DRIFT",
      "Blueprint, catalog, state, source or configuration changed after review.",
      5
    );
  if (state && plan.kind === "composition" && state.lockDigest !== semanticDigest(await readDocument(ctx.root, ".apexrest-composer/lock.json", lockSchema)))
    throw new Fault("COMPOSITION_DRIFT", "Tracked lock differs from state.", 5);
  for (const op of plan.operations) {
    requireWriteScope(ctx, op);
    const current = await bytes(ctx, op.path);
    if ((current ? hash(current) : null) !== op.before || (op.content === null ? null : hash(op.content)) !== op.after)
      throw new Fault("COMPOSITION_DRIFT", "Planned preimage or postimage changed.", 5);
  }
}
function effectiveInventory(ctx, plan) {
  const sources = { ...plan.sourceInventory };
  const prefix = ctx.config.application.sourceDir + "/";
  for (const op of plan.operations) {
    if (!op.path.startsWith(prefix)) continue;
    const file = op.path.slice(prefix.length);
    if (op.after === null) delete sources[file];
    else sources[file] = op.after;
  }
  return sources;
}
async function withStagedPlan(ctx, plan, compile, signal) {
  const checkCancelled = () => {
    if (signal?.aborted) throw new Fault("CANCELLED", "Composer validation cancelled.", 6, "cancelled");
  };
  checkCancelled();
  await checkPreconditions(ctx, plan);
  const source2 = await safePath(ctx.root, ctx.config.application.sourceDir);
  const parent = await safePath(ctx.root, ".apexrest/composer/staging");
  await mkdir5(parent, { recursive: true, mode: 448 });
  const base = await mkdtemp(path9.join(parent, "plan-"));
  const directory = path9.join(base, "application");
  const expected = semanticDigest(effectiveInventory(ctx, plan));
  async function checkInput() {
    checkCancelled();
    if (semanticDigest(await inventory(directory)) !== expected)
      throw new Fault(
        "COMPOSITION_DRIFT",
        "Staged compiler input differs from the effective plan.",
        5,
        "conflict"
      );
    await checkPreconditions(ctx, plan);
    checkCancelled();
  }
  try {
    await cp2(source2, directory, { recursive: true, filter: withoutPreviewState(source2) });
    if (semanticDigest(await inventory(directory)) !== semanticDigest(plan.sourceInventory))
      throw new Fault("COMPOSITION_DRIFT", "Source changed while copying the compiler input.", 5, "conflict");
    for (const op of plan.operations) {
      if (!op.path.startsWith(ctx.config.application.sourceDir + "/")) continue;
      const file = await safePath(directory, op.path.slice(ctx.config.application.sourceDir.length + 1));
      if (op.content === null) await rm3(file, { force: true });
      else await atomicWrite(file, op.content);
    }
    await checkInput();
    const result = await compile(directory);
    await checkInput();
    return result;
  } finally {
    await rm3(base, { recursive: true, force: true });
  }
}
async function freeze(ctx, plan, out) {
  const text2 = documentText(validate(planSchema, plan));
  const frozen = await safePath(ctx.root, `.apexrest/composer/plans/${plan.digest}.json`);
  if (await exists(frozen)) {
    if (await readFile7(frozen, "utf8") !== text2)
      throw new Fault("PLAN_TAMPERED", "Immutable plan record changed.", 5);
  } else await atomicWrite(frozen, text2);
  const destination = await safePath(ctx.root, out);
  if (!out.endsWith(".json") || out === ctx.config.toolchain.lockFile || out === "apexrest.json" || [
    ".git",
    ".agents",
    ".codex",
    ".apexrest-composer",
    ctx.config.application.sourceDir,
    ...Object.values(ctx.config.database)
  ].some((p) => out === p || out.startsWith(p + "/")) || out.startsWith(".apexrest/composer/") && !out.startsWith(".apexrest/composer/plans/") && out !== ".apexrest/composer/panel-plan.json" || out.startsWith(".apexrest/composer/plans/") && destination !== frozen)
    throw new Fault(
      "COMPOSITION_SCOPE_DENIED",
      "Plan output cannot overwrite application source or tracked state.",
      5
    );
  if (await exists(destination) && destination !== frozen) {
    try {
      await readDocument(ctx.root, out, planSchema, planLimits);
    } catch {
      throw new Fault("COMPOSITION_SCOPE_DENIED", "Existing output is not a Composer plan.", 5);
    }
  }
  await atomicWrite(destination, text2);
}
async function readPlan(ctx, file, expectedDigest) {
  const plan = await readDocument(ctx.root, file, planSchema, planLimits);
  if (plan.digest !== expectedDigest || planDigest(plan) !== plan.digest)
    throw new Fault("PLAN_TAMPERED", "Reviewed plan digest differs.", 5);
  const frozen = await readDocument(
    ctx.root,
    `.apexrest/composer/plans/${plan.digest}.json`,
    planSchema,
    planLimits
  );
  if (semanticDigest(frozen) !== semanticDigest(plan))
    throw new Fault("PLAN_TAMPERED", "Plan differs from its original immutable record.", 5);
  return plan;
}
async function materialize(ctx, plan, options = {}) {
  if (plan.status !== "materializable" || planDigest(plan) !== plan.digest)
    throw new Fault("PLAN_BLOCKED", "Only an intact materializable plan can be applied.", 5);
  await readPlan(ctx, `.apexrest/composer/plans/${plan.digest}.json`, plan.digest);
  return withSourceWriter(
    ctx,
    async () => {
      const previous = await journal(ctx);
      if (plan.kind !== "composition") return applyRecovery(ctx, plan, previous, options);
      if (previous && previous.phase !== "completed")
        throw new Fault(
          "RECOVERY_REQUIRED",
          "Inspect the interrupted composition and create an explicit recovery plan.",
          5
        );
      await checkPreconditions(ctx, plan);
      if (options.signal?.aborted)
        throw new Fault("CANCELLED", "Composition cancelled before committing.", 6, "cancelled");
      if (!plan.state || !plan.lock)
        throw new Fault("PLAN_BLOCKED", "Materializable plan lacks durable state.", 5);
      const stateText = documentText(plan.state), lockText = documentText(plan.lock);
      const requested = [
        ...plan.operations.map((op) => ({
          path: op.path,
          before: op.before,
          after: op.after,
          content: op.content
        }))
      ];
      for (const [file, content] of [
        [".apexrest-composer/lock.json", lockText],
        [".apexrest-composer/state.json", stateText]
      ]) {
        const current = await bytes(ctx, file);
        if (current?.toString("utf8") !== content)
          requested.push({
            path: file,
            before: current ? hash(current) : null,
            after: hash(content),
            content
          });
      }
      if (!requested.length) {
        const receiptFile = ".apexrest/composer/receipt.json", existing = await bytes(ctx, receiptFile);
        const receipt = receiptFor(plan);
        let current = null;
        try {
          current = existing ? JSON.parse(existing.toString("utf8")) : null;
        } catch {
          current = null;
        }
        if (current === null || canonical2(current) !== canonical2(receipt))
          await durable(ctx, receiptFile, documentText(receipt));
        return {
          status: "no-op",
          manifest: await applicationManifest(ctx, plan.sourceInventory, plan.sourceInventory),
          generationDigest: plan.state.generationDigest,
          stateDigest: semanticDigest(plan.state),
          changedFiles: [],
          qualification: plan.validation === "compiler" ? "offline-compiler" : "source-only"
        };
      }
      if (previous)
        await durable(
          ctx,
          `.apexrest/composer/journals/${previous.id}.json`,
          JSON.stringify(previous, null, 2) + "\n"
        );
      const record = {
        schemaVersion: 1,
        id: randomUUID3(),
        phase: "prepared",
        plan,
        records: [],
        completed: [],
        previousReceipt: (await bytes(ctx, ".apexrest/composer/receipt.json"))?.toString("utf8") ?? null
      };
      for (const entry2 of requested) record.records.push(await prepareEntry(ctx, entry2, "COMPOSITION_DRIFT"));
      await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + "\n");
      try {
        await options.boundary?.("prepared", activeJournal);
        record.phase = "writing";
        await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + "\n");
        await options.boundary?.("writing", activeJournal);
        for (const entry2 of record.records) {
          await writeEntry(ctx, entry2, "write", options);
          record.completed.push(entry2.path);
          await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + "\n");
          await options.boundary?.("checkpoint", entry2.path);
        }
        const expectedSources = effectiveInventory(ctx, plan);
        const checkPostimages = async () => {
          for (const entry2 of record.records) {
            const after = await bytes(ctx, entry2.path);
            if ((after ? hash(after) : null) !== entry2.after)
              throw new Fault("RECOVERY_REQUIRED", "Concurrent changes detected before completion.", 5);
          }
          if (semanticDigest(await inventory(await safePath(ctx.root, ctx.config.application.sourceDir))) !== semanticDigest(expectedSources))
            throw new Fault("RECOVERY_REQUIRED", "Application changed during materialization.", 5);
        };
        await checkPostimages();
        const receipt = receiptFor(plan), receiptText = JSON.stringify(receipt, null, 2) + "\n";
        await options.boundary?.("before-receipt", ".apexrest/composer/receipt.json");
        await durable(ctx, ".apexrest/composer/receipt.json", receiptText);
        await options.boundary?.("after-receipt", ".apexrest/composer/receipt.json");
        await options.boundary?.("before-complete", activeJournal);
        await checkPostimages();
        if ((await bytes(ctx, ".apexrest/composer/receipt.json"))?.toString("utf8") !== receiptText)
          throw new Fault("RECOVERY_REQUIRED", "Composition receipt changed before completion.", 5);
        record.phase = "completed";
        await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + "\n");
        return {
          status: "materialized",
          ...receipt,
          manifest: await applicationManifest(ctx, plan.sourceInventory, expectedSources, record.id),
          changedFiles: record.records.map((e) => e.path)
        };
      } catch (error) {
        if (error instanceof Fault && error.code === "RECOVERY_REQUIRED") throw error;
        throw new Fault(
          "RECOVERY_REQUIRED",
          "Local writes may be partial. Preserve the journal and request explicit recovery.",
          5
        );
      }
    },
    "composer"
  );
}
async function recoveryPlan(ctx, action) {
  const record = await journal(ctx);
  if (!record || record.phase === "completed")
    throw new Fault("RECOVERY_NOT_REQUIRED", "No interrupted composition requires recovery.", 5);
  await requireFrozenPlan(ctx, record.plan);
  for (const entry2 of record.records) {
    const current = await bytes(ctx, entry2.path), digest4 = current ? hash(current) : null;
    if (digest4 !== entry2.before && digest4 !== entry2.after)
      throw new Fault("RECOVERY_CONFLICT", "Recovery cannot overwrite an unrecognized concurrent edit.", 5);
  }
  const stateFile = await safePath(ctx.root, ".apexrest-composer/state.json");
  const state = await exists(stateFile) ? await readDocument(ctx.root, ".apexrest-composer/state.json", stateSchema) : null;
  const plan = {
    ...record.plan,
    kind: action === "resume" ? "recovery-resume" : "recovery-restore",
    sourceInventory: await inventory(await safePath(ctx.root, ctx.config.application.sourceDir)),
    stateDigest: state ? semanticDigest(state) : null,
    blueprintDigest: semanticDigest(await readDocument(ctx.root, record.plan.blueprintPath, blueprintSchema)),
    recovery: {
      journalId: record.id,
      sourcePlanDigest: record.plan.digest,
      recordsDigest: semanticDigest(record.records)
    },
    operations: await Promise.all(
      record.records.map(async (e) => {
        const current = await bytes(ctx, e.path), content = action === "restore" ? e.preimage : e.content;
        return {
          path: e.path,
          before: current ? hash(current) : null,
          after: content === null ? null : hash(content),
          content,
          reason: "recovery-" + action
        };
      })
    ),
    diagnostics: [
      {
        code: "EXPLICIT_LOCAL_RECOVERY",
        severity: "info",
        message: `Reviewed ${action} of a partial filesystem composition. No database recovery is performed.`
      }
    ]
  };
  plan.digest = planDigest(plan);
  return validate(planSchema, plan);
}
async function applyRecovery(ctx, plan, record, options) {
  if (!record || record.phase === "completed")
    throw new Fault("RECOVERY_NOT_REQUIRED", "No interrupted journal.", 5);
  if (plan.recovery?.journalId !== record.id || plan.recovery.sourcePlanDigest !== record.plan.digest || plan.recovery.recordsDigest !== semanticDigest(record.records))
    throw new Fault("RECOVERY_CONFLICT", "Recovery plan binds another journal.", 5);
  await requireFrozenPlan(ctx, record.plan);
  for (const entry2 of record.records) requireWriteScope(ctx, entry2, true);
  for (const operation of plan.operations) requireWriteScope(ctx, operation, true);
  if (canonical2(plan.operations.map((operation) => operation.path)) !== canonical2(record.records.map((entry2) => entry2.path)))
    throw new Fault("RECOVERY_CONFLICT", "Recovery plan write set differs from its journal.", 5);
  await checkPreconditions(ctx, { ...plan, operations: [] });
  const restore = plan.kind === "recovery-restore";
  for (const entry2 of [...record.records].sort(
    (a, b) => restore ? record.records.indexOf(b) - record.records.indexOf(a) : record.records.indexOf(a) - record.records.indexOf(b)
  )) {
    await writeEntry(ctx, entry2, restore ? "restore" : "resume", options);
  }
  for (const entry2 of record.records) {
    const current = await bytes(ctx, entry2.path);
    if ((current ? hash(current) : null) !== (restore ? entry2.before : entry2.after))
      throw new Fault("RECOVERY_CONFLICT", "Concurrent edit before recovery completion.", 5);
  }
  if (restore) await durable(ctx, ".apexrest/composer/receipt.json", record.previousReceipt);
  if (!restore && plan.state && plan.lock)
    await durable(ctx, ".apexrest/composer/receipt.json", documentText(receiptFor(record.plan)));
  record.completed = record.records.map((e) => e.path);
  record.phase = "completed";
  await durable(ctx, activeJournal, JSON.stringify(record, null, 2) + "\n");
  return {
    status: restore ? "restored" : "materialized",
    databaseEffects: [],
    changedFiles: record.records.map((e) => e.path)
  };
}
async function deploymentBinding(ctx) {
  const pending = await journal(ctx);
  if (pending && pending.phase !== "completed")
    throw new Fault("RECOVERY_REQUIRED", "Interrupted composition must be recovered before deployment.", 5);
  const file = await safePath(ctx.root, ".apexrest/composer/receipt.json");
  const stateFile = await safePath(ctx.root, ".apexrest-composer/state.json");
  if (!await exists(file)) {
    if (await exists(stateFile))
      throw new Fault(
        "COMPOSITION_RECEIPT_MISSING",
        "Tracked Composer state requires its local materialization receipt.",
        5
      );
    return null;
  }
  const receipt = JSON.parse(await readFile7(file, "utf8"));
  if (receipt.qualification !== "offline-compiler")
    throw new Fault(
      "COMPOSITION_UNQUALIFIED",
      "Source-only Composer drafts cannot bind into deployment plans; replan with compiler validation.",
      5
    );
  const state = await readDocument(ctx.root, ".apexrest-composer/state.json", stateSchema);
  const blueprintDigest = semanticDigest(
    await readDocument(ctx.root, receipt.blueprintPath, blueprintSchema)
  );
  const lock = await readDocument(ctx.root, ".apexrest-composer/lock.json", lockSchema), lockDigest = semanticDigest(lock);
  if (lock.catalogDigest !== (await loadCatalog(ctx.root)).digest || state.lockDigest !== lockDigest)
    throw new Fault("COMPOSITION_DRIFT", "Catalog or tracked lock changed.", 5);
  if (receipt.stateDigest !== semanticDigest(state) || receipt.generationDigest !== state.generationDigest || receipt.blueprintDigest !== blueprintDigest || receipt.lockDigest !== lockDigest)
    throw new Fault("COMPOSITION_DRIFT", "Composition receipt, blueprint, state or lock changed.", 5);
  for (const owner of Object.values(state.owners))
    if (owner.mode !== "detached")
      for (const [file2, digest4] of Object.entries(owner.files)) {
        const source2 = await bytes(ctx, ctx.config.application.sourceDir + "/" + file2);
        if (!source2 || hash(source2) !== digest4)
          throw new Fault(
            "COMPOSITION_DRIFT",
            "Managed source changed after materialization; replan before deployment.",
            5
          );
      }
  if (Object.keys(state.sharedResources ?? {}).length) {
    const root = await safePath(ctx.root, ctx.config.application.sourceDir), sources = {};
    for (const file2 of Object.keys(await inventory(root)).filter((file3) => file3.endsWith(".apx"))) {
      const source2 = await bytes(ctx, ctx.config.application.sourceDir + "/" + file2);
      if (!source2 || !Buffer.from(source2.toString("utf8")).equals(source2))
        throw new Fault("COMPOSITION_DRIFT", "Shared resource source is missing or invalid UTF-8.", 5);
      sources[file2] = source2.toString("utf8");
    }
    verifySharedLovs(state.sharedResources, sources);
  }
  return {
    generationDigest: receipt.generationDigest,
    blueprintDigest,
    stateDigest: receipt.stateDigest,
    lockDigest,
    catalogDigest: (await loadCatalog(ctx.root)).digest,
    blueprintPath: receipt.blueprintPath
  };
}

// packages/core/src/composer/service.ts
import { readFile as readFile9 } from "node:fs/promises";

// packages/core/src/apex-capabilities.ts
var apexCapabilitiesQuery = `with
  configured_application as (
    select locked_by,is_working_copy,working_copy_name from apex_applications
    where owner=:p_owner and workspace=:p_workspace and application_id=:p_app_id
  ),
  visible_api as (
    select distinct s.synonym_name package_name, p.procedure_name
    from all_synonyms s
    join all_procedures p on p.owner=s.table_owner and p.object_name=s.table_name
    where s.owner='PUBLIC' and s.db_link is null and p.object_type='PACKAGE'
      and s.synonym_name in ('DBMS_CLOUD','APEX_APPLICATION_ADMIN','APEX_WORKFLOW','APEX_HUMAN_TASK')
  ),
  requested_api as (
    select 'dbms-cloud' capability, 'DBMS_CLOUD' package_name,
      cast(null as varchar2(128)) procedure_name from dual
    union all select 'application-lock', 'APEX_APPLICATION_ADMIN', 'LOCK_APPLICATION' from dual
    union all select 'application-unlock', 'APEX_APPLICATION_ADMIN', 'UNLOCK_APPLICATION' from dual
    union all select 'working-copy-create', 'APEX_APPLICATION_ADMIN', 'CREATE_WORKING_COPY' from dual
    union all select 'deep-data-security-api', 'APEX_APPLICATION_ADMIN', 'SET_DEEP_SEC' from dual
    union all select 'workflow-instance-migration', 'APEX_WORKFLOW', 'MIGRATE_INSTANCE' from dual
    union all select 'human-task-outcome', 'APEX_HUMAN_TASK', 'SET_TASK_OUTCOME' from dual
  ),
  observations as (
    select 'apex-version' capability,
      case when count(*)=1 then 'observed' else 'unknown' end status,
      case when count(*)=1 then min(version_no) end observed_value,
      'APEX_RELEASE; release alone does not establish feature readiness' evidence_scope
    from apex_release
    union all
    select 'database-version',
      case when count(*)=1 then 'observed' else 'unknown' end,
      case when count(*)=1 then min(version_full) end,
      'PRODUCT_COMPONENT_VERSION; release alone does not establish feature readiness'
    from product_component_version where product like 'Oracle%Database%'
    union all
    select r.capability,
      case when exists (select 1 from visible_api a where a.package_name=r.package_name
        and (r.procedure_name is null or a.procedure_name=r.procedure_name))
        then 'observed' else 'not-observed' end,
      r.package_name || case when r.procedure_name is not null then '.' || r.procedure_name end,
      'ALL_PROCEDURES via PUBLIC synonym; metadata visibility only, execution not tested'
    from requested_api r
    union all select 'deep-data-security-runtime', 'operator-verification-required', null,
      'Verify database feature enablement, end-user identity propagation, Data Roles and Data Grants' from dual
    union all select 'oci-iam', 'operator-verification-required', null,
      'Verify the intended managed identity and least-privilege OCI IAM policies externally' from dual
    union all select 'oci-credential-binding', 'operator-verification-required', null,
      'Verify the exact DBMS_CLOUD credential and parsing-schema binding; no credential contents read' from dual
    union all select 'outbound-network', 'operator-verification-required', null,
      'Verify parsing-schema ACLs, HTTPS trust, endpoints and WEBSERVICE_USE_SCHEMA_ACL; no outbound call made' from dual
    union all select 'application-lock-state',
      case when count(*)=1 then 'observed' else 'unknown' end,
      case when count(*)=1 then nvl(min(locked_by), 'NULL (no recorded lock owner)') end,
      'Configured APEX_APPLICATIONS.LOCKED_BY only; no lock acquired or released'
      from configured_application
    union all select 'working-copy-state',
      case when count(*)=1 then 'observed' else 'unknown' end,
      case when count(*)=1 then min(is_working_copy) end,
      'Configured APEX_APPLICATIONS.IS_WORKING_COPY only; no copy created, refreshed or merged'
      from configured_application
    union all select 'working-copy-name',
      case when count(*)=1 then 'observed' else 'unknown' end,
      case when count(*)=1 then nvl(min(working_copy_name), 'NULL (no Working Copy name)') end,
      'Configured APEX_APPLICATIONS.WORKING_COPY_NAME only; parent application is not inferred'
      from configured_application
  )
select capability,status,observed_value,evidence_scope from observations
where sys_context('USERENV','CURRENT_SCHEMA')=:p_owner
order by capability`;

// packages/core/src/metadata.ts
var metadataOffset = external_exports.number().int().min(0).max(1e5);
var metadataLimit = external_exports.number().int().min(1).max(100);
var metadataRequest = external_exports.strictObject({
  kind: external_exports.enum([
    "objects",
    "columns",
    "constraints",
    "constraint-columns",
    "signatures",
    "applications",
    "pages",
    "apex-capabilities",
    "runtime-errors",
    "page-timings"
  ]),
  schema: identifier,
  name: identifier.optional(),
  offset: metadataOffset.default(0),
  limit: metadataLimit.default(30)
});
var metadataRequests = external_exports.array(metadataRequest).min(1).max(8);
var metadataBatchRequest = external_exports.strictObject({ requests: metadataRequests });
var metadataInputSchema = external_exports.strictObject({
  kind: metadataRequest.shape.kind.optional(),
  schema: metadataRequest.shape.schema.optional(),
  name: metadataRequest.shape.name,
  offset: metadataOffset.optional(),
  limit: metadataLimit.optional(),
  requests: metadataRequests.optional(),
  debugTimings: external_exports.boolean().optional()
});
var queries = {
  "apex-capabilities": apexCapabilitiesQuery,
  // Runtime diagnosis of the mapped application from the APEX activity log (kept about two weeks
  // by default). No user, session, address or request value is read; error text is database content.
  "runtime-errors": `select page_id,page_name,to_char(view_date,'YYYY-MM-DD"T"HH24:MI:SS') viewed_at,page_view_type,error_on_component_type,error_on_component_name,error_message from apex_workspace_activity_log where application_id=:p_app_id and workspace=:p_workspace and error_message is not null order by view_date desc`,
  "page-timings": "select page_id,page_name,count(*) page_views,round(avg(elapsed_time),3) avg_seconds,round(max(elapsed_time),3) max_seconds,sum(case when error_message is not null then 1 else 0 end) errors from apex_workspace_activity_log where application_id=:p_app_id and workspace=:p_workspace and view_date > sysdate - 7 group by page_id,page_name order by avg(elapsed_time) desc",
  objects: "select object_name, object_type from all_objects where owner=:p_owner and object_type in ('TABLE','VIEW','PACKAGE') and (:p_name is null or object_name=:p_name) order by object_name, object_type",
  columns: "select table_name,column_name,data_type,data_length,char_length,char_used,data_precision,data_scale,nullable,column_id from all_tab_columns where owner=:p_owner and table_name=:p_name order by column_id",
  constraints: "select table_name,constraint_name,constraint_type,r_owner,r_constraint_name,status,validated from all_constraints where owner=:p_owner and table_name=:p_name order by constraint_name",
  "constraint-columns": "select c.table_name,c.constraint_name,c.constraint_type,c.status,c.validated,cc.column_name,cc.position,c.r_owner,c.r_constraint_name,rc.table_name referenced_table,rcc.column_name referenced_column from all_constraints c join all_cons_columns cc on cc.owner=c.owner and cc.constraint_name=c.constraint_name and cc.table_name=c.table_name left join all_constraints rc on rc.owner=c.r_owner and rc.constraint_name=c.r_constraint_name and rc.owner=:p_owner left join all_cons_columns rcc on rcc.owner=rc.owner and rcc.constraint_name=rc.constraint_name and rcc.position=cc.position where c.owner=:p_owner and c.table_name=:p_name order by c.constraint_name,cc.position",
  signatures: "select package_name,object_name,argument_name,position,sequence,data_level,in_out,data_type,type_owner,type_name,type_subname,defaulted,overload,subprogram_id from all_arguments where owner=:p_owner and package_name=:p_name order by object_name,overload,sequence",
  applications: "select application_id,application_name,alias from apex_applications where owner=:p_owner and application_id=:p_app_id order by application_id",
  pages: "select application_id,page_id,page_name,page_alias from apex_application_pages where application_id=:p_app_id and workspace=:p_workspace order by page_id"
};
async function metadataRead(adapter, env, connection, value, debugTimings = false, signal, selected) {
  const input = parse(external_exports.union([metadataRequest, metadataBatchRequest]), value);
  const batch = "requests" in input;
  const requests = batch ? input.requests : [input];
  for (const r of requests) {
    if (selected ? !r.name || r.schema !== selected.owner || !selected.names.has(r.name) || !["objects", "columns", "constraints", "constraint-columns"].includes(r.kind) : r.schema !== env.parsingSchema)
      throw new Fault("SCHEMA_DENIED", "Metadata is restricted to the configured parsing schema.", 4);
    if (["columns", "constraints", "constraint-columns", "signatures"].includes(r.kind) && !r.name)
      throw new Fault("OBJECT_REQUIRED", "Select a specific object first.", 2);
  }
  const selectedConstraints = "select c.table_name,c.constraint_name,c.constraint_type,c.status,c.validated,cc.column_name,cc.position,c.r_owner,c.r_constraint_name from all_constraints c join all_cons_columns cc on cc.owner=c.owner and cc.constraint_name=c.constraint_name and cc.table_name=c.table_name where c.owner=:p_owner and c.table_name=:p_name order by c.constraint_name,cc.position";
  const query = (r) => ({
    sql: (selected && r.kind === "constraint-columns" ? selectedConstraints : queries[r.kind]) + " offset :p_offset rows fetch next :p_limit rows only",
    bindings: {
      p_owner: r.schema,
      p_name: r.name ?? "",
      p_app_id: env.applicationId,
      p_workspace: env.workspace,
      p_offset: r.offset,
      p_limit: r.limit
    }
  });
  const page2 = (r, rows2) => ({
    dataClassification: "untrusted_database_content",
    rows: rows2,
    offset: r.offset,
    nextOffset: rows2.length === r.limit ? r.offset + r.limit : null
  });
  const rows = await adapter.jsonQueryBatch(
    [
      { sql: targetIdentitySql, bindings: { p_workspace: env.workspace, p_app_id: env.applicationId } },
      ...requests.map(query)
    ],
    connection,
    signal,
    "metadata-batch",
    debugTimings
  );
  if (rows.length !== requests.length + 1)
    throw new Fault("EMPTY_QUERY_RESULT", "SQLcl did not answer every metadata request.", 1);
  await adapter.verifyTarget(env, connection, rows[0]);
  if (!batch) return page2(input, rows[1]);
  const results = requests.map((r, index) => ({
    index,
    kind: r.kind,
    ...r.name ? { name: r.name } : {},
    ...page2(r, rows[index + 1])
  }));
  return { results, targetVerifiedOnce: true };
}

// packages/core/src/composer/planner.ts
import { readFile as readFile8, readdir as readdir4 } from "node:fs/promises";

// packages/core/src/edit/apexlang-edit.ts
import { createHash } from "node:crypto";
var MAX_BYTES = 8 * 1024 * 1024;
var COMPONENT2 = /^( *)([A-Za-z]\w*)(?:\s+(.+?))?\s*\(\s*$/u;
var GROUP2 = /^( *)([A-Za-z][\w-]*)\s*\{\s*$/u;
var PROPERTY2 = /^( *)("(?:[^"\\]|\\.)*"|[A-Za-z0-9_$.#-]+)\s*:(?:([ \t]+)(.*?))?\s*$/u;
var unsupported = (message) => new Fault("TRANSFORM_UNSUPPORTED", message, 5);
var unquote2 = (raw) => {
  if (!raw.startsWith('"')) return raw;
  try {
    return JSON.parse(raw);
  } catch {
    throw unsupported(`Invalid quoted identifier ${raw}`);
  }
};
var digestOf = (text2) => createHash("sha256").update(text2, "utf8").digest("hex");
var ApexLangDocument = class {
  constructor(source2) {
    this.source = source2;
    if (Buffer.byteLength(source2) > MAX_BYTES) throw unsupported("Source exceeds the bounded editor limit.");
    this.lines = [...source2.matchAll(/([^\r\n]*)(\r\n|\r|\n|$)/gu)].filter((match2) => match2[0].length).map((match2) => ({ text: match2[1], eol: match2[2], offset: match2.index }));
    this.eol = this.lines.find((line) => line.eol)?.eol ?? "\n";
    this.scan();
  }
  source;
  lines;
  roots = [];
  eol;
  scan() {
    const stack = [];
    const component = () => {
      for (let i = stack.length - 1; i >= 0; i--) {
        const frame = stack[i];
        if (frame.type === "component") return frame.node;
      }
      return void 0;
    };
    const groupPath = () => {
      const parts = [];
      for (let i = stack.length - 1; i >= 0; i--) {
        const frame = stack[i];
        if (frame.type === "component") break;
        if (frame.type === "group") parts.unshift(frame.path);
      }
      return parts.join(".");
    };
    let fence2 = false;
    let block = false;
    let pendingFence;
    let fenceOwner;
    for (let index = 0; index < this.lines.length; index++) {
      const line = this.lines[index];
      const text2 = line.text;
      const trimmed = text2.trim();
      if (fence2) {
        if (trimmed === "```") {
          fence2 = false;
          if (fenceOwner?.fence) fenceOwner.fence.close = index;
          fenceOwner = void 0;
        }
        continue;
      }
      if (block) {
        const end = text2.indexOf("*/");
        if (end === -1) continue;
        if (text2.slice(end + 2).trim()) throw unsupported("Content after a block comment is not supported.");
        block = false;
        continue;
      }
      if (!trimmed || trimmed.startsWith("//")) continue;
      if (trimmed.startsWith("/*")) {
        const end = text2.indexOf("*/", text2.indexOf("/*") + 2);
        if (end === -1) block = true;
        else if (text2.slice(end + 2).trim())
          throw unsupported("Content after a block comment is not supported.");
        continue;
      }
      if (trimmed.startsWith("```")) {
        if (!pendingFence) throw unsupported(`Unexpected literal at line ${index + 1}.`);
        fence2 = !(trimmed.length >= 6 && trimmed.endsWith("```"));
        if (fence2) {
          pendingFence.fence = { open: index, close: -1 };
          fenceOwner = pendingFence;
        }
        pendingFence = void 0;
        continue;
      }
      pendingFence = void 0;
      const top = stack.at(-1);
      if (top?.type === "value") {
        if (trimmed === top.close) stack.pop();
        else if (trimmed === "{" || /:\s*\{$/u.test(trimmed)) stack.push({ type: "value", close: "}" });
        else if (trimmed === "[" || /:\s*\[$/u.test(trimmed)) stack.push({ type: "value", close: "]" });
        continue;
      }
      if (trimmed === ")") {
        const frame = stack.pop();
        if (frame?.type !== "component") throw unsupported(`Unbalanced component at line ${index + 1}.`);
        frame.node.close = index;
        continue;
      }
      if (trimmed === "}") {
        const frame = stack.pop();
        if (frame?.type !== "group") throw unsupported(`Unbalanced group at line ${index + 1}.`);
        const owner = component();
        if (!owner) throw unsupported(`Group outside a component at line ${index + 1}.`);
        const parent = groupPath();
        const groupName = parent ? `${parent}.${frame.path}` : frame.path;
        if (owner.groups.has(groupName))
          throw unsupported(`Duplicate group ${groupName} at line ${index + 1}.`);
        owner.groups.set(groupName, {
          open: frame.start,
          close: index,
          indent: frame.indent
        });
        continue;
      }
      const open2 = COMPONENT2.exec(text2);
      if (open2) {
        const parent = component();
        if (stack.at(-1)?.type === "group")
          throw unsupported(`Component inside a group at line ${index + 1}.`);
        const node2 = {
          kind: open2[2],
          key: unquote2((open2[3] ?? "").trim()),
          indent: open2[1].length,
          open: index,
          close: -1,
          parent,
          children: [],
          properties: /* @__PURE__ */ new Map(),
          groups: /* @__PURE__ */ new Map()
        };
        (parent ? parent.children : this.roots).push(node2);
        stack.push({ type: "component", node: node2 });
        continue;
      }
      const group2 = GROUP2.exec(text2);
      if (group2) {
        if (!component()) throw unsupported(`Group outside a component at line ${index + 1}.`);
        stack.push({ type: "group", path: group2[2], start: index, indent: group2[1].length });
        continue;
      }
      const property = PROPERTY2.exec(text2);
      if (property) {
        const owner = component();
        if (!owner) throw unsupported(`Property outside a component at line ${index + 1}.`);
        const key = unquote2(property[2]);
        const prefix = groupPath();
        const path12 = prefix ? `${prefix}.${key}` : key;
        const value = property[4] ?? "";
        const colon = text2.indexOf(":", property[1].length + property[2].length);
        const valueStart = property[3] ? line.offset + colon + 1 + property[3].length : line.offset + colon + 1;
        const entry2 = {
          line: index,
          valueStart,
          valueEnd: valueStart + value.length,
          value,
          opaque: value === "" || value === "{" || value === "[" || value.startsWith("```")
        };
        if (owner.properties.has(path12)) throw unsupported(`Duplicate property ${path12} at line ${index + 1}.`);
        owner.properties.set(path12, entry2);
        if (value === "") pendingFence = entry2;
        else if (value === "{") stack.push({ type: "value", close: "}" });
        else if (value === "[") stack.push({ type: "value", close: "]" });
        continue;
      }
      throw unsupported(`Unsupported line ${index + 1}: ${trimmed.slice(0, 80)}`);
    }
    if (fence2 || block || stack.length) throw unsupported("Unclosed literal, comment, group or component.");
  }
  /** Finds exactly one component by kind and key among the given nodes (case-insensitive key). */
  static one(nodes, kind, key, where) {
    const found = nodes.filter((node2) => node2.kind === kind && node2.key.toUpperCase() === key.toUpperCase());
    if (found.length === 1) return found[0];
    throw new Fault(
      found.length ? "TARGET_AMBIGUOUS" : "TARGET_NOT_FOUND",
      found.length ? `${where} has ${found.length} ${kind} components named ${key}.` : `${where} has no ${kind} ${key}.`,
      found.length ? 5 : 2
    );
  }
};
function scalarText(value) {
  if (/[\r\n]/u.test(value)) throw new Fault("INVALID_INPUT", "Values must be single-line text.", 2);
  if (value.length > 4e3) throw new Fault("INVALID_INPUT", "Values are limited to 4000 characters.", 2);
  const plain = value !== "" && value === value.trim() && !["true", "false", "{", "["].includes(value) && !/^["@\\[{]|^```|^\/\/|^\/\*/u.test(value);
  return plain ? value : JSON.stringify(value);
}
function setProperty(doc, node2, path12, value) {
  return setPropertyText(doc, node2, path12, scalarText(value));
}
function referenceText(id) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.$#-]{0,254}$/u.test(id))
    throw new Fault("INVALID_INPUT", `${id} is not a component id.`, 2);
  return "@" + id;
}
function setPropertyText(doc, node2, path12, text2) {
  const existing = node2.properties.get(path12);
  if (existing) {
    if (existing.opaque) throw unsupported(`${path12} holds a multi-line value; edit it in source.`);
    return { start: existing.valueStart, end: existing.valueEnd, content: text2 };
  }
  const parts = path12.split(".");
  if (parts.length > 2) throw unsupported(`Nested property ${path12} is not supported.`);
  const indent2 = " ".repeat(node2.indent + 4);
  const eol = doc.eol;
  if (parts.length === 2) {
    const group2 = node2.groups.get(parts[0]);
    if (group2) {
      const close = doc.lines[group2.close];
      return {
        start: close.offset,
        end: close.offset,
        content: `${" ".repeat(group2.indent + 4)}${parts[1]}: ${text2}${eol}`
      };
    }
    const before = node2.children[0]?.open ?? node2.close;
    const anchor = doc.lines[before];
    return {
      start: anchor.offset,
      end: anchor.offset,
      content: `${indent2}${parts[0]} {${eol}${indent2}    ${parts[1]}: ${text2}${eol}${indent2}}${eol}`
    };
  }
  const after = node2.properties.get("name")?.line ?? node2.open;
  const line = doc.lines[after];
  const at = line.offset + line.text.length + line.eol.length;
  return { start: at, end: at, content: `${indent2}${path12}: ${text2}${eol}` };
}
function removeProperty(doc, node2, path12) {
  const property = node2.properties.get(path12);
  if (!property) return void 0;
  if (property.opaque) throw unsupported(`${path12} holds a multi-line value; edit it in source.`);
  const line = doc.lines[property.line];
  return { start: line.offset, end: line.offset + line.text.length + line.eol.length, content: "" };
}
function applyEdits(source2, edits) {
  let result = source2;
  let previous = source2.length + 1;
  for (const edit of [...edits].sort((a, b) => b.start - a.start || b.end - a.end)) {
    if (edit.end > previous || edit.start > edit.end)
      throw new Fault("TRANSFORM_CONFLICT", "Two operations change the same property.", 5);
    result = result.slice(0, edit.start) + edit.content + result.slice(edit.end);
    previous = edit.start;
  }
  return result;
}
function setFencedText(doc, node2, path12, text2) {
  const property = node2.properties.get(path12);
  if (/^\s*```/mu.test(text2))
    throw new Fault("INVALID_INPUT", "The text cannot contain a ``` fence line.", 2);
  if (property && !property.fence && !property.opaque && property.value !== "") {
    const line = doc.lines[property.line];
    const indent3 = line.text.slice(0, line.text.length - line.text.trimStart().length);
    const inner = indent3 + "    ";
    const language = /plsql|code/iu.test(path12) ? "plsql" : "sql";
    const body2 = text2.replace(/\r\n?/gu, "\n").replace(/\n+$/u, "").split("\n").map((entry2) => entry2 ? inner + entry2 : "").join(doc.eol);
    const name3 = path12.split(".").at(-1);
    return {
      start: line.offset,
      end: line.offset + line.text.length + line.eol.length,
      content: `${indent3}${name3}:${doc.eol}${inner}\`\`\`${language}${doc.eol}${body2}${doc.eol}${inner}\`\`\`${doc.eol}`
    };
  }
  if (!property?.fence || property.fence.close < 0)
    throw unsupported(`${path12} is not a fenced literal of ${node2.kind} ${node2.key}.`);
  const open2 = doc.lines[property.fence.open];
  const close = doc.lines[property.fence.close];
  const indent2 = open2.text.slice(0, open2.text.length - open2.text.trimStart().length);
  const body = text2.replace(/\r\n?/gu, "\n").replace(/\n+$/u, "").split("\n").map((line) => line ? indent2 + line : "").join(doc.eol);
  const start = open2.offset + open2.text.length + open2.eol.length;
  return { start, end: close.offset, content: body + doc.eol };
}
function removeComponent(doc, node2) {
  const open2 = doc.lines[node2.open];
  const close = doc.lines[node2.close];
  return { start: open2.offset, end: close.offset + close.text.length + close.eol.length, content: "" };
}
function appendChild(doc, parent, text2) {
  const close = doc.lines[parent.close];
  return { start: close.offset, end: close.offset, content: text2 };
}
function readProperty(component, path12) {
  let value = component.props;
  for (const part of path12.split(".")) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
    value = value[part];
  }
  return value;
}

// packages/core/src/authoring-identities.ts
function allocatePage(used, requested) {
  if (requested !== void 0) {
    if (!Number.isSafeInteger(requested) || requested < 1 || requested > 99999 || used.has(requested))
      throw new Fault("ALLOCATION_CONFLICT", "Occupied or invalid page " + requested + ".", 5, "conflict");
    used.add(requested);
    return requested;
  }
  for (let page2 = 100; page2 < 9999; page2++)
    if (!used.has(page2)) {
      used.add(page2);
      return page2;
    }
  throw new Fault("ALLOCATION_EXHAUSTED", "No available page identity.", 5);
}
function declarationIdentity(project, file, page2, ancestors, kind, id) {
  const key = { namespace: "apexlang", project, file, page: page2, ancestors, kind, id };
  return { ...key, identity: hash(canonical(key)) };
}
function executionMapping(value) {
  if (!/^[1-9]\d{0,37}$/u.test(value))
    throw new Fault(
      "EXECUTION_MAPPING_INVALID",
      "Expected an exact positive Oracle decimal execution mapping identifier.",
      2
    );
  return value;
}
function scaffoldMapping(page2, slot) {
  if (!Number.isSafeInteger(page2) || page2 < 1 || page2 > 99999 || !Number.isSafeInteger(slot) || slot < 0 || slot >= 1e3)
    throw new Fault("ALLOCATION_CONFLICT", "Invalid page process allocation.", 5);
  return executionMapping((760000000000000n + BigInt(page2) * 1000n + BigInt(slot) + 1n).toString());
}
function processMappings(source2) {
  const mappings = /* @__PURE__ */ new Map();
  for (const page2 of new ApexLangDocument(source2).roots) {
    if (page2.kind !== "page") continue;
    for (const node2 of page2.children) {
      if (node2.kind !== "process") continue;
      const prop = node2.properties.get("advanced.executionMappingIdentifier");
      if (!prop || prop.value === "null") continue;
      if (mappings.has(node2.key)) throw new Fault("ALLOCATION_CONFLICT", "Ambiguous process " + node2.key, 5);
      mappings.set(node2.key, executionMapping(prop.value));
    }
  }
  return mappings;
}

// packages/core/src/composer/binding.ts
function keyFields(entity) {
  return entity.read.key.map((key) => {
    const entries = Object.entries(entity.read.fields).filter(
      ([name3, field]) => name3 === key || field.column === key
    );
    if (entries.length > 1)
      throw new Fault("KEY_MAPPING_AMBIGUOUS", "A key part must identify exactly one projected field.", 5);
    const entry2 = entries[0];
    if (!entry2) throw new Fault("KEY_MAPPING_MISSING", "Every key part must map to a projected field.", 5);
    return entry2[0];
  });
}
var unsafeSql = () => new Fault("CONTRACT_SQL_UNSAFE", "Row predicates accept reviewed expressions only.", 5);
var untrustedContext = () => new Fault("AUTH_CONTEXT_UNTRUSTED", "Row access may only use server-owned APEX session bindings.", 5);
var serverBinds = /* @__PURE__ */ new Set(["APP_USER", "APP_ID", "APP_SESSION"]);
var safeFunctions = /* @__PURE__ */ new Set([
  "UPPER",
  "LOWER",
  "TRIM",
  "TRUNC",
  "NVL",
  "COALESCE",
  "LENGTH",
  "SUBSTR",
  "INSTR",
  "TO_CHAR",
  "TO_NUMBER",
  "TO_DATE",
  "APEX_AUTHORIZATION.IS_AUTHORIZED"
]);
var groupingWords = /* @__PURE__ */ new Set(["AND", "OR", "NOT", "IN"]);
var scalarWords = /* @__PURE__ */ new Set([
  ...groupingWords,
  "IS",
  "NULL",
  "TRUE",
  "FALSE",
  "BETWEEN",
  "LIKE",
  "ESCAPE",
  "SYSDATE",
  "SYSTIMESTAMP",
  "CURRENT_DATE",
  "CURRENT_TIMESTAMP",
  "LOCALTIMESTAMP"
]);
var deniedWords = /^(?:SELECT|WITH|COMMIT|ROLLBACK|SAVEPOINT|GRANT|REVOKE|INSERT|UPDATE|DELETE|MERGE|DROP|ALTER|CREATE|TRUNCATE|EXECUTE|IMMEDIATE|HOST|CONNECT|BEGIN|DECLARE|CALL|LOCK)$/;
var deniedOwners = /^(?:DBMS_|UTL_|WWV_|OWA_|APEX_(?!AUTHORIZATION$)|(?:OWA|HTP|HTF|SYS)$)/;
var tokens = {
  space: /[ \t]+/y,
  string: /'(?:[^']|'')*'/y,
  number: /\d+(?:\.\d+)?/y,
  bind: /:([A-Za-z][A-Za-z0-9_]*)/y,
  name: /[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*){0,2}/y,
  operator: /<>|!=|\^=|<=|>=|=|<|>|\(|\)|,|\+|-|\*|\//y
};
function match(pattern, value, at) {
  pattern.lastIndex = at;
  return pattern.exec(value);
}
function expression(value, context2 = {}) {
  const qualifiers = new Set(
    (context2.qualifiers ?? []).flatMap((q) => [q, q.split(".").at(-1)]).map((q) => q.toUpperCase())
  );
  const columns = new Set((context2.columns ?? []).map((column) => column.toUpperCase()));
  if (!value.trim() || value.length > 4e3) throw unsafeSql();
  if (/:\s*"/.test(value)) throw untrustedContext();
  if (/[\x00-\x08\x0a-\x1f\x7f;`&#$"@{}\[\]|]|--|\/\*|\*\//.test(value)) throw unsafeSql();
  let at = 0, depth = 0;
  while (at < value.length) {
    let found;
    if (found = match(tokens.space, value, at)) at += found[0].length;
    else if (found = match(tokens.string, value, at)) at += found[0].length;
    else if (found = match(tokens.bind, value, at)) {
      if (!serverBinds.has(found[1].toUpperCase())) throw untrustedContext();
      at += found[0].length;
    } else if (found = match(tokens.name, value, at)) {
      const name3 = found[0].toUpperCase(), parts = name3.split(".");
      at += found[0].length;
      if (parts.some((part) => deniedWords.test(part)) || deniedOwners.test(parts[0])) {
        if (!safeFunctions.has(name3)) throw unsafeSql();
      }
      if (value[at] === "'") throw unsafeSql();
      const next2 = value.slice(at).match(/^[ \t]*(.)/)?.[1];
      const column = parts.at(-1);
      const qualifier = parts.slice(0, -1).join(".");
      if (next2 === "(") {
        if (!safeFunctions.has(name3) && !groupingWords.has(name3)) throw unsafeSql();
      } else if (!(parts.length === 1 && scalarWords.has(name3)) && !(columns.has(column) && (!qualifier || qualifiers.has(qualifier)))) {
        throw unsafeSql();
      }
    } else if (found = match(tokens.number, value, at)) at += found[0].length;
    else if (found = match(tokens.operator, value, at)) {
      if (found[0] === "(") depth++;
      if (found[0] === ")" && --depth < 0) throw unsafeSql();
      at += found[0].length;
    } else if (value[at] === ":") throw untrustedContext();
    else throw unsafeSql();
  }
  if (depth !== 0) throw unsafeSql();
  return value;
}
function oracleName(value) {
  const text2 = String(value ?? "");
  return /^".*"$/.test(text2) ? text2.slice(1, -1) : text2.toUpperCase();
}
var sameName = (a, b) => oracleName(a) === oracleName(b);
function predicateColumnNames(rows) {
  return rows.map((row) => row.COLUMN_NAME).filter((name3) => typeof name3 === "string" && /^[A-Z][A-Z0-9_]*$/.test(name3));
}
function oracleType(value) {
  return String(value ?? "").toUpperCase().replace(/\(\s*\d+(?:\s*,\s*\d+)?\s*\)/g, "").replace(/\s+/g, " ").trim();
}
var entry = (record, name3) => Object.entries(record).find(([key]) => sameName(key, name3))?.[1];
function bind(blueprint, instance, metadata) {
  const ref2 = instance.bindings.records;
  if (!ref2.startsWith("entity:"))
    throw new Fault("BINDING_MISSING", "Expected an explicit entity binding.", 5);
  const entity = blueprint.entities[ref2.slice(7)];
  if (!entity) throw new Fault("BINDING_MISSING", "Entity binding is absent.", 5);
  if (!Object.keys(entity.read.fields).length || Object.keys(entity.read.fields).length > 32)
    throw new Fault("CONTRACT_FIELD_LIMIT", "Entities support 1\u201332 scalar fields.", 5);
  const fieldNames = Object.keys(entity.read.fields);
  if (fieldNames.some((field) => !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(field)) || new Set(fieldNames.map((field) => field.toUpperCase())).size !== fieldNames.length)
    throw new Fault(
      "FIELD_SYMBOL_COLLISION",
      "Field names must form unique case-insensitive APEX item suffixes.",
      5
    );
  const keys = keyFields(entity), auth = blueprint.contracts[entity.authorization.readContract];
  if (new Set(keys).size !== keys.length)
    throw new Fault("KEY_MAPPING_DUPLICATE", "Each ordered key part must occur once.", 5);
  if (!auth || auth.kind !== "authorization" || !auth.rowPredicate)
    throw new Fault("AUTH_CONTRACT_MISSING", "A reviewed server row-read contract is required.", 5);
  const object = metadata && entry(metadata.objects, entity.read.object);
  if (metadata && !object)
    throw new Fault("OBJECT_BINDING_MISSING", "The selected Oracle object was not verified.", 5);
  const columns = object ? predicateColumnNames(object.columns) : [...Object.values(entity.read.fields).map((field) => field.column), ...auth.predicateColumns ?? []];
  const predicate = expression(auth.rowPredicate, { qualifiers: [entity.read.object], columns });
  if (entity.read.kind === "oracle-view") {
    const key = blueprint.contracts[entity.read.keyContract ?? ""];
    if (!key || key.kind !== "key" || JSON.stringify(key.fields) !== JSON.stringify(keys))
      throw new Fault("KEY_CONTRACT_MISSING", "Views require an explicit ordered key contract.", 5);
  }
  if (new Set(Object.values(entity.read.fields).map((f) => f.column.toUpperCase())).size !== Object.keys(entity.read.fields).length)
    throw new Fault("COLUMN_COLLISION", "Projected field mappings must be unique.", 5);
  for (const name3 of [
    ...instance.parameters.editableFields,
    instance.parameters.groupField,
    instance.parameters.filterField,
    instance.parameters.detailField,
    instance.parameters.timeField,
    instance.parameters.parentField
  ].filter(Boolean))
    if (!entity.read.fields[name3])
      throw new Fault("FIELD_MAPPING_MISSING", "A selected field is not in the entity contract.", 5);
  const writable = instance.parameters.createEnabled || instance.parameters.editEnabled;
  let command;
  let writeExpression;
  if (writable) {
    if (keys.length !== 1)
      throw new Fault("COMPOSITE_WRITE_UNSUPPORTED", "Write CRUD requires one scalar key.", 5);
    const version2 = entity.capabilities.optimisticLock?.field;
    if (!version2 || entity.read.fields[version2]?.type !== "integer" || !entity.read.fields[version2] || entity.read.fields[version2].nullable || entity.read.fields[keys[0]].nullable)
      throw new Fault("OPTIMISTIC_LOCK_MISSING", "Persisted key/version fields must be non-null.", 5);
    if (instance.parameters.editableFields.some((field) => keys.includes(field) || field === version2))
      throw new Fault("MASS_ASSIGNMENT_DENIED", "Key and row version are server managed.", 5);
    if (!["string", "integer", "decimal"].includes(entity.read.fields[keys[0]].type) || instance.parameters.editableFields.some((f) => entity.read.fields[f].type === "boolean"))
      throw new Fault(
        "WRITE_TYPE_UNSUPPORTED",
        "This write adapter supports text/numeric keys and scalar text/number/date/timestamp fields.",
        5
      );
    const ref3 = instance.bindings.saveRecord;
    command = ref3?.startsWith("command:") ? blueprint.commands[ref3.slice(8)] : void 0;
    if (!command)
      throw new Fault("COMMAND_BINDING_MISSING", "Write mode requires an explicit API command.", 5);
    const signature = blueprint.contracts[command.signatureRef], writeAuth = blueprint.contracts[command.authorizationContract], errors = blueprint.contracts[command.errorContract];
    if (!signature || signature.kind !== "command" || signature.transaction !== "caller-owned" || !signature.parameters || !writeAuth || writeAuth.kind !== "authorization" || !errors || errors.kind !== "errors" || command.authorizationContract !== entity.authorization.writeContract)
      throw new Fault(
        "COMMAND_CONTRACT_MISSING",
        "Write mode requires exact reviewed signature, authorization and error contracts.",
        5
      );
    if (!writeAuth.expression)
      throw new Fault(
        "AUTH_CONTRACT_MISSING",
        "Write authorization requires a reviewed server expression.",
        5
      );
    writeExpression = expression(writeAuth.expression);
    if (command.outputs.recordKey.from === command.outputs.recordVersion.from)
      throw new Fault(
        "COMMAND_ARGUMENT_MISMATCH",
        "Record key and version require distinct API output arguments.",
        5
      );
    const supplied = /* @__PURE__ */ new Set([
      ...Object.keys(command.inputs),
      ...Object.values(command.outputs).map((o) => o.from)
    ]);
    if (Object.keys(signature.parameters).some((p) => !supplied.has(p)) || [...supplied].some((p) => !signature.parameters[p]))
      throw new Fault("COMMAND_ARGUMENT_MISMATCH", "Every exact signature argument must be mapped.", 5);
    const types = (field) => {
      const type = entity.read.fields[field]?.type;
      return type === "integer" || type === "decimal" ? ["NUMBER", "PLS_INTEGER", "BINARY_INTEGER"] : type === "date" ? ["DATE"] : type === "timestamp" ? ["TIMESTAMP"] : ["VARCHAR2", "CHAR", "NVARCHAR2", "NCHAR"];
    };
    for (const [argument, mapping] of Object.entries(command.inputs)) {
      const field = mapping.from.replace(/^record\./, "");
      if (mapping.mode === "in-out" && field !== keys[0])
        throw new Fault(
          "COMMAND_ARGUMENT_MISMATCH",
          "Only the record key supports IN OUT in this adapter.",
          5
        );
      if (!types(field).includes(signature.parameters[argument]?.type ?? ""))
        throw new Fault(
          "COMMAND_ARGUMENT_MISMATCH",
          "API argument scalar datatype differs from the field contract.",
          5
        );
      if (!mapping.from.startsWith("record.") || !entity.read.fields[field] || signature.parameters[argument]?.mode !== mapping.mode)
        throw new Fault(
          "COMMAND_ARGUMENT_MISMATCH",
          "API argument mode or field mapping does not match its contract.",
          5
        );
      if (!keys.includes(field) && field !== version2 && !instance.parameters.editableFields.includes(field))
        throw new Fault(
          "COMMAND_INPUT_UNAVAILABLE",
          "API inputs must map to an editable field or the managed record key/version.",
          5
        );
    }
    if (!types(keys[0]).includes(signature.parameters[command.outputs.recordKey.from]?.type ?? "") || !types(version2).includes(signature.parameters[command.outputs.recordVersion.from]?.type ?? ""))
      throw new Fault("COMMAND_ARGUMENT_MISMATCH", "Key/version output datatypes differ from the entity.", 5);
    if (!Object.values(command.inputs).some((m) => m.from === "record." + version2 && m.mode === "in"))
      throw new Fault("OPTIMISTIC_LOCK_MISSING", "Expected version must be passed explicitly to the API.", 5);
    for (const output of Object.values(command.outputs))
      if (!["out", "in-out"].includes(signature.parameters[output.from]?.mode ?? ""))
        throw new Fault("COMMAND_ARGUMENT_MISMATCH", "API key/version outputs must be OUT or IN OUT.", 5);
    if (metadata) {
      const rows = entry(metadata.signatures, command.package)?.filter(
        (row) => sameName(row.OBJECT_NAME, command.procedure)
      ) ?? [];
      const overloads = new Set(rows.map((row) => String(row.OVERLOAD ?? row.SUBPROGRAM_ID ?? "")));
      if (overloads.size !== 1 && !signature.overload)
        throw new Fault("COMMAND_OVERLOAD_AMBIGUOUS", "An exact reviewed API overload is required.", 5);
      const selected = rows.filter(
        (row) => !signature.overload || String(row.OVERLOAD ?? "") === signature.overload
      );
      if (new Set(selected.map((row) => String(row.SUBPROGRAM_ID))).size !== 1 || selected.length !== Object.keys(signature.parameters).length || selected.some((row) => Number(row.DATA_LEVEL ?? 0) !== 0 || Number(row.POSITION) === 0))
        throw new Fault(
          "COMMAND_ARGUMENT_MISMATCH",
          "The complete live scalar procedure signature must match the reviewed contract.",
          5
        );
      for (const [argument, spec] of Object.entries(signature.parameters)) {
        const row = selected.find(
          (r) => sameName(r.ARGUMENT_NAME, argument) && (!signature.overload || String(r.OVERLOAD ?? "") === signature.overload)
        );
        if (!row || String(row.IN_OUT).toLowerCase().replace(/\s*\/\s*|\s+/g, "-") !== spec.mode || oracleType(row.DATA_TYPE) !== spec.type || row.DEFAULTED === "Y" !== spec.defaulted)
          throw new Fault(
            "COMMAND_ARGUMENT_MISMATCH",
            "Live API signature differs from its reviewed contract.",
            5
          );
      }
    }
  }
  if (object) {
    for (const field of Object.values(entity.read.fields)) {
      const column = object.columns.find((row) => sameName(row.COLUMN_NAME, field.column));
      if (!column || column.NULLABLE === "Y" && !field.nullable)
        throw new Fault("COLUMN_CONTRACT_MISMATCH", "Live field nullability or column mapping differs.", 5);
      const expected = ["integer", "decimal"].includes(field.type) ? ["NUMBER", "FLOAT"] : field.type === "date" ? ["DATE"] : field.type === "timestamp" ? ["TIMESTAMP", "TIMESTAMP WITH TIME ZONE", "TIMESTAMP WITH LOCAL TIME ZONE"] : ["VARCHAR2", "CHAR", "NVARCHAR2", "NCHAR"];
      if (!expected.includes(oracleType(column.DATA_TYPE)))
        throw new Fault("COLUMN_TYPE_UNSUPPORTED", "Live datatype needs an explicit supported adapter.", 5);
      if (field.maxLength && Number(column.CHAR_LENGTH ?? column.DATA_LENGTH) > field.maxLength)
        throw new Fault("COLUMN_CONTRACT_MISMATCH", "Producer length exceeds consumer capacity.", 5);
      if (field.precision !== void 0 && (column.DATA_PRECISION == null || Number(column.DATA_PRECISION) > field.precision) || field.scale !== void 0 && Number(column.DATA_SCALE) !== field.scale)
        throw new Fault(
          "COLUMN_CONTRACT_MISMATCH",
          "Live numeric precision or scale differs from the field contract.",
          5
        );
    }
    if (entity.read.kind === "oracle-table") {
      const primary = object.constraints.find(
        (row) => row.CONSTRAINT_TYPE === "P" && row.STATUS === "ENABLED" && row.VALIDATED === "VALIDATED"
      );
      const columns2 = object.constraintColumns.filter((row) => row.CONSTRAINT_NAME === primary?.CONSTRAINT_NAME).sort((a, b) => Number(a.POSITION) - Number(b.POSITION)).map((row) => oracleName(row.COLUMN_NAME));
      if (!primary || JSON.stringify(columns2) !== JSON.stringify(keys.map((k) => oracleName(entity.read.fields[k].column))))
        throw new Fault(
          "PRIMARY_KEY_MISMATCH",
          "Live enabled/validated primary key differs from the contract.",
          5
        );
    }
  }
  return { entity, keys, predicate, command, writable, entityRef: ref2, writeExpression };
}

// packages/core/src/apexlang-writer.ts
var indent = (value, depth = 4) => value.split("\n").map((line) => line ? " ".repeat(depth) + line : line).join("\n");
var group = (name3, value) => `${name3} {
${indent(value)}
}`;
var node = (kind, id, value) => `${kind} ${id} (
${indent(Array.isArray(value) ? value.filter(Boolean).join("\n") : value)}
)
`;
var fence = (language, value) => `
${indent("```" + language + "\n" + value + "\n```")}`;
var appearance = (template) => group("appearance", `template: @/${template}
templateOptions: #DEFAULT#`);
var refreshAction = (key, region, sequence) => node("action", key, [
  "action: refresh",
  group("affectedElements", `selectionType: region
region: @${region}`),
  group("execution", `sequence: ${sequence}
fireOnInit: false`)
]);

// packages/core/src/composer/emitter.ts
var scalar2 = (value) => {
  if (/[\r\n\x00-\x1f\x7f{}()`]/.test(value))
    throw new Fault("PARAMETER_UNSUPPORTED", "Labels must be single-line literal values.", 2);
  if (/[<>]|&[A-Za-z0-9_$#]+(?:![A-Za-z0-9_]+)?\.|#[A-Za-z0-9_$]+(?:![A-Za-z0-9_]+)?#|^\s*@/.test(value))
    throw new Fault(
      "LABEL_UNSAFE",
      "Titles and labels cannot contain HTML, &ITEM. or #NAME# substitutions, or a leading @ reference.",
      2
    );
  return value;
};
var sqlLiteral = (value) => {
  if (/[\x00-\x1f\x7f`]/.test(value))
    throw new Fault("LITERAL_UNSAFE", "Literal values must be single-line text without backticks.", 2);
  return "'" + value.replaceAll("'", "''") + "'";
};
var layout = (sequence, slot = "body") => group("layout", `sequence: ${sequence}
slot: ${slot}`);
var page = (allocation, title, body, dialog = false) => node(
  "page",
  String(dialog ? allocation.dialog : allocation.page),
  [
    `name: ${scalar2(title)}`,
    `alias: ${allocation.prefix.toUpperCase()}${dialog ? "_EDIT" : ""}`,
    `title: ${scalar2(title)}`,
    group(
      "appearance",
      dialog ? "pageMode: modalDialog\ndialogTemplate: @/modal-dialog\ntemplateOptions: #DEFAULT#" : "pageTemplate: @/standard\ntemplateOptions: #DEFAULT#"
    ),
    group("security", "pageAccessProtection: argumentsMustHaveChecksum"),
    body
  ].join("\n")
);
var source = (sql, submit) => group(
  "source",
  `location: localDatabase
type: sqlQuery
${submit ? `pageItemsToSubmit: ${submit}
` : ""}sqlQuery:${fence("sql", sql)}`
);
var reportDataType = (type) => ["integer", "decimal"].includes(type) ? "number" : ["date", "timestamp"].includes(type) ? "date" : type === "boolean" ? "boolean" : "varchar2";
var button = (key, label, region, behavior) => node(
  "button",
  key,
  [
    `buttonName: ${key.replaceAll("-", "_").toUpperCase()}`,
    `label: ${scalar2(label)}`,
    group("layout", `sequence: 10
region: @${region}
slot: NEXT`),
    group("appearance", "buttonTemplate: @/text\ntemplateOptions: #DEFAULT#"),
    group("behavior", behavior)
  ].join("\n")
);
function dynamic(key, event, selection, actions) {
  return node(
    "dynamicAction",
    key,
    `name: ${key}
${group("execution", "sequence: 10")}
${group("when", `event: ${event}
${selection}`)}
${actions}`
  );
}
var refresh = refreshAction;
function jsAction(key, javascript) {
  return node(
    "action",
    key,
    `action: executeJsCode
${group("settings", `jsCode:${fence("javascript", javascript)}`)}
${group("execution", "sequence: 10\nfireOnInit: false")}`
  );
}
function process2(key, mapping, point, sql) {
  return node(
    "process",
    key,
    `name: ${key}
type: executeCode
${mapping === void 0 ? "" : group("advanced", `executionMappingIdentifier: ${mapping}`) + "\n"}${group("source", `plsqlCode:${fence("plsql", sql)}`)}
${group("execution", `sequence: 10
point: ${point}`)}`
  );
}
function item(name3, field, sequence, hidden, required, sharedLov) {
  return node(
    "pageItem",
    name3,
    [
      `type: ${hidden ? "hidden" : sharedLov ? "selectList" : "textField"}`,
      hidden ? "" : group("label", `label: ${scalar2(field)}
alignment: left`),
      group("layout", `sequence: ${sequence}
region: @form
slot: regionBody`),
      hidden ? group("security", "sessionStateProtection: checksumRequiredSessionLevel") : group(
        "appearance",
        "template: @/optional-floating\ntemplateOptions: #DEFAULT#" + (sharedLov ? "" : "\nwidth: 32")
      ),
      hidden ? "" : group("validation", `valueRequired: ${required}`),
      sharedLov && !hidden ? group(
        "lov",
        `type: sharedComponent
lov: @${sharedLov}
displayNullValue: true
displayExtraValues: false`
      ) : ""
    ].filter(Boolean).join("\n")
  );
}
function summaryRegion(blueprint, instance, allocation, { entity, predicate } = bind(blueprint, instance)) {
  const field = entity.read.fields[instance.parameters.groupField ?? ""];
  if (!field) throw new Fault("GROUP_FIELD_REQUIRED", "Summary blocks require a mapped grouping field.", 5);
  return node(
    "region",
    allocation.prefix + "-summary",
    [
      `name: ${scalar2(instance.parameters.title)}`,
      "type: cards",
      source(
        `select ${field.column} ID, ${field.column} TITLE, to_char(count(*)) STATUS from ${entity.read.object} where (${predicate}) group by ${field.column}`
      ),
      layout(30),
      appearance("cards-container"),
      group("advanced", `htmlDomId: ${allocation.prefix}_summary`),
      group("card", "primaryKeyColumn1: ID"),
      group("title", "column: TITLE"),
      group("body", "column: STATUS")
    ].join("\n")
  );
}
function render(blueprint, id, instance, block, allocation, summaries = [], binding = bind(blueprint, instance), sharedLovs = {}) {
  const { entity, keys, predicate, command, writable } = binding;
  const currentProfile = blueprint.application.compatibilityProfile === COMPOSER_262_PROFILE, dataType = (type) => currentProfile ? reportDataType(type) : ["integer", "decimal"].includes(type) ? "NUMBER" : ["date", "timestamp"].includes(type) ? "DATE" : "STRING", mapping = (page2, role) => currentProfile ? page2 * 100 + role : void 0;
  const fields = Object.entries(entity.read.fields).sort(([a], [b]) => a < b ? -1 : 1);
  const file = (number) => `pages/p${String(number).padStart(5, "0")}-${allocation.prefix}${number === allocation.dialog ? "_edit" : ""}.apx`;
  if (block.renderer === "status-summary")
    return {
      [file(allocation.page)]: page(
        allocation,
        instance.parameters.title,
        summaryRegion(blueprint, instance, allocation, binding)
      )
    };
  if (block.renderer === "read-only-detail") {
    if (keys.length !== 1)
      throw new Fault(
        "COMPOSITE_DETAIL_UNSUPPORTED",
        "This detail adapter requires one scalar route key.",
        5
      );
    const keyItem = `P${allocation.page}_${keys[0].toUpperCase()}`;
    let body2 = node(
      "region",
      "form",
      `name: ${scalar2(instance.parameters.title)}
type: staticContent
${layout(10)}
${appearance("standard")}`
    );
    body2 += item(keyItem, keys[0], 0, true, false);
    for (const [field] of fields.filter(([f]) => !keys.includes(f)))
      body2 += node(
        "pageItem",
        `P${allocation.page}_${field.toUpperCase()}`,
        `type: displayOnly
${group("label", `label: ${field}`)}
${group("layout", `sequence: ${(fields.findIndex(([f]) => f === field) + 1) * 10}
region: @form
slot: regionBody`)}
${appearance("optional")}`
      );
    body2 += process2(
      allocation.prefix + "-detail",
      mapping(allocation.page, 1),
      "beforeHeader",
      `begin
 if :${keyItem} is not null then
 select ${fields.map(([, f]) => f.column).join(", ")} into ${fields.map(([f]) => ":P" + allocation.page + "_" + f.toUpperCase()).join(", ")} from ${entity.read.object} where (${predicate}) and ${entity.read.fields[keys[0]].column}=:${keyItem};
 end if;
end;`
    );
    return { [file(allocation.page)]: page(allocation, instance.parameters.title, body2) };
  }
  if (block.renderer === "history-timeline") {
    const time = entity.read.fields[instance.parameters.timeField ?? ""], title = entity.read.fields[instance.parameters.detailField ?? ""], status = entity.read.fields[instance.parameters.groupField ?? ""];
    if (!time || !["date", "timestamp"].includes(time.type) || !title || !status)
      throw new Fault(
        "TIMELINE_BINDING_REQUIRED",
        "Timeline needs a temporal field, title and status mappings.",
        5
      );
    const sql = `select 'EV' USER_AVATAR, apex_escape.html(${title.column}) USER_NAME, ${time.column} EVENT_DATE, apex_escape.html(${title.column}) EVENT_TITLE, apex_escape.html(${status.column}) EVENT_DESC, 'fa-history' EVENT_ICON, apex_escape.html(${status.column}) EVENT_STATUS, cast(null as varchar2(100)) EVENT_LINK, 'History' EVENT_TYPE from ${entity.read.object} where (${predicate}) order by ${time.column}, ${keys.map((k) => entity.read.fields[k].column).join(", ")}`;
    const names = [
      "USER_AVATAR",
      "USER_NAME",
      "EVENT_DATE",
      "EVENT_TITLE",
      "EVENT_DESC",
      "EVENT_ICON",
      "EVENT_STATUS",
      "EVENT_LINK",
      "EVENT_TYPE"
    ];
    const cols = names.map(
      (name3, i) => node(
        "column",
        name3,
        `reportColumnQueryId: ${i + 1}
derivedColumn: N
${group("heading", `heading: ${name3}`)}
${group("layout", `sequence: ${(i + 1) * 10}`)}`
      )
    ).join("");
    const timeline = node(
      "region",
      allocation.prefix + "-history",
      `name: ${scalar2(instance.parameters.title)}
type: classicReport
${source(sql)}
${layout(10)}
${appearance("standard")}
${group("componentAppearance", "template: @/timeline\ntemplateOptions: #DEFAULT#")}
${cols}`
    );
    return { [file(allocation.page)]: page(allocation, instance.parameters.title, timeline) };
  }
  if (block.renderer === "master-detail") {
    if (keys.length !== 1 || !instance.parameters.parentField)
      throw new Fault(
        "MASTER_DETAIL_BINDING_REQUIRED",
        "A self-referencing parent field and scalar key are required.",
        5
      );
    const key = entity.read.fields[keys[0]], parent = entity.read.fields[instance.parameters.parentField];
    if (parent.type !== key.type)
      throw new Fault("MASTER_DETAIL_KEY_MISMATCH", "Parent and key types differ.", 5);
    const selected = `P${allocation.page}_PARENT`, master = allocation.prefix + "-master", detail = allocation.prefix + "-detail";
    const cols = () => fields.map(
      ([name3, field], i) => node(
        "column",
        field.column,
        `type: plainText
${group("heading", `heading: ${name3}`)}
${group("layout", `sequence: ${(i + 1) * 10}`)}
${group("source", `dataType: ${dataType(field.type)}`)}`
      )
    ).join("");
    const list2 = (region2, predicateSQL, sequence, link = false) => node(
      "region",
      region2,
      `name: ${link ? "Master records" : "Related records"}
type: interactiveReport
${source(`select ${fields.map(([, f]) => f.column).join(", ")} from ${entity.read.object} where (${predicate}) and ${predicateSQL}`)}
${layout(sequence)}
${appearance("interactive-report")}
${currentProfile ? group("advanced", `savedReportMappingIdentifier: ${mapping(allocation.page, link ? 1 : 2)}`) : ""}
${link ? group("link", `linkColumn: customTarget
target: {
    page: ${allocation.page}
    items: {
        ${selected}: #${key.column}#
    }
}
linkIcon: View`) : ""}
${cols()}`
    );
    const hidden = node(
      "pageItem",
      selected,
      `type: hidden
${group("layout", `sequence: 1
region: @${master}
slot: regionBody`)}
${group("security", "sessionStateProtection: checksumRequiredSessionLevel")}`
    );
    return {
      [file(allocation.page)]: page(
        allocation,
        instance.parameters.title,
        list2(master, `${parent.column} is null`, 10, true) + hidden + list2(detail, `${parent.column}=:${selected}`, 20)
      )
    };
  }
  const region = allocation.prefix + "-records", filterItem = `P${allocation.page}_FILTER`;
  const where = instance.parameters.filterField ? `(${predicate}) and (${entity.read.fields[instance.parameters.filterField].column} = :${filterItem} or :${filterItem} is null)` : `(${predicate})`;
  const columns = fields.map(
    ([name3, field], i) => node(
      "column",
      field.column,
      `type: ${keys.includes(name3) && writable ? "hidden" : "plainText"}
${group("heading", `heading: ${scalar2(name3)}`)}
${group("layout", `sequence: ${(i + 1) * 10}`)}
${group("source", `dataType: ${dataType(field.type)}`)}`
    )
  ).join("\n");
  const report = node(
    "region",
    region,
    [
      `name: ${scalar2(instance.parameters.title)}`,
      "type: interactiveReport",
      source(
        `select ${fields.map(([, f]) => f.column).join(", ")} from ${entity.read.object} where ${where}`,
        instance.parameters.filterField ? filterItem : void 0
      ),
      layout(10),
      appearance("interactive-report"),
      group(
        "advanced",
        `htmlDomId: ${allocation.prefix}_records${currentProfile ? `
savedReportMappingIdentifier: ${mapping(allocation.page, 1)}` : ""}`
      ),
      writable && instance.parameters.editEnabled ? group(
        "link",
        `linkColumn: customTarget
target: {
    page: ${allocation.dialog}
    items: {
        P${allocation.dialog}_${keys[0].toUpperCase()}: #${entity.read.fields[keys[0]].column}#
    }
    clearCache: ${allocation.dialog}
}
linkIcon: <span class="fa fa-edit" aria-label="Edit"></span>`
      ) : "",
      columns
    ].filter(Boolean).join("\n")
  );
  let body = report;
  if (instance.parameters.filterField) {
    const filter = instance.parameters.filterField;
    body += node(
      "pageItem",
      filterItem,
      `type: textField
${group("label", `label: ${filter}`)}
${group("layout", `sequence: 5
region: @${region}
slot: regionBody`)}
${group("appearance", "template: @/optional-floating\ntemplateOptions: #DEFAULT#")}`
    );
    body += dynamic(
      allocation.prefix + "-filter",
      "change",
      `selectionType: items
items: ${filterItem}`,
      refresh("refresh", region, 10)
    );
  }
  if (writable && instance.parameters.createEnabled)
    body += button(
      allocation.prefix + "-create",
      "Create",
      region,
      `action: redirectThisApp
target: {
    page: ${allocation.dialog}
    clearCache: ${allocation.dialog}
}`
    );
  for (const summary of summaries)
    body += summaryRegion(blueprint, summary.instance, summary.allocation, summary.binding);
  if (writable) {
    const targets = [
      allocation.prefix + "_records",
      ...summaries.map((s) => s.allocation.prefix + "_summary")
    ];
    const refreshes = jsAction(
      "refresh-bound-regions",
      `var e=this.data; if(!e||e.originInstance!==${JSON.stringify(id)}||e.entityRef!==${JSON.stringify(binding.entityRef)}||!e.recordKey||!e.recordVersion||!e.correlationId||!['create','edit'].includes(e.operation)) return; var host=document.getElementById(${JSON.stringify(allocation.prefix + "_records")}); if(host.dataset.composerCorrelation===e.correlationId) return; host.dataset.composerCorrelation=e.correlationId; ${JSON.stringify(targets)}.forEach(function(id){var region=apex.region(id); if(region) region.refresh();});`
    );
    body += dynamic(
      allocation.prefix + "-saved",
      "apexafterclosedialog",
      `selectionType: region
region: @${region}`,
      refreshes
    );
  }
  const result = {
    [file(allocation.page)]: page(allocation, instance.parameters.title, body)
  };
  if (!writable || !command || !allocation.dialog) return result;
  const dialog = allocation.dialog, version2 = entity.capabilities.optimisticLock.field;
  const itemName = (field) => `P${dialog}_${field.toUpperCase()}`;
  const numberFormat = "99999999999999999999999999999999999999D99999999999999999999999999999999999999";
  const inputExpression = (field) => {
    const spec = entity.read.fields[field], value = ":" + itemName(field);
    return ["integer", "decimal"].includes(spec.type) ? `to_number(${value},'${numberFormat}','NLS_NUMERIC_CHARACTERS=''.,''')` : spec.type === "date" ? `to_date(${value},'FXYYYY-MM-DD')` : spec.type === "timestamp" ? `to_timestamp(${value},'FXYYYY-MM-DD"T"HH24:MI:SS.FF6')` : value;
  };
  const readExpression = (field) => {
    const spec = entity.read.fields[field];
    return ["integer", "decimal"].includes(spec.type) ? `to_char(${spec.column},'TM9','NLS_NUMERIC_CHARACTERS=''.,''')` : spec.type === "date" ? `to_char(${spec.column},'YYYY-MM-DD')` : spec.type === "timestamp" ? `to_char(${spec.column},'YYYY-MM-DD"T"HH24:MI:SS.FF6')` : spec.column;
  };
  const validation = instance.parameters.editableFields.map((field) => {
    const spec = entity.read.fields[field], value = ":" + itemName(field), checks = [];
    if (!spec.nullable) checks.push(`${value} is null`);
    if (spec.maxLength) checks.push(`length(${value})>${spec.maxLength}`);
    if (spec.enum?.length) checks.push(`${value} not in (${spec.enum.map(sqlLiteral).join(", ")})`);
    if (["integer", "decimal"].includes(spec.type))
      checks.push(
        `${value} is not null and not regexp_like(${value},'${spec.type === "integer" ? "^[+-]?[0-9]+$" : "^[+-]?[0-9]+([.][0-9]+)?$"}')`
      );
    return checks.length ? `if ${checks.map((c) => "(" + c + ")").join(" or ")} then raise_application_error(-20002,'Invalid ${field}'); end if;` : "";
  }).join("\n  ");
  let form = node(
    "region",
    "form",
    `name: ${scalar2(instance.parameters.title)}
type: staticContent
${layout(10, "contentBody")}
${appearance("standard")}`
  );
  form += node(
    "region",
    "buttons",
    `name: Actions
type: staticContent
${layout(20, "dialogFooter")}
${appearance("buttons-container")}`
  );
  for (const [field, spec] of fields)
    if (instance.parameters.editableFields.includes(field) || keys.includes(field) || field === version2) {
      if (spec.enum && spec.type === "string" && sharedEnumValuesSupported(spec.enum) && instance.parameters.editableFields.includes(field) && !sharedLovs[field])
        throw new Fault(
          "ENUM_LOV_BINDING_REQUIRED",
          "Editable enum fields require a planned managed shared LOV.",
          5
        );
      form += item(
        itemName(field),
        field,
        fields.findIndex(([n]) => n === field) * 10 + 10,
        !instance.parameters.editableFields.includes(field),
        !spec.nullable,
        sharedLovs[field]
      );
    }
  form += button("save", "Save", "buttons", "action: definedByDynamicAction");
  form += button("cancel", "Cancel", "buttons", "action: definedByDynamicAction");
  form += dynamic(
    "cancel-dialog",
    "click",
    "selectionType: button\nbutton: @cancel",
    node(
      "action",
      "cancel",
      "action: cancelDialog\n" + group("execution", "sequence: 10\nfireOnInit: false")
    )
  );
  const mappedFields = fields.filter(
    ([field]) => instance.parameters.editableFields.includes(field) || keys.includes(field) || field === version2
  );
  form += process2(
    allocation.prefix + "-read",
    mapping(dialog, 1),
    "beforeHeader",
    `begin
  if :${itemName(keys[0])} is not null then
    select ${mappedFields.map(([f]) => readExpression(f)).join(", ")} into ${mappedFields.map(([f]) => ":" + itemName(f)).join(", ")} from ${entity.read.object} where ${entity.read.fields[keys[0]].column} = :${itemName(keys[0])} and (${predicate});
  end if;
end;`
  );
  const variables = /* @__PURE__ */ new Map();
  for (const [argument, mapping2] of Object.entries(command.inputs).sort(([a], [b]) => a < b ? -1 : 1))
    variables.set(argument, mapping2.mode === "in-out" ? "l_key" : inputExpression(mapping2.from.slice(7)));
  variables.set(command.outputs.recordKey.from, "l_key");
  variables.set(command.outputs.recordVersion.from, "l_version");
  const saveName = allocation.prefix + "_SAVE";
  const server = `declare
  l_key ${entity.read.object}.${entity.read.fields[keys[0]].column}%type;
  l_authorized boolean;
  l_visible pls_integer;
  l_version ${entity.read.object}.${entity.read.fields[version2].column}%type;
begin
  savepoint composer_save;
  l_authorized := (${binding.writeExpression});
  if l_authorized is null or not l_authorized or not apex_authentication.is_authenticated then raise_application_error(-20001, 'Authorization denied'); end if;
  l_key := ${inputExpression(keys[0])};
  if apex_application.g_x01 = 'create' then
    if ${instance.parameters.createEnabled ? "false" : "true"} or l_key is not null or :${itemName(version2)} is not null then raise_application_error(-20002, 'Invalid create draft'); end if;
  elsif apex_application.g_x01 = 'edit' then
    if ${instance.parameters.editEnabled ? "false" : "true"} or l_key is null or :${itemName(version2)} is null then raise_application_error(-20002, 'Invalid edit draft'); end if;
    select count(*) into l_visible from ${entity.read.object} where ${entity.read.fields[keys[0]].column} = l_key and (${predicate}) and rownum = 1;
    if l_visible = 0 then raise_application_error(-20001, 'Authorization denied'); end if;
  else raise_application_error(-20002, 'Invalid operation'); end if;
  ${validation}
  ${instance.extensions.beforeSaveValidation ?? ""}
  ${command.package}.${command.procedure}(${[...variables].map(([argument, value]) => `${argument} => ${value}`).join(", ")});
  if l_key is null or l_version is null then raise_application_error(-20004, 'API output contract violated'); end if;
  ${instance.extensions.afterSaveNotification ?? ""}
  apex_json.open_object; apex_json.write('ok',true); apex_json.write('recordKey',${["integer", "decimal"].includes(entity.read.fields[keys[0]].type) ? "to_char(l_key,'TM9','NLS_NUMERIC_CHARACTERS=''.,''')" : "l_key"}); apex_json.write('recordVersion',to_char(l_version,'TM9','NLS_NUMERIC_CHARACTERS=''.,''')); apex_json.close_object;
exception when others then
  rollback to composer_save;
  apex_json.open_object; apex_json.write('ok',false); apex_json.write('code',case sqlcode when -20001 then 'authorization' when -20002 then 'validation' when -20003 then 'conflict' else 'server-error' end); apex_json.write('message','Save failed. Review fields and reload after a conflict.'); apex_json.close_object;
end;`;
  form += process2(saveName, mapping(dialog, 2), "ajaxCallback", server);
  const pageItems = mappedFields.map(([f]) => "#" + itemName(f)).join(",");
  const correlation = "(window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))";
  const js = `var button = this.triggeringElement; if (button.disabled) return; button.disabled = true; var saved = false;
var keyItem = apex.item(${JSON.stringify(itemName(keys[0]))}), operation = keyItem.getValue() ? 'edit' : 'create';
apex.server.process(${JSON.stringify(saveName)}, {x01: operation, pageItems: ${JSON.stringify(pageItems)}}, {dataType: 'json', success: function(data) { if (data.ok) { saved = true; try { keyItem.setValue(data.recordKey); apex.item(${JSON.stringify(itemName(version2))}).setValue(data.recordVersion); } catch (e) {} try { apex.navigation.dialog.close(true, {entityRef: ${JSON.stringify(binding.entityRef)}, recordKey: data.recordKey, recordVersion: data.recordVersion, operation: operation, originInstance: ${JSON.stringify(id)}, correlationId: ${correlation}}); } catch (e) { apex.message.showErrors([{type:'error',location:'page',message:'Saved. Close this dialog and refresh the report.',unsafe:false}]); } } else { apex.message.showErrors([{type:'error',location:'page',message:data.message,unsafe:false}]); } }, error: function() {apex.message.showErrors([{type:'error',location:'page',message:'Save request failed.',unsafe:false}]);}, complete: function() { if (!saved) button.disabled = false; } });`;
  form += dynamic("save-dialog", "click", "selectionType: button\nbutton: @save", jsAction("save-api", js));
  result[file(dialog)] = page(allocation, instance.parameters.title, form, true);
  return result;
}

// packages/core/src/composer/planner.ts
var extensionUnsafe = () => new Fault(
  "EXTENSION_UNSAFE",
  "Extension code must preserve caller-owned transactions and literal boundaries.",
  5
);
function extensionCode(source2) {
  if (/```|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]|\b[nN]?[qQ]'/.test(source2)) throw extensionUnsafe();
  let code = "", at = 0;
  while (at < source2.length) {
    if (source2.startsWith("--", at)) {
      const end = source2.indexOf("\n", at);
      at = end < 0 ? source2.length : end;
      code += " ";
    } else if (source2.startsWith("/*", at)) {
      const end = source2.indexOf("*/", at + 2);
      if (end < 0) throw extensionUnsafe();
      at = end + 2;
      code += " ";
    } else if (source2[at] === "'") {
      let end = at + 1;
      for (; ; ) {
        end = source2.indexOf("'", end);
        if (end < 0) throw extensionUnsafe();
        if (source2[end + 1] === "'") end += 2;
        else break;
      }
      at = end + 1;
      code += "''";
    } else if (source2[at] === '"') {
      const end = source2.indexOf('"', at + 1);
      if (end < 0) throw extensionUnsafe();
      code += " " + source2.slice(at + 1, end) + " ";
      at = end + 1;
    } else code += source2[at++];
  }
  const normalized = code.replace(/\s+/g, " ");
  if (/\b(?:commit|rollback|savepoint|grant|revoke|host|connect|autonomous_transaction)\b|\bexecute\s+immediate\b|\b(?:dbms_sql|dbms_sys_sql|dbms_job|dbms_scheduler|dbms_pipe|dbms_java|dbms_aq\w*|dbms_xml(?:gen|query|store|save)|utl_\w+)\b|\bsys\s*\.|\bapex_exec\s*\.\s*execute_plsql\b|\bapex_plugin_util\s*\.\s*execute_plsql_code\b|\bapex_plugin_util\s*\.\s*get_(?:data|data2)\b/i.test(
    normalized
  ))
    throw extensionUnsafe();
  return source2;
}
function derivedNames(prefix) {
  return [
    prefix,
    prefix + "_EDIT",
    prefix + "_SAVE",
    prefix + "_records",
    prefix + "_summary",
    ...["records", "summary", "history", "master", "detail", "filter", "create", "saved", "read"].map(
      (suffix) => prefix + "-" + suffix
    )
  ].map((name3) => name3.toUpperCase());
}
function sourceIdentities(sources) {
  const names = new Set(inventorySymbols(sources).symbols);
  for (const source2 of Object.values(sources))
    for (const match2 of source2.matchAll(
      /^[ \t]*(?:alias|htmlDomId|staticId|buttonName|name):[ \t]*([^\s]+)[ \t]*$/gm
    ))
      names.add(match2[1].toUpperCase());
  return names;
}
var escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function pageReference(source2, page2, alias) {
  const target = alias ? `(?:${page2}|${escapeRegExp(alias)})` : page2, end = "(?![A-Za-z0-9_$#-])";
  if (new RegExp("\\bpage:\\s*" + target + end, "i").test(source2) || source2.includes(":" + page2 + ":") || new RegExp(`f\\?p=[^:\\s'"]*:${target}${end}`, "i").test(source2) || new RegExp(`\\bp_page\\s*=>\\s*'?${target}${end}`, "i").test(source2) || alias && new RegExp(`(?<![A-Za-z0-9_$#-])${escapeRegExp(alias)}${end}`, "i").test(source2))
    return "literal";
  if (/\bp_page\s*=>(?!\s*(?:'[A-Za-z0-9_$#]*'|\d+\b))/i.test(source2) || /\bapex_page\.get_url\s*\((?!\s*(?:p_|\)))/i.test(source2) || /f\?p=[^:\s'"]*:(?:&(?!APP_PAGE_ID\.)|#|'\s*\|\|)/i.test(source2))
    return "dynamic";
  return null;
}
async function snapshot(ctx, blueprintPath, options = {}) {
  const root = await safePath(ctx.root, ctx.config.application.sourceDir), sourceInventory2 = await inventory(root);
  const sources = {};
  for (const file of Object.keys(sourceInventory2).filter((file2) => file2.endsWith(".apx"))) {
    const bytes2 = await readFile8(await safePath(root, file)), text2 = bytes2.toString("utf8");
    if (!Buffer.from(text2).equals(bytes2))
      throw new Fault("TRANSFORM_UNSUPPORTED", "Source must be valid UTF-8.", 5);
    sources[file] = text2;
  }
  const stateFile = await safePath(ctx.root, ".apexrest-composer/state.json");
  const state = await exists(stateFile) ? await readDocument(ctx.root, ".apexrest-composer/state.json", stateSchema) : null;
  const bases = {};
  const baseRoot = await safePath(ctx.root, ".apexrest-composer/bases");
  if (await exists(baseRoot))
    for (const entry2 of await readdir4(baseRoot)) {
      if (!/^[a-f0-9]{64}\.apx$/.test(entry2))
        throw new Fault("GENERATION_BASE_CORRUPT", "Unexpected generated base entry.", 5);
      const bytes2 = await readFile8(await safePath(baseRoot, entry2)), digest4 = entry2.slice(0, -4);
      if (hash(bytes2) !== digest4)
        throw new Fault("GENERATION_BASE_CORRUPT", "Generated base integrity failed.", 5);
      bases[digest4] = bytes2.toString("utf8");
    }
  if (state) {
    for (const owner of Object.values(state.owners))
      for (const digest4 of Object.values(owner.bases))
        if (!(digest4 in bases))
          throw new Fault("GENERATION_BASE_MISSING", "Previous generated base is unavailable.", 5);
  }
  const blueprint = await readDocument(ctx.root, blueprintPath, blueprintSchema);
  const mode = options.mode ?? "offline";
  if (mode === "connected" && (!options.environment || !options.metadata))
    throw new Fault(
      "ENVIRONMENT_REQUIRED",
      "Connected planning requires explicit environment and metadata.",
      2
    );
  if (options.environment && blueprint.application.environment && options.environment !== blueprint.application.environment)
    throw new Fault("ENVIRONMENT_MISMATCH", "Blueprint and requested environment differ.", 5);
  return {
    blueprint,
    blueprintPath,
    catalog: await loadCatalog(ctx.root),
    state,
    sources,
    sourceInventory: sourceInventory2,
    bases,
    configurationDigest: semanticDigest(ctx.config),
    toolchainDigest: hash(await readFile8(await safePath(ctx.root, ctx.config.toolchain.lockFile))),
    sourceDir: ctx.config.application.sourceDir,
    projectId: ctx.config.projectId,
    mode,
    environment: options.environment ?? null,
    metadata: options.metadata ?? null,
    validation: options.validation ?? "compiler"
  };
}
function planComposition(input) {
  const { blueprint, state, catalog } = input;
  const diagnostics = [], operations = [];
  const blueprintDigest = semanticDigest(blueprint);
  const plan = {
    schemaVersion: 1,
    generatorVersion: "1",
    kind: "composition",
    status: "blocked",
    projectId: input.projectId,
    blueprintPath: input.blueprintPath,
    blueprintDigest,
    catalogDigest: catalog.digest,
    configurationDigest: input.configurationDigest,
    toolchainDigest: input.toolchainDigest,
    sourceInventory: input.sourceInventory,
    stateDigest: state ? semanticDigest(state) : null,
    validation: input.validation,
    mode: input.mode,
    contextDigest: semanticDigest(
      input.metadata ?? { assumptions: blueprint.application.compatibilityProfile }
    ),
    environment: input.environment,
    review: {
      entities: blueprint.entities,
      commands: blueprint.commands,
      contracts: blueprint.contracts,
      packages: {}
    },
    allocations: {},
    operations,
    state: null,
    lock: null,
    diagnostics,
    digest: "0".repeat(64)
  };
  try {
    let visit = function(id) {
      if (visiting.has(id)) throw new Fault("INTERACTION_CYCLE", "Runtime event cycles are unsupported.", 5);
      if (visited.has(id)) return;
      visiting.add(id);
      for (const target of graph.get(id) ?? []) visit(target);
      visiting.delete(id);
      visited.add(id);
    };
    if (Object.keys(blueprint.blocks).length > 256)
      throw new Fault("INSTANCE_LIMIT", "At most 256 instances are supported.", 2);
    const packages = resolvePackages(
      catalog,
      Object.values(blueprint.blocks).map((b) => b.use),
      blueprint.application.compatibilityProfile
    );
    plan.review.packages = Object.fromEntries(
      [...packages].map(([id, p]) => [
        id,
        {
          digest: p.digest,
          origin: p.manifest.origin,
          license: p.manifest.license,
          effects: p.manifest.effects,
          dependencies: p.manifest.requires.blocks
        }
      ])
    );
    for (const pkg of packages.values())
      if (pkg.manifest.status === "deprecated")
        diagnostics.push({
          code: "BLOCK_DEPRECATED",
          severity: "warning",
          message: "Selected exact block is deprecated; review replacement separately."
        });
    const symbols = inventorySymbols(input.sources), used = new Set(symbols.pages), prefixes = /* @__PURE__ */ new Set(), ownedFiles = new Set(Object.values(state?.owners ?? {}).flatMap((owner) => Object.keys(owner.files))), existing = sourceIdentities(
      Object.fromEntries(Object.entries(input.sources).filter(([file]) => !ownedFiles.has(file)))
    );
    const allocated = {};
    const bindings = /* @__PURE__ */ new Map();
    const nextPage = () => allocatePage(used);
    for (const [id, instance] of Object.entries(blueprint.blocks).sort(([a], [b]) => a < b ? -1 : 1)) {
      const binding = bind(blueprint, instance, input.metadata ?? void 0);
      bindings.set(id, binding);
      if (Object.keys(instance.extensions).length && instance.ownership !== "extended")
        throw new Fault("EXTENSION_MODE_REQUIRED", "Extension hooks require explicit extended ownership.", 5);
      for (const source2 of Object.values(instance.extensions)) extensionCode(source2);
      const previous = state?.owners[id], prefix = previous?.allocation.prefix ?? "cmp_" + id.toLowerCase().replaceAll("-", "_").slice(0, 24) + "_" + hash(id).slice(0, 8);
      const names = derivedNames(prefix);
      if (names.some(
        (name3) => prefixes.has(name3) || existing.has(name3) || !previous && symbols.symbols.has(name3)
      ))
        throw new Fault("SYMBOL_COLLISION", "A block namespace collides with existing source.", 5);
      for (const name3 of names) prefixes.add(name3);
      if (previous)
        for (const file of Object.keys(previous.files)) {
          if (!input.sources[file])
            throw new Fault(
              "OWNED_SOURCE_MISSING",
              "Owned source is missing; explicit adoption is required.",
              5
            );
          const page2 = declarations(input.sources[file]).find((n) => n.kind === "page" && n.depth === 0);
          if (!page2 || ![previous.allocation.page, previous.allocation.dialog].includes(Number(page2.key)))
            throw new Fault("OWNED_IDENTITY_CHANGED", "Owned page identity changed.", 5);
        }
      allocated[id] = {
        page: previous?.allocation.page ?? nextPage(),
        dialog: binding.writable ? previous?.allocation.dialog ?? nextPage() : null,
        prefix
      };
      const pkg = packages.get(instance.use);
      if (binding.writable && pkg.manifest.renderer !== "report-dialog")
        throw new Fault(
          "BLOCK_WRITE_UNSUPPORTED",
          "Only the report-dialog adapter implements create/edit commands.",
          5
        );
      const providers = /* @__PURE__ */ new Set([
        "key",
        "readAuthorization",
        ...binding.writable ? ["optimisticLock", "writeAuthorization"] : []
      ]);
      for (const capability of pkg.manifest.requires.capabilities)
        if (!providers.has(capability) && !(pkg.manifest.renderer === "report-dialog" && !binding.writable && ["optimisticLock", "writeAuthorization"].includes(capability)))
          throw new Fault("CAPABILITY_MISSING", "A required block capability has no reviewed provider.", 5);
    }
    const hosts = /* @__PURE__ */ new Map(), graph = /* @__PURE__ */ new Map();
    for (const connection of blueprint.connections) {
      const from = connection.from.match(/^([\w-]+)\.events\.saved$/), to = connection.to.match(/^([\w-]+)\.actions\.refresh$/);
      if (!from || !to || !blueprint.blocks[from[1]] || !blueprint.blocks[to[1]])
        throw new Fault("CONNECTION_INVALID", "Unknown or unsupported event/action port.", 5);
      const publisher = blueprint.blocks[from[1]], consumer = blueprint.blocks[to[1]];
      if (!bindings.get(from[1]).writable || packages.get(publisher.use).manifest.renderer !== "report-dialog" || packages.get(consumer.use).manifest.renderer !== "status-summary" || publisher.bindings.records !== consumer.bindings.records)
        throw new Fault(
          "CONNECTION_CONTRACT_MISMATCH",
          "Saved/refresh connections require a writable report and summary of the same row scope.",
          5
        );
      if (hosts.has(to[1]))
        throw new Fault("CONNECTION_DUPLICATE", "A summary can have one explicit host.", 5);
      hosts.set(to[1], from[1]);
      graph.set(from[1], [...graph.get(from[1]) ?? [], to[1]]);
    }
    const visiting = /* @__PURE__ */ new Set(), visited = /* @__PURE__ */ new Set();
    for (const id of graph.keys()) visit(id);
    for (const [id, previous] of Object.entries(state?.owners ?? {})) {
      for (const host of previous.consumers) {
        const childDetached = blueprint.blocks[id]?.ownership === "detached" || previous.mode === "detached";
        const hostDetached = blueprint.blocks[host]?.ownership === "detached" || state?.owners[host]?.mode === "detached";
        if (childDetached !== hostDetached)
          throw new Fault(
            "SHARED_OWNERSHIP_DETACH_REQUIRED",
            "Detach the hosted summary and its page owner together to preserve shared source.",
            5
          );
      }
    }
    for (const [child, host] of hosts)
      if (blueprint.blocks[child].ownership === "detached" || blueprint.blocks[host].ownership === "detached")
        throw new Fault(
          "DETACHED_CONNECTION",
          "Remove managed connections when detaching both connected instances.",
          5
        );
    for (const [id, previous] of Object.entries(state?.owners ?? {}).sort(([a], [b]) => a < b ? -1 : 1))
      if (previous.consumers.length && blueprint.blocks[id] && blueprint.blocks[id].ownership !== "detached" && !hosts.has(id))
        allocated[id].page = nextPage();
    for (const [child, host] of hosts) allocated[child].page = allocated[host].page;
    plan.allocations = allocated;
    const enumRequests = [];
    for (const [id, instance] of Object.entries(blueprint.blocks)) {
      const binding = bindings.get(id), renderer = packages.get(instance.use).manifest.renderer;
      if (instance.ownership === "detached" || !binding.writable || !["report-dialog", "filtered-list"].includes(renderer))
        continue;
      for (const field of instance.parameters.editableFields) {
        const specification = binding.entity.read.fields[field];
        if (specification.enum && specification.type === "string") {
          if (sharedEnumValuesSupported(specification.enum))
            enumRequests.push({
              instanceId: id,
              field,
              type: specification.type,
              values: specification.enum
            });
          else
            diagnostics.push({
              code: "ENUM_SHARED_ADAPTER_UNAVAILABLE",
              severity: "info",
              message: `${id}.${field} retains its text field and server enum validation. Its literals are outside the bounded shared LOV adapter.`
            });
        }
      }
    }
    const shared = planEnumLovs({
      profile: blueprint.application.compatibilityProfile,
      requests: enumRequests,
      sources: input.sources,
      bases: input.bases,
      ...state?.sharedResources ? { previous: state.sharedResources } : {},
      detachedConsumers: new Set(
        Object.entries(state?.owners ?? {}).filter(
          ([id, owner]) => owner.mode === "detached" || blueprint.blocks[id]?.ownership === "detached"
        ).map(([id]) => id)
      )
    });
    diagnostics.push(...shared.diagnostics);
    const desired = {}, owners = {};
    for (const [id, instance] of Object.entries(blueprint.blocks).sort(([a], [b]) => a < b ? -1 : 1)) {
      const pkg = packages.get(instance.use), previous = state?.owners[id];
      if (instance.ownership === "detached") {
        if (!previous)
          throw new Fault("DETACH_UNOWNED", "Only an existing owned instance can be detached.", 5);
        owners[id] = { ...previous, mode: "detached" };
        continue;
      }
      if (previous?.mode === "detached")
        throw new Fault(
          "REATTACH_REQUIRES_ADOPTION",
          "Detached instances need explicit reviewed adoption.",
          5
        );
      const summaries = [...hosts].filter(([, host]) => host === id).map(([child]) => ({
        instance: blueprint.blocks[child],
        allocation: allocated[child],
        binding: bindings.get(child)
      }));
      const files = hosts.has(id) ? {} : render(
        blueprint,
        id,
        instance,
        pkg.manifest,
        allocated[id],
        summaries,
        bindings.get(id),
        shared.references[id]
      );
      for (const [file, source2] of Object.entries(files)) {
        if (desired[file])
          throw new Fault("OWNERSHIP_COLLISION", "Two instances own the same source file.", 5);
        desired[file] = source2;
      }
      owners[id] = {
        instanceId: id,
        blockId: pkg.manifest.id,
        version: pkg.manifest.version,
        mode: instance.ownership,
        allocation: allocated[id],
        files: {},
        bases: {},
        consumers: hosts.has(id) ? [hosts.get(id)] : [],
        provenance: semanticDigest({
          package: pkg.digest,
          instance,
          bindings: blueprint.entities,
          commands: blueprint.commands,
          contracts: blueprint.contracts
        })
      };
      for (const [file, source2] of Object.entries(files)) {
        owners[id].files[file] = hash(source2);
        owners[id].bases[file] = hash(source2);
      }
    }
    const oldFiles = /* @__PURE__ */ new Map();
    if (state)
      for (const owner of Object.values(state.owners))
        for (const file of Object.keys(owner.files)) {
          if (oldFiles.has(file))
            throw new Fault("OWNERSHIP_COLLISION", "Ambiguous previous file ownership.", 5);
          oldFiles.set(file, owner);
        }
    const effectiveSources = { ...input.sources };
    for (const [file, next2] of Object.entries(desired)) {
      const local = input.sources[file], old = oldFiles.get(file);
      let content = next2;
      if (local !== void 0 && !old)
        throw new Fault("UNMANAGED_COLLISION", "A generated path already contains unmanaged source.", 5);
      if (local !== void 0 && old) {
        const base = input.bases[old.bases[file]];
        if (base === void 0)
          throw new Fault("GENERATION_BASE_MISSING", "Generated base is unavailable.", 5);
        content = threeWay(base, local, next2);
      }
      effectiveSources[file] = content;
      const owner = Object.values(owners).find((o) => file in o.files);
      owner.files[file] = hash(content);
      if (local !== content)
        operations.push({
          path: input.sourceDir + "/" + file,
          before: input.sourceInventory[file] ?? null,
          after: hash(content),
          content,
          reason: old ? "update-owned-source" : "create-owned-source"
        });
      const basePath = `.apexrest-composer/bases/${hash(next2)}.apx`;
      if (!(hash(next2) in input.bases))
        operations.push({
          path: basePath,
          before: null,
          after: hash(next2),
          content: next2,
          reason: "retain-generated-base"
        });
    }
    const removedFiles = new Set(
      [...oldFiles].filter(
        ([file, owner]) => !(file in desired) && owners[owner.instanceId]?.mode !== "detached" && owner.mode !== "detached"
      ).map(([file]) => file)
    );
    for (const [file, owner] of oldFiles)
      if (!(file in desired)) {
        const existing2 = owners[owner.instanceId];
        if (existing2?.mode === "detached" || owner.mode === "detached") {
          if (!existing2) owners[owner.instanceId] = owner;
          continue;
        }
        if (Object.values(state.owners).some(
          (o) => o.mode === "detached" && o.allocation.page === owner.allocation.page
        ))
          throw new Fault("SHARED_CONSUMER_RETAINED", "A detached consumer still uses the owned page.", 5);
        if (input.sources[file] !== input.bases[owner.bases[file]])
          throw new Fault(
            "REMOVAL_CONFLICT",
            "Owned source has manual changes; detach instead of deleting.",
            5
          );
        const targetPage = declarations(input.sources[file]).find(
          (n) => n.kind === "page" && n.depth === 0
        )?.key;
        if (!targetPage || !/^\d+$/.test(targetPage))
          throw new Fault("UNKNOWN_CONSUMER_RETAINED", "Removed page identity cannot be verified.", 5);
        const alias = input.sources[file].match(/^ {4}alias:[ \t]*([A-Za-z0-9_$#]+)[ \t]*$/m)?.[1];
        for (const [consumer, source2] of Object.entries(effectiveSources)) {
          if (consumer === file || removedFiles.has(consumer)) continue;
          const reference = pageReference(source2, targetPage, alias);
          if (reference)
            throw new Fault(
              "UNKNOWN_CONSUMER_RETAINED",
              reference === "literal" ? "A remaining or unmanaged source still references the removed page." : "A remaining source builds a dynamic page link; review it before removing an owned page.",
              5
            );
        }
        operations.push({
          path: input.sourceDir + "/" + file,
          before: input.sourceInventory[file],
          after: null,
          content: null,
          reason: "remove-owned-source"
        });
      }
    for (const [file, content] of Object.entries(shared.files))
      if (content !== input.sources[file])
        operations.push({
          path: input.sourceDir + "/" + file,
          before: input.sourceInventory[file] ?? null,
          after: hash(content),
          content,
          reason: "create-shared-enum-lov"
        });
    for (const [digest4, content] of Object.entries(shared.bases))
      if (!(digest4 in input.bases))
        operations.push({
          path: `.apexrest-composer/bases/${digest4}.apx`,
          before: null,
          after: digest4,
          content,
          reason: "retain-generated-base"
        });
    const sharedState = Object.keys(shared.resources).length ? { sharedResources: shared.resources } : {};
    const lock = {
      schemaVersion: 1,
      generatorVersion: "1",
      resolverPolicyVersion: "1",
      blueprintSemanticDigest: blueprintDigest,
      catalogDigest: catalog.digest,
      compatibilityProfile: blueprint.application.compatibilityProfile,
      packages: Object.fromEntries([...packages].map(([key, p]) => [key, p.digest])),
      contractDigest: semanticDigest({
        entities: blueprint.entities,
        commands: blueprint.commands,
        contracts: blueprint.contracts
      })
    };
    const lockDigest = semanticDigest(lock), generationDigest = semanticDigest({ blueprintDigest, lockDigest, owners, ...sharedState });
    plan.state = {
      schemaVersion: 1,
      generatorVersion: "1",
      generationDigest,
      blueprintDigest,
      lockDigest,
      owners,
      ...sharedState
    };
    plan.lock = lock;
    parseDocumentData(documentText(plan.state));
    plan.status = "materializable";
    if (input.validation === "source-only")
      diagnostics.push({
        code: "SOURCE_ONLY_DRAFT",
        severity: "warning",
        message: "Structural draft only; compiler and runtime qualification are unavailable."
      });
    diagnostics.push({
      code: "RUNTIME_NOT_RUN",
      severity: "info",
      message: "Composition does not establish live Oracle, import, authorization or browser evidence."
    });
  } catch (error) {
    if (!(error instanceof Fault)) throw error;
    operations.splice(0);
    plan.state = null;
    plan.lock = null;
    diagnostics.push({ code: error.code, severity: "error", message: error.message });
  }
  plan.operations = [...new Map(operations.map((op) => [op.path, op])).values()].sort(
    (a, b) => a.path < b.path ? -1 : 1
  );
  plan.digest = planDigest(plan);
  const checked = planSchema.safeParse(plan);
  if (checked.success && Buffer.byteLength(documentText(plan)) <= planLimits.document) return checked.data;
  plan.status = "blocked";
  plan.operations = [];
  plan.state = null;
  plan.lock = null;
  plan.diagnostics = [
    ...diagnostics.filter((diagnostic) => diagnostic.severity !== "info"),
    {
      code: "PLAN_LIMIT",
      severity: "error",
      message: `Generated plan exceeds reviewed limits (owned source up to ${OWNED_TEXT_LIMIT} characters, at most 2048 writes).`
    }
  ];
  plan.digest = planDigest(plan);
  return validate(planSchema, plan);
}

// packages/core/src/composer/service.ts
var composePlanInput = external_exports.strictObject({
  project: external_exports.string().min(1).max(4096).optional(),
  blueprint: relativePath.default("app.blueprint.yaml"),
  out: relativePath,
  profile: external_exports.string().min(1).max(128).optional(),
  mode: external_exports.enum(["offline", "connected"]).default("offline"),
  env: refName.optional(),
  validation: external_exports.enum(["compiler", "source-only"]).default("compiler"),
  action: external_exports.enum(["compose", "recover-resume", "recover-restore"]).default("compose")
});
var composeMaterializeInput = external_exports.strictObject({
  project: external_exports.string().min(1).max(4096).optional(),
  plan: relativePath.optional(),
  artifactId: external_exports.uuid().optional(),
  expectedDigest: digest3
});
function checkMetadataCancellation(signal) {
  if (signal?.aborted)
    throw new Fault("CANCELLED", "Composer metadata verification cancelled.", 6, "cancelled");
}
var METADATA_PAGE = 100;
var METADATA_OBJECT_LIMIT = 1e4;
var METADATA_BATCH = 8;
var metadataKey = (kind, name3) => `${kind}:${name3.toUpperCase()}`;
async function readMetadataBatch(oracle, env, connection, wanted, signal, selected) {
  const pending = /* @__PURE__ */ new Map();
  const rows = /* @__PURE__ */ new Map();
  for (const request of wanted) {
    const key = metadataKey(request.kind, request.name);
    if (pending.has(key)) continue;
    pending.set(key, { kind: request.kind, name: request.name.toUpperCase(), offset: 0 });
    rows.set(key, []);
  }
  while (pending.size) {
    checkMetadataCancellation(signal);
    const chunk = [...pending.entries()].slice(0, METADATA_BATCH);
    const response = await metadataRead(
      oracle,
      env,
      connection,
      {
        requests: chunk.map(([, request]) => ({
          kind: request.kind,
          name: request.name,
          schema: selected?.owner ?? env.parsingSchema,
          offset: request.offset,
          limit: METADATA_PAGE
        }))
      },
      false,
      signal,
      selected
    );
    checkMetadataCancellation(signal);
    if (!Array.isArray(response.results) || response.results.length !== chunk.length)
      throw new Fault("METADATA_INVALID", "Expected one scoped metadata result per request.", 5);
    for (const result of response.results) {
      const [key, request] = chunk[result.index] ?? [];
      if (!key || !request)
        throw new Fault("METADATA_INVALID", "Metadata result does not match a request.", 5);
      const collected = rows.get(key);
      for (const row of result.rows)
        collected.push(
          Object.fromEntries(Object.entries(row).map(([name3, value]) => [name3.toUpperCase(), value]))
        );
      if (result.nextOffset === null) pending.delete(key);
      else if (collected.length >= METADATA_OBJECT_LIMIT)
        throw new Fault("METADATA_LIMIT", "Object metadata exceeds the composition limit.", 5);
      else request.offset = result.nextOffset;
    }
  }
  return rows;
}
async function context(ctx, blueprintFile, envName, oracle, signal) {
  const env = environment(ctx, envName), connection = await resolveConnection(env.readConnectionRef);
  const blueprint = await readDocument(ctx.root, blueprintFile, blueprintSchema);
  const result = { schema: env.parsingSchema, objects: {}, signatures: {} };
  const objects = [...new Set(Object.values(blueprint.entities).map((entity) => entity.read.object))];
  const packages = [...new Set(Object.values(blueprint.commands).map((command) => command.package))];
  const read = await readMetadataBatch(
    oracle,
    env,
    connection,
    [
      ...objects.flatMap(
        (name3) => ["columns", "constraints", "constraint-columns"].map((kind) => ({ kind, name: name3 }))
      ),
      ...packages.map((name3) => ({ kind: "signatures", name: name3 }))
    ],
    signal
  );
  for (const object of objects)
    result.objects[object] = {
      columns: read.get(metadataKey("columns", object)),
      constraints: read.get(metadataKey("constraints", object)),
      constraintColumns: read.get(metadataKey("constraint-columns", object))
    };
  for (const name3 of packages) result.signatures[name3] = read.get(metadataKey("signatures", name3));
  return result;
}
async function verifyDeploymentPredicates(ctx, binding, env, connection, oracle, signal) {
  const blueprint = await readDocument(ctx.root, binding.blueprintPath, blueprintSchema);
  checkMetadataCancellation(signal);
  if (semanticDigest(blueprint) !== binding.blueprintDigest)
    throw new Fault("COMPOSITION_DRIFT", "The reviewed Composer blueprint changed before import.", 5);
  const predicates = /* @__PURE__ */ new Map();
  for (const instance of Object.values(blueprint.blocks)) {
    if (instance.ownership === "detached") continue;
    const ref2 = instance.bindings.records;
    const entity = ref2.startsWith("entity:") ? blueprint.entities[ref2.slice(7)] : void 0;
    const contract = entity && blueprint.contracts[entity.authorization.readContract];
    if (!entity || !contract || contract.kind !== "authorization" || !contract.rowPredicate)
      throw new Fault("AUTH_CONTRACT_MISSING", "A reviewed server row-read contract is required.", 5);
    const object = entity.read.object.toUpperCase();
    const checks = predicates.get(object) ?? /* @__PURE__ */ new Set();
    checks.add(contract.rowPredicate);
    predicates.set(object, checks);
  }
  const actual = predicates.size ? await readMetadataBatch(
    oracle,
    env,
    connection,
    [...predicates.keys()].map((name3) => ({ kind: "columns", name: name3 })),
    signal
  ) : /* @__PURE__ */ new Map();
  for (const [object, checks] of predicates) {
    const rows = actual.get(metadataKey("columns", object));
    if (!rows.length)
      throw new Fault("OBJECT_BINDING_MISSING", `Oracle did not verify Composer object ${object}.`, 5);
    const columns = predicateColumnNames(rows);
    for (const predicate of checks) expression(predicate, { qualifiers: [object], columns });
  }
}
async function composePlan(ctx, request, oracle = new OracleAdapter(), signal) {
  if (request.validation === "source-only" && !ctx.config.composer?.allowSourceOnly)
    throw new Fault(
      "SOURCE_ONLY_POLICY_REQUIRED",
      "Source-only composition requires explicit project composer.allowSourceOnly policy.",
      4
    );
  if (request.mode === "connected" && !request.env)
    throw new Fault("ENVIRONMENT_REQUIRED", "Connected planning requires --env.", 2);
  if (request.action !== "compose" && request.mode !== "offline")
    throw new Fault("INVALID_INPUT", "Local recovery has no connected mode.", 2);
  const pending = await journal(ctx);
  if (!pending || pending.phase === "completed") assertReadable(ctx.root);
  if (request.action === "compose" && pending && pending.phase !== "completed")
    throw new Fault(
      "RECOVERY_REQUIRED",
      "Create an explicit recovery plan for the interrupted composition.",
      5
    );
  const metadata = request.mode === "connected" ? await context(ctx, request.blueprint, request.env, oracle, signal) : void 0;
  const input = request.action === "compose" ? await snapshot(ctx, request.blueprint, {
    mode: request.mode,
    validation: request.validation,
    ...request.env ? { environment: request.env } : {},
    ...metadata ? { metadata } : {}
  }) : null;
  if (request.profile && request.profile !== input?.blueprint.application.compatibilityProfile)
    throw new Fault(
      "PROFILE_COMPILER_MISMATCH",
      "Requested profile differs from the blueprint.",
      5,
      "conflict"
    );
  const plan = input ? planComposition(input) : await recoveryPlan(ctx, request.action === "recover-resume" ? "resume" : "restore");
  let compiler = {
    status: "not-run",
    reason: request.action === "compose" ? "Source-only or blocked draft." : "Local journal recovery."
  };
  let compilerValidated = false;
  if (plan.status === "materializable" && request.action === "compose" && request.validation === "compiler") {
    compiler = await withStagedPlan(ctx, plan, (directory) => oracle.validate(directory, signal), signal);
    const actual = compiler;
    const profile = input.blueprint.application.compatibilityProfile;
    try {
      requireComposerCompiler(profile, actual);
    } catch (error) {
      if (!(error instanceof Fault) || error.code !== "PROFILE_COMPILER_MISMATCH") throw error;
      const blueprints = await bundledBlueprintProfiles().catch(() => ({}));
      requireComposerCompiler(profile, actual, (id) => blueprints[id] ?? []);
    }
    compilerValidated = true;
  }
  if (signal?.aborted) throw new Fault("CANCELLED", "Composer plan cancelled.", 6, "cancelled");
  if (metadata)
    await writeJson(
      await safePath(ctx.root, `.apexrest/composer/contexts/${plan.contextDigest}.json`),
      metadata
    );
  await freeze(ctx, plan, request.out);
  const artifactId = await new ArtifactService(ctx).saveJson(plan, "composition-plan");
  await writeJson(await safePath(ctx.root, `.apexrest/composer/plan-artifacts/${artifactId}.json`), {
    digest: plan.digest,
    file: `.apexrest/composer/plans/${plan.digest}.json`
  });
  return {
    status: plan.status,
    kind: plan.kind,
    profile: plan.lock?.compatibilityProfile,
    plan: request.out,
    planDigest: plan.digest,
    artifactId,
    diagnostics: plan.diagnostics,
    operations: plan.operations.map(({ path: path12, reason, before, after }) => ({ path: path12, reason, before, after })),
    allocationCount: Object.keys(plan.allocations).length,
    compiler,
    databaseEffects: [],
    qualification: compilerValidated ? "offline-compiler" : "unverified",
    nextActions: plan.status === "materializable" ? ["Review the plan, then materialize using its exact digest."] : ["Resolve the reported binding or ownership diagnostics."]
  };
}
async function composeMaterialize(ctx, request, signal) {
  if (Boolean(request.plan) === Boolean(request.artifactId))
    throw new Fault("INVALID_INPUT", "Supply exactly one plan path or registered artifact ID.", 2);
  let file = request.plan;
  if (request.artifactId) {
    const ref2 = JSON.parse(
      await readFile9(
        await safePath(ctx.root, `.apexrest/composer/plan-artifacts/${request.artifactId}.json`),
        "utf8"
      )
    );
    if (ref2.digest !== request.expectedDigest || ref2.file !== `.apexrest/composer/plans/${request.expectedDigest}.json`)
      throw new Fault("PLAN_TAMPERED", "Artifact and expected plan digest differ.", 5);
    await new ArtifactService(ctx).verifyJson(
      request.artifactId,
      "composition-plan",
      await readPlan(ctx, ref2.file, request.expectedDigest)
    );
    file = ref2.file;
  }
  return materialize(ctx, await readPlan(ctx, file, request.expectedDigest), signal ? { signal } : {});
}

// packages/core/src/sync-normalization.ts
import path10 from "node:path";
import { readFile as readFile10 } from "node:fs/promises";
function sourceDifferences(local, expected) {
  return [.../* @__PURE__ */ new Set([...Object.keys(local), ...Object.keys(expected)])].filter((file) => local[file] !== expected[file]).sort().map((file) => ({
    file,
    change: !expected[file] ? "added" : !local[file] ? "removed" : "changed"
  }));
}
function lastImportRewrites(local, server) {
  return sourceDifferences(local, server).map(({ file, change }) => ({
    file,
    rule: "last-import-rewrite",
    action: change === "added" ? "removed" : change === "removed" ? "added" : "replaced"
  }));
}
var DEPLOYMENT_FILE = "deployments/default.json";
var SUPPORTING_OBJECTS = "supporting-objects/supporting-objects.apx";
var DEINSTALL_BLOCK = /^([ \t]*)deinstall \{\r?\n[ \t]*scriptFile: ([^\s]+)\r?\n\1\}\r?\n/mu;
function isObject2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function withoutAppId(value) {
  const copy = structuredClone(value);
  if (isObject2(copy.app)) {
    delete copy.app.id;
    if (!Object.keys(copy.app).length) delete copy.app;
  }
  return copy;
}
async function generatedSourceNormalizations(localRoot, serverRoot, local, server, applicationId) {
  const differing = [.../* @__PURE__ */ new Set([...Object.keys(local), ...Object.keys(server)])].filter((file) => local[file] !== server[file]).sort();
  const read = async (root, file) => readFile10(await contained(root, file), "utf8");
  const result = [];
  const explained = /* @__PURE__ */ new Set();
  if (differing.includes(DEPLOYMENT_FILE) && local[DEPLOYMENT_FILE] && server[DEPLOYMENT_FILE]) {
    let localJson, serverJson;
    try {
      localJson = JSON.parse(await read(localRoot, DEPLOYMENT_FILE));
      serverJson = JSON.parse(await read(serverRoot, DEPLOYMENT_FILE));
    } catch {
      return void 0;
    }
    if (!isObject2(localJson) || !isObject2(serverJson)) return void 0;
    const serverId = isObject2(serverJson.app) ? serverJson.app.id : void 0;
    const localId = isObject2(localJson.app) ? localJson.app.id : void 0;
    if (serverId !== applicationId || localId !== void 0 && localId !== applicationId) return void 0;
    if (canonical(withoutAppId(localJson)) !== canonical(withoutAppId(serverJson))) return void 0;
    result.push({ file: DEPLOYMENT_FILE, rule: "deployment-app-id-target", action: "replaced" });
    explained.add(DEPLOYMENT_FILE);
  }
  if (differing.includes(SUPPORTING_OBJECTS) && local[SUPPORTING_OBJECTS] && server[SUPPORTING_OBJECTS]) {
    const localText = await read(localRoot, SUPPORTING_OBJECTS);
    const match2 = DEINSTALL_BLOCK.exec(localText);
    if (!match2) return void 0;
    const script = path10.posix.normalize(path10.posix.join(path10.posix.dirname(SUPPORTING_OBJECTS), match2[2]));
    if (script.startsWith("..") || !local[script] || server[script]) return void 0;
    if ((await read(localRoot, script)).trim() !== "") return void 0;
    const stripped = localText.slice(0, match2.index) + localText.slice(match2.index + match2[0].length);
    if (stripped !== await read(serverRoot, SUPPORTING_OBJECTS)) return void 0;
    result.push(
      { file: SUPPORTING_OBJECTS, rule: "empty-deinstall-script", action: "replaced" },
      { file: script, rule: "empty-deinstall-script", action: "removed" }
    );
    explained.add(SUPPORTING_OBJECTS).add(script);
  }
  return differing.every((file) => explained.has(file)) && result.length ? result : void 0;
}

// packages/core/src/deploy.ts
var planObservationDirectory = (planId) => ".apexrest/plans/" + planId + "/live-before";
var CONNECTION_LOST = /ORA-(?:03113|03114|03135|00028|01012|125\d\d|17002|17008)|not connected|closed connection|IO Error|broken pipe/i;
var digestSchema = external_exports.string().regex(/^[a-f0-9]{64}$/);
var filesSchema = external_exports.record(external_exports.string(), digestSchema);
var legacyPlanSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  id: external_exports.uuid(),
  projectId: refName,
  projectRoot: external_exports.string(),
  environment: refName,
  createdAt: external_exports.iso.datetime(),
  expiresAt: external_exports.iso.datetime(),
  sourceDigest: digestSchema,
  sources: filesSchema,
  configurationDigest: digestSchema,
  toolchainDigest: digestSchema,
  compiler: external_exports.string(),
  targetDigest: digestSchema,
  target: external_exports.record(external_exports.string(), external_exports.unknown()),
  fingerprint: digestSchema,
  migrationHistory: external_exports.array(external_exports.record(external_exports.string(), external_exports.unknown())),
  // Package scripts already applied with these checksums are not re-run (absent in older plans).
  packageHistory: external_exports.record(external_exports.string(), digestSchema).optional(),
  // Always the local durable store; the shape is kept so existing plan digests stay stable.
  coordination: external_exports.strictObject({
    backend: external_exports.literal("local"),
    scope: external_exports.literal("managed-home-schema"),
    storeDigest: digestSchema
  }),
  // database-only plans run migrations and changed package scripts without an application import.
  scope: external_exports.enum(["full-application-import", "database-only"]),
  operations: external_exports.array(
    external_exports.strictObject({
      kind: external_exports.enum(["migration", "package", "import", "verify"]),
      file: external_exports.string().optional(),
      sha256: digestSchema.optional()
    })
  ),
  risks: external_exports.array(external_exports.string()),
  databaseReview: external_exports.strictObject({
    local: external_exports.boolean(),
    localityEvidence: external_exports.string(),
    operations: external_exports.array(
      external_exports.strictObject({
        file: external_exports.string(),
        action: external_exports.string(),
        object: external_exports.string().nullable(),
        column: external_exports.string().optional(),
        renamedTo: external_exports.string().optional(),
        dangerous: external_exports.boolean(),
        consequence: external_exports.string(),
        dependencies: external_exports.array(external_exports.record(external_exports.string(), external_exports.unknown())),
        dependenciesStatus: external_exports.enum(["read", "unavailable", "not-applicable"])
      })
    )
  }).optional(),
  approval: external_exports.enum(["external-policy-required", "task-authorized"]),
  backupRequired: external_exports.boolean(),
  digest: digestSchema,
  restore: external_exports.strictObject({
    backupId: external_exports.uuid(),
    checksum: digestSchema,
    alias: refName.optional(),
    format: external_exports.literal("APEXLANG").optional()
  }).optional()
});
var PLAN_LIFETIME_MS = 30 * 6e4;
var syncBindingSchema = external_exports.strictObject({
  syncId: external_exports.uuid(),
  revision: external_exports.number().int().nonnegative(),
  baselineDigest: digestSchema,
  checkpointDigest: digestSchema,
  backupId: external_exports.uuid(),
  backupChecksum: digestSchema
});
var planV2Object = legacyPlanSchema.extend({
  schemaVersion: external_exports.literal(2),
  mode: external_exports.enum(["full-export", "working-copy"]),
  backupStrategy: external_exports.enum(["fresh-export", "initial-backup"]),
  workingCopy: syncBindingSchema.nullable()
});
var bindsWorkingCopy = (plan) => plan.mode === "working-copy" === (plan.workingCopy !== null);
function checkPlanMode(plan, ctx) {
  const backupAgrees = plan.scope === "database-only" ? plan.backupStrategy === "fresh-export" : plan.mode === "working-copy" === (plan.backupStrategy === "initial-backup");
  if (!backupAgrees || !bindsWorkingCopy(plan))
    ctx.addIssue({ code: "custom", message: "Plan mode, backup strategy and sync binding must agree." });
}
var planV2Schema = planV2Object.superRefine(checkPlanMode);
var composerBindingSchema = external_exports.strictObject({
  generationDigest: digestSchema,
  blueprintDigest: digestSchema,
  stateDigest: digestSchema,
  lockDigest: digestSchema,
  catalogDigest: digestSchema,
  blueprintPath: external_exports.string().min(1)
});
var planV3Schema = planV2Object.extend({ schemaVersion: external_exports.literal(3), composer: composerBindingSchema }).superRefine(checkPlanMode);
var selectedPlanObject = planV2Object.extend({
  schemaVersion: external_exports.literal(4),
  scope: external_exports.enum(["full-application-import", "selected-file-import"]),
  composer: composerBindingSchema.nullable(),
  importSelection: importSelectionSchema
});
function checkSelection(plan, ctx) {
  const partial = plan.importSelection.resolvedMode === "files";
  if (partial && !!plan.restore && plan.restore.format !== "APEXLANG" || plan.importSelection.requestedMode === "files" && !partial || plan.importSelection.requestedMode === "full" && partial || !partial && plan.mode === "full-export" && plan.backupStrategy !== "fresh-export" || !bindsWorkingCopy(plan) || partial && (!plan.importSelection.files.length || !plan.importSelection.before || !plan.importSelection.effective || plan.backupStrategy !== "fresh-export" || !plan.workingCopy) || partial !== (plan.scope === "selected-file-import") || !partial && (plan.importSelection.files.length || plan.importSelection.before || plan.importSelection.effective))
    ctx.addIssue({
      code: "custom",
      message: "Import selection, scope, snapshots and backup strategy must agree."
    });
}
var planV4Schema = selectedPlanObject.superRefine((plan, ctx) => {
  checkSelection(plan, ctx);
  if (plan.importSelection.resolvedMode === "files" && plan.operations.some((op) => op.kind === "migration" || op.kind === "package"))
    ctx.addIssue({ code: "custom", message: "Mixed imports require a v5 dependency contract." });
});
var planV5Schema = selectedPlanObject.extend({ schemaVersion: external_exports.literal(5), mixed: mixedBindingSchema }).superRefine((plan, ctx) => {
  checkSelection(plan, ctx);
  if (plan.restore || plan.scope !== "selected-file-import" || !plan.backupRequired || !plan.packageHistory || !plan.databaseReview || plan.importSelection.requestedMode !== "files" || plan.importSelection.files.length !== 1 || plan.importSelection.files[0] !== plan.mixed.manifest.page || !plan.importSelection.before?.files[plan.mixed.manifest.page] || !plan.importSelection.readbackPolicy || !plan.importSelection.exportScope)
    ctx.addIssue({
      code: "custom",
      message: "Mixed imports require one present, reviewed page and a scoped backup."
    });
});
var deployPlanSchema = external_exports.union([
  legacyPlanSchema,
  planV2Schema,
  planV3Schema,
  planV4Schema,
  planV5Schema
]);
var next = {
  planned: ["approved"],
  approved: ["backing_up"],
  backing_up: ["migrating"],
  migrating: ["importing", "succeeded"],
  importing: ["verifying"],
  verifying: ["succeeded"],
  succeeded: [],
  failed: [],
  outcome_unknown: []
};
function assertTransition(from, to) {
  if (!next[from].includes(to) && !["failed", "outcome_unknown"].includes(to))
    throw new Fault("INVALID_DEPLOY_STATE", `Invalid transition ${from} to ${to}.`, 5);
}
function planDigest2(value) {
  const { digest: _digest, ...unsigned } = value;
  return hash(canonical(unsigned));
}
var clientCommands = [
  ["host", 2],
  ["start", 3],
  ["spool", 3],
  ["save", 3],
  ["store", 3],
  ["get", 3],
  ["edit", 2],
  ["connect", 4],
  ["disconnect", 4],
  ["password", 5],
  ["exit", 4],
  ["quit", 4],
  ["script", 6],
  ["javascript", 10],
  ["cd", 2],
  ["copy", 4],
  ["alias", 5],
  ["repeat", 6],
  ["load", 4],
  ["unload", 6],
  ["liquibase", 9],
  ["lb", 2],
  ["sshtunnel", 9],
  ["connmgr", 7],
  ["apex", 4],
  ["oci", 3],
  ["datapump", 8],
  ["dp", 2],
  ["cloudstorage", 12],
  ["cs", 2],
  ["soda", 4],
  ["mcp", 3]
];
var plsqlBlockStart = /^(?:begin|declare)\b|^create\s+(?:or\s+replace\s+)?(?:(?:editionable|noneditionable)\s+)?(?:and\s+(?:resolve|compile)\s+)?(?:noforce\s+)?(?:java|function|procedure|package|trigger|type|library)\b/i;
function scriptCompletionMarker() {
  return `APEXREST_SCRIPT_COMPLETE_${randomUUID4().replaceAll("-", "")}`;
}
function scriptCompleted(output, marker) {
  return (output ?? "").split(/\r?\n/).some((line) => line.trim() === marker);
}
function sqlclControlLines(sql) {
  sql = executableSql(sql);
  const found = [];
  let block = false;
  sql.split(/\r\n|\r|\n/).forEach((raw, index) => {
    let line = raw;
    for (; ; ) {
      line = line.replace(/^\s+/, "");
      if (!line.startsWith("/*")) break;
      const end = line.indexOf("*/", 2);
      line = end < 0 ? "" : line.slice(end + 2);
    }
    if (!line || line.startsWith("--")) return;
    if (/^[/.]\s*$/.test(line)) {
      block = false;
      return;
    }
    if (/^[!$@]/.test(line)) {
      found.push(index + 1);
      return;
    }
    const word = /^[A-Za-z][A-Za-z0-9_$#]*/.exec(line)?.[0].toLowerCase();
    if (!word) return;
    const rest = line.slice(word.length).trimStart();
    if (word.length >= 3 && "remark".startsWith(word)) return;
    if (plsqlBlockStart.test(line)) block = true;
    if ("start".startsWith(word) && word.length >= 3 && /^with\b/i.test(rest)) return;
    if ("connect".startsWith(word) && word.length >= 4 && /^by\b/i.test(rest)) return;
    if (block && word === "exit") return;
    if (word === "whenever" && /\bcontinue\b/i.test(rest) || word === "set" && /^(?:logsource|editfile)\b/i.test(rest) || clientCommands.some(([name3, min]) => word.length >= min && name3.startsWith(word)))
      found.push(index + 1);
  });
  return found;
}
function migrationRisk(sql) {
  const risks = [];
  if (inspectSql(sql).some((operation) => operation.dangerous)) risks.push("database-mutation");
  if (sqlclControlLines(executableSql(sql)).length) risks.push("sqlcl-script-control");
  return risks;
}
var legacyRestoreRisk = "legacy-sql-restore";
var legacyRestoreOperation = (backupId, file) => ({
  file: `.apexrest/backups/${backupId}/application/${file}`,
  action: legacyRestoreRisk,
  object: null,
  dangerous: true,
  consequence: "Executes PL/SQL from the backup in Oracle. Review application, schema and data effects in the complete script.",
  dependencies: [],
  dependenciesStatus: "unavailable"
});
async function readLegacyRestore(directory, checksum) {
  const files = await inventory(directory);
  if (hash(canonical(files)) !== checksum)
    throw new Fault("BACKUP_INVALID", "Legacy restore source changed after review.", 5);
  const entries = Object.keys(files);
  const file = entries[0];
  if (entries.length !== 1 || !file || !/^f\d+\.sql$/i.test(file))
    throw new Fault("RESTORE_LAYOUT_UNSUPPORTED", "Legacy restore requires one non-split export file.", 3);
  const bytes2 = await readFile11(await contained(directory, file));
  if (hash(bytes2) !== files[file]) throw new Fault("BACKUP_INVALID", "Legacy restore file changed.", 5);
  const sql = bytes2.toString("utf8");
  if (!Buffer.from(sql).equals(bytes2) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(sql))
    throw new Fault(
      "BACKUP_INVALID",
      "Legacy restore requires UTF-8 text without client control characters.",
      5
    );
  const lines = sql.split(/\r\n|\r|\n/u);
  let start;
  let blocks = 0;
  let footer = false;
  const unsupported2 = (line) => new Fault(
    "UNSUPPORTED_SQL_CLIENT_COMMAND",
    `Legacy restore contains an unsupported command or export layout at line ${line + 1}.`,
    4,
    "blocked"
  );
  for (const [index, line] of lines.entries()) {
    const text2 = line.trim().replace(/[\t ]+/gu, " ").toLowerCase();
    if (start === void 0) {
      if (!text2 || /^(?:--|(?:rem(?:ark)?|prompt)(?: |$))/u.test(text2)) continue;
      if (!blocks && !footer && ["set define off verify off feedback off", "whenever sqlerror exit sql.sqlcode rollback"].includes(
        text2
      ))
        continue;
      if (blocks && !footer && text2 === "set verify on feedback on define on") {
        footer = true;
        continue;
      }
      if (footer || !/^(?:begin|declare)(?:\s|$)/u.test(text2)) throw unsupported2(index);
      start = index;
    }
    if (/^\s*[!$@#]|^\s*\.\s*$/u.test(line)) throw unsupported2(index);
    if (/^\s*\/(?!\*)/u.test(line) && text2 !== "/") throw unsupported2(index);
    if (text2 !== "/") continue;
    const block = lines.slice(start, index).join("\n");
    const commands = sqlclControlLines(block);
    if (commands.length) throw unsupported2(start + commands[0] - 1);
    const executable = executableSql(block).trim();
    if (!/\bend\s*;$/iu.test(executable) || /^\s*(?:set|whenever|prompt)\b/imu.test(executable))
      throw unsupported2(index);
    blocks++;
    start = void 0;
  }
  if (!blocks || start !== void 0) throw unsupported2(start ?? 0);
  return { file, bytes: bytes2 };
}
var securityHeader = /^(?:(?:authentication|authorization)(?:[-_ ]?scheme)?\s*[:=]|(?:authentication|authorization)\s*(?:\{|[\w.-]+\s*\())/i;
function securityAttributes(text2) {
  const out = [];
  let depth = 0;
  for (const raw of text2.split(/\r?\n/)) {
    const line = raw.trim();
    if (depth > 0) {
      out.push(line);
      depth += (line.match(/[{(]/g)?.length ?? 0) - (line.match(/[})]/g)?.length ?? 0);
      continue;
    }
    if (!securityHeader.test(line)) continue;
    out.push(line);
    depth = Math.max(0, (line.match(/[{(]/g)?.length ?? 0) - (line.match(/[})]/g)?.length ?? 0));
  }
  return out;
}
async function securityChanged(local, server) {
  const read = async (root, files, file) => files[file] === void 0 ? [] : securityAttributes(await readFile11(await contained(root, file), "utf8"));
  for (const file of /* @__PURE__ */ new Set([...Object.keys(server.files), ...Object.keys(local.files)])) {
    if (local.files[file] === server.files[file]) continue;
    if (/authenticat|authoriz/i.test(file)) return true;
    if (canonical(await read(local.root, local.files, file)) !== canonical(await read(server.root, server.files, file)))
      return true;
  }
  return false;
}
async function authorizePlan(ctx, plan, env, local = false) {
  if (await isProductionTarget(env, plan.targetDigest))
    throw new Fault(
      "PRODUCTION_DEPLOY_DENIED",
      "The plugin never deploys or restores production-marked targets.",
      4,
      "blocked"
    );
  if (plan.risks.some((r) => r.startsWith("sqlcl-script-control")))
    throw new Fault(
      "UNSUPPORTED_SQL_CLIENT_COMMAND",
      "Database scripts must contain reviewed SQL/PLSQL only; external script and host commands are unsupported.",
      4,
      "blocked"
    );
  const grants = (await policy()).grants;
  const grant = grants.find(
    (g) => g.projectRoot === ctx.root && g.targetDigest === plan.targetDigest && g.operations.includes("deploy") && g.planDigest === plan.digest && Date.parse(g.expiresAt) > Date.now() && Date.parse(g.expiresAt) <= Date.parse(plan.expiresAt)
  );
  if (!grant)
    throw new Fault(
      "DEPLOY_APPROVAL_REQUIRED",
      "The application task must authorize this exact project, target and plan.",
      4,
      "blocked"
    );
  if (!local && plan.risks.some((r) => r !== "application-restore") && (!plan.risks.filter((r) => r !== "application-restore").every((r) => grant.confirmedRisks?.includes(r)) || plan.risks.includes(legacyRestoreRisk) && !grant.confirmationRequest?.trim()))
    throw new Fault(
      "DATABASE_CONFIRMATION_REQUIRED",
      "Remote database or security changes require human confirmation of this exact plan.",
      4,
      "blocked"
    );
}
var migrationName = /^(\d{4,})__[A-Za-z0-9_-]+\.sql$/;
var migrationVersion = (file) => BigInt(migrationName.exec(path11.basename(file))?.[1] ?? "-1");
function operationOrder(a, b) {
  const kind = (a.kind === "migration" ? 0 : 1) - (b.kind === "migration" ? 0 : 1);
  if (kind) return kind;
  if (a.kind === "migration" && b.kind === "migration") {
    const left = migrationVersion(a.file ?? ""), right = migrationVersion(b.file ?? "");
    if (left !== right) return left < right ? -1 : 1;
  }
  return (a.file ?? "").localeCompare(b.file ?? "");
}
function checkMigrations(ctx, sources, history) {
  const prefix = ctx.config.database.migrationsDir + "/";
  const versions = /* @__PURE__ */ new Map();
  const applied = new Set(history.map((row) => String(row.version)));
  let highest = -1n;
  for (const row of history) {
    const match2 = migrationName.exec(String(row.version));
    if (match2 && BigInt(match2[1]) > highest) highest = BigInt(match2[1]);
  }
  for (const file of Object.keys(sources)) {
    if (!file.startsWith(prefix)) continue;
    const name3 = file.slice(prefix.length);
    if (name3.includes("/"))
      throw new Fault(
        "INVALID_MIGRATION_LAYOUT",
        `Migration ${file} is in a subdirectory. Keep migrations directly in ${ctx.config.database.migrationsDir}.`,
        2
      );
    const match2 = migrationName.exec(name3);
    if (!match2)
      throw new Fault(
        "INVALID_MIGRATION_NAME",
        "Use ordered immutable migration names such as 0001__customers.sql.",
        2
      );
    const version2 = BigInt(match2[1]);
    const duplicate = versions.get(version2);
    if (duplicate)
      throw new Fault(
        "DUPLICATE_MIGRATION_VERSION",
        `Migrations ${duplicate} and ${name3} share version ${match2[1]}. Use one file per version.`,
        2
      );
    versions.set(version2, name3);
    if (!applied.has(name3) && version2 < highest)
      throw new Fault(
        "MIGRATION_OUT_OF_ORDER",
        `New migration ${name3} is older than the highest applied version. Give it a higher version.`,
        5
      );
  }
}
async function canonicalOnlyChanges(ctx, baseline, exported, files) {
  const candidates = files.filter(
    (file) => file.endsWith(".apx") && baseline.files[file] && exported.files[file]
  );
  if (!candidates.length) return /* @__PURE__ */ new Set();
  const comparison = await compareApplicationExports(
    await syncPath(ctx, baseline.directory),
    exported.directory,
    pickFiles(baseline.files, candidates),
    pickFiles(exported.files, candidates),
    candidates
  );
  return new Set(candidates.filter((file) => !comparison.mismatchedFiles.includes(file)));
}
function applicationFiles(ctx, sources) {
  const prefix = ctx.config.application.sourceDir + "/";
  return Object.fromEntries(
    Object.entries(sources).filter(([file]) => file.startsWith(prefix)).map(([file, sha]) => [file.slice(prefix.length), sha])
  );
}
async function sourceInventory(ctx) {
  const files = {};
  for (const relative of [
    ctx.config.application.sourceDir,
    ctx.config.database.migrationsDir,
    ctx.config.database.packagesDir
  ]) {
    const dir = await contained(ctx.root, relative);
    if (await exists(dir))
      for (const [file, sha] of Object.entries(await inventory(dir))) files[relative + "/" + file] = sha;
  }
  for (const relative of ["package.json", "package-lock.json"])
    if (await exists(path11.join(ctx.root, relative)))
      files[relative] = hash(await readFile11(await contained(ctx.root, relative)));
  return Object.fromEntries(Object.entries(files).sort());
}
var postImportSchema = external_exports.strictObject({
  schemaVersion: external_exports.literal(1),
  runId: external_exports.uuid(),
  planDigest: digestSchema,
  projectId: refName,
  projectRoot: external_exports.string(),
  environment: refName,
  targetDigest: digestSchema,
  sourceDir: external_exports.string(),
  applicationDigest: digestSchema,
  target: external_exports.record(external_exports.string(), external_exports.unknown()),
  metadata: external_exports.strictObject({ lastUpdatedOn: external_exports.string().nullable(), lastUpdatedBy: external_exports.string().nullable() }),
  observedAt: external_exports.iso.datetime()
});
var POST_IMPORT_FILE = "post-import.json";
async function lastImportProof(ctx, name3, env, local, current) {
  const runs = path11.join(ctx.root, ".apexrest/deployments");
  let refused = "no-recorded-import";
  let proof = null;
  const entries = await exists(runs) ? await readdir5(runs, { withFileTypes: true }) : [];
  for (const entry2 of entries) {
    if (!entry2.isDirectory()) continue;
    const runDir = path11.join(runs, entry2.name);
    try {
      if (!await exists(path11.join(runDir, POST_IMPORT_FILE))) continue;
      const record = postImportSchema.parse(await readJson(path11.join(runDir, POST_IMPORT_FILE)));
      const plan = deployPlanSchema.parse(await readJson(path11.join(runDir, "plan.json")));
      const state = await readJson(path11.join(runDir, "state.json"));
      const files = applicationFiles(ctx, plan.sources);
      if (record.runId !== entry2.name || state.runId !== record.runId || state.state !== "succeeded" || plan.digest !== planDigest2(plan) || record.planDigest !== plan.digest || plan.restore || plan.scope !== "full-application-import" || (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files" || plan.projectId !== ctx.config.projectId || record.projectId !== ctx.config.projectId || plan.projectRoot !== ctx.root || record.projectRoot !== ctx.root || plan.environment !== name3 || record.environment !== name3 || plan.targetDigest !== targetDigest(env) || record.targetDigest !== targetDigest(env) || record.sourceDir !== ctx.config.application.sourceDir || record.applicationDigest !== hash(canonical(files)))
        continue;
      if (canonical(files) !== canonical(local)) {
        if (refused === "no-recorded-import") refused = "local-changed-since-import";
        continue;
      }
      if (canonical(record.target) !== canonical(current.target) || canonical(record.metadata) !== canonical(current.metadata)) {
        refused = "server-changed-since-import";
        continue;
      }
      if (!proof || record.observedAt > proof.observedAt)
        proof = { runId: record.runId, observedAt: record.observedAt };
    } catch {
    }
  }
  return proof ?? { refused };
}
function sourceConflict(differences, reason) {
  const names = (change) => differences.filter((entry2) => entry2.change === change).map((entry2) => entry2.file);
  const added = names("added"), removed = names("removed"), changed = names("changed");
  const shown = differences.slice(0, 10).map((entry2) => `${entry2.file} (${entry2.change})`).join(", ");
  const explanation = reason === "local-changed-since-import" ? " The local sources are not the ones last imported to this target." : reason === "server-changed-since-import" ? " The server changed after the last recorded import of these sources." : reason === "no-recorded-import" ? " No recorded import of these sources to this target explains the difference." : "";
  return new Fault(
    "SYNC_SOURCE_CONFLICT",
    `Local sources differ from the expected inventory in ${differences.length} file${differences.length === 1 ? "" : "s"}: ${shown}${differences.length > 10 ? ", ..." : ""}.${explanation} Staged artifacts were retained; local files were preserved.`,
    5,
    "failed",
    {
      diagnostics: differences.map((entry2) => ({
        code: "SYNC_SOURCE_CONFLICT",
        file: entry2.file,
        message: entry2.change === "added" ? "Local file is absent from the expected inventory." : entry2.change === "removed" ? "Expected file is missing locally." : "Local file differs from the expected inventory."
      })),
      differingFileCount: differences.length,
      addedFiles: added.slice(0, 50),
      removedFiles: removed.slice(0, 50),
      changedFiles: changed.slice(0, 50),
      fileListsTruncated: [added, removed, changed].some((list2) => list2.length > 50),
      ...reason ? { importProof: reason } : {}
    }
  );
}
var DeploymentService = class {
  constructor(oracle = new OracleAdapter()) {
    this.oracle = oracle;
  }
  oracle;
  async localTarget(ctx, plan) {
    const env = environment(ctx, plan.environment);
    if (typeof this.oracle.connectionLocality !== "function")
      return { local: false, evidence: "unconfirmed-connection-endpoint" };
    const connection = await resolveConnection(env.deployConnectionRef);
    await this.oracle.verifyTarget(env, connection);
    return this.oracle.connectionLocality(connection);
  }
  async databaseReview(ctx, plan) {
    const env = environment(ctx, plan.environment);
    const databaseOperations = [];
    for (const operation of plan.operations) {
      if (!operation.file || !["migration", "package"].includes(operation.kind)) continue;
      const sql = await readFile11(await contained(ctx.root, operation.file), "utf8");
      for (const described of inspectSql(sql)) {
        let dependencies = [], dependenciesStatus = "not-applicable";
        if (described.object && ["drop-table", "rename-column", "alter-table", "rename-object"].includes(described.action)) {
          dependenciesStatus = "unavailable";
          if (typeof this.oracle.databaseDependencies === "function") {
            try {
              dependencies = await this.oracle.databaseDependencies(
                env.parsingSchema,
                described.object,
                await resolveConnection(env.readConnectionRef)
              );
              dependenciesStatus = "read";
            } catch {
            }
          }
        }
        databaseOperations.push({ ...described, file: operation.file, dependencies, dependenciesStatus });
      }
    }
    const locality = databaseOperations.length || plan.risks.length ? await this.localTarget(ctx, plan) : { local: false, evidence: "not-needed-for-application-import" };
    return { local: locality.local, localityEvidence: locality.evidence, operations: databaseOperations };
  }
  async history(env, _connection) {
    return new LocalDeploymentControl(env).history();
  }
  /**
   * Keep the export a plan observed. Apply reuses it as the pre-import backup instead of
   * exporting the same content again (planObservation). Keeping it is an optimization:
   * when it fails, apply exports as before.
   */
  async keepPlanObservation(ctx, planId, exported) {
    const directory = planObservationDirectory(planId);
    try {
      await rm4(await syncPath(ctx, directory), { recursive: true, force: true });
      await persistSnapshot(ctx, exported, directory);
    } catch {
      await rm4(await syncPath(ctx, directory), { recursive: true, force: true }).catch(() => {
      });
    }
  }
  /**
   * The plan's kept export, proven to be the one the plan fingerprinted: target identity and
   * migration history are read again and, together with the kept files' digest, must reproduce
   * `plan.fingerprint`. The kept copy cannot be altered without breaking that fingerprint.
   * Server content that changed after the plan is not seen here; the fresh export immediately
   * before the first write (checkBeforeImport) must still equal the plan, which also proves the
   * kept copy equals the server state the write replaces. Returns null when there is nothing
   * usable; the caller then exports.
   */
  async planObservation(ctx, plan, env, connection, selected) {
    try {
      const directory = await syncPath(ctx, planObservationDirectory(plan.id));
      if (!await exists(directory)) return null;
      const files = await inventory(directory);
      const digest4 = hash(canonical(files));
      const inspection = selected && this.oracle.versionedTarget ? await this.oracle.versionedTarget(env, connection) : null;
      const target = inspection?.target ?? await this.oracle.verifyTarget(env, connection);
      if (!target.application) return null;
      const history = await this.history(env, connection);
      const fingerprint = hash(canonical({ target, history, exportDigest: digest4 }));
      if (fingerprint !== plan.fingerprint) return null;
      return {
        target,
        history,
        exported: { directory, files, digest: digest4 },
        versions: inspection?.versions ?? null,
        fingerprint,
        kept: true
      };
    } catch {
      return null;
    }
  }
  async fingerprint(env, connection, selection, observed) {
    const inspection = observed ?? (selection && this.oracle.versionedTarget ? await this.oracle.versionedTarget(env, connection) : null);
    const target = inspection?.target ?? await this.oracle.verifyTarget(env, connection);
    const history = await this.history(env, connection);
    const selectedExport = async (scope) => {
      const run = () => this.oracle.exportSelection(
        env,
        connection,
        scope.files,
        scope.source,
        scope.knownFiles,
        scope.exportScope
      );
      const watch = scope.monitor;
      if (!watch || canonical(watch.target) !== canonical(target)) return run();
      return observeExport(
        watch.ctx,
        {
          targetDigest: targetDigest(env),
          applicationId: env.applicationId,
          apexVersion: watch.apexVersion,
          compilerVersion: watch.compilerVersion
        },
        scope.files,
        scope.exportScope ?? "selected",
        run
      );
    };
    const exported = target.application ? selection ? await selectedExport(selection) : await this.oracle.exportApplication(env, connection, "APEXLANG") : null;
    return {
      target,
      history,
      exported,
      versions: inspection?.versions ?? null,
      fingerprint: hash(canonical({ target, history, exportDigest: exported?.digest ?? null }))
    };
  }
  async workingFingerprint(ctx, name3, state, observedConnection) {
    const env = environment(ctx, name3), connection = observedConnection ?? await resolveConnection(env.readConnectionRef);
    const { target, metadata } = await this.oracle.targetWithMetadata(env, connection);
    if (!target.application || canonical(target) !== canonical(state.target) || canonical(metadata) !== canonical(state.observedMetadata))
      throw new Fault(
        "SYNC_SERVER_CHANGED",
        "Target or update metadata changed. Explicit refresh is required after external edits.",
        5
      );
    const history = await this.history(env, connection);
    return {
      target,
      history,
      metadata,
      exported: checkpoint(state),
      versions: null,
      fingerprint: hash(canonical({ target, history, metadata }))
    };
  }
  /**
   * What changed on the server since the working copy's checkpoint (for example Page Designer
   * edits), next to what changed locally. Read-only: one export, nothing is written to the
   * project sources, the sync state or Oracle. Server rewrites that are canonical forms of the
   * same source are not reported. Without a checkpoint the server is compared with local files.
   */
  async serverChanges(ctx, name3) {
    return withConnectedReads(async () => {
      const env = environment(ctx, name3), store2 = new SyncStore(ctx, env, name3), connection = await resolveConnection(env.readConnectionRef);
      const stored = await store2.read();
      const state = stored && stored.status !== "invalidated" ? stored : null;
      if (state) await store2.validate(state);
      const target = await this.oracle.verifyTarget(env, connection);
      if (!target.application)
        throw new Fault(
          "APPLICATION_NOT_FOUND",
          `Application ${env.applicationId} does not exist in workspace ${env.workspace}; there is nothing to compare.`,
          3,
          "blocked"
        );
      const exported = await this.oracle.exportApplication(env, connection, "APEXLANG");
      try {
        const local = applicationFiles(ctx, await sourceInventory(ctx));
        const kind = (before, after, file) => !after[file] ? "deleted" : !before[file] ? "added" : "modified";
        if (!state) {
          const differs = changedFiles(exported.files, local);
          return {
            baseline: "none",
            completeness: "textual-file-hashes-only",
            differsFromLocal: differs.map((file) => ({ file, local: kind(exported.files, local, file) })),
            nextAction: differs.length ? "No sync checkpoint exists, so server and local edits cannot be told apart. apexrest_apex_sync action:init on unchanged sources records one." : "Server and local sources are identical."
          };
        }
        const baseline = checkpoint(state);
        const changed = changedFiles(baseline.files, exported.files);
        const canonicalOnly = await canonicalOnlyChanges(ctx, baseline, exported, changed);
        const server = changed.filter((file) => !canonicalOnly.has(file));
        const localChanged = changedFiles(baseline.files, local);
        const conflicts = server.filter(
          (file) => localChanged.includes(file) && exported.files[file] !== local[file]
        );
        return {
          baseline: state.lastSuccessfulImport ? "last-successful-import" : "initial-baseline",
          completeness: "textual-file-hashes-only",
          serverChanged: server.map((file) => ({ file, change: kind(baseline.files, exported.files, file) })),
          localChanged: localChanged.map((file) => ({ file, change: kind(baseline.files, local, file) })),
          conflicts,
          nextAction: conflicts.length ? "The same files changed on the server and locally. Reconcile them before shipping; ship refuses to overwrite them." : server.length ? localChanged.length ? "Server and local changes touch different files: a selected-file ship keeps the server changes. apexrest_apex_sync action:refresh needs clean local sources." : "apexrest_apex_sync action:refresh brings the server changes into the working copy." : "The server matches the checkpoint."
        };
      } finally {
        await this.oracle.discardStage?.(exported.stage);
      }
    });
  }
  async sync(ctx, name3, action, signal) {
    const env = environment(ctx, name3), store2 = new SyncStore(ctx, env, name3);
    if (action === "status") return store2.status();
    return withSourceWriter(
      ctx,
      () => store2.lock(async () => {
        const previous = await store2.read(action === "refresh" || action === "invalidate");
        if (previous && ["importing", "outcome_unknown"].includes(previous.status))
          throw new Fault(
            "SYNC_BLOCKED",
            "An interrupted import needs reconciliation; sync cannot clear its ownership.",
            5
          );
        if (action === "invalidate") {
          if (previous)
            await store2.write({ ...previous, status: "invalidated", revision: previous.revision + 1 });
          return store2.status();
        }
        if (action === "init" && previous && previous.status !== "invalidated") {
          await store2.validate(previous);
          return store2.status();
        }
        if (await isProductionTarget(env))
          throw new Fault(
            "SYNC_SCOPE_UNSUPPORTED",
            "Working copies support existing development/test applications only.",
            5
          );
        if (ctx.config.application.sourceDir.startsWith(".apexrest") || ctx.config.application.sourceDir === ".")
          throw new Fault(
            "SYNC_PATH_UNSAFE",
            "Working sources must be separate from private control storage.",
            5
          );
        if (action === "refresh" && previous) {
          await checkSnapshot(ctx, checkpoint(previous));
          const source2 = await syncPath(ctx, previous.sourceDir);
          if (!await exists(source2) || canonical(await inventory(source2)) !== canonical(checkpoint(previous).files))
            throw new Fault(
              "SYNC_DIRTY",
              "Save and reconcile local edits before refresh. No export was performed.",
              5
            );
        }
        const readConnection = await resolveConnection(env.readConnectionRef), deployConnection = await resolveConnection(env.deployConnectionRef), runId = randomUUID4();
        await new LocalDeploymentControl(env).acquire(runId, false);
        try {
          if (signal?.aborted) throw new Fault("CANCELLED", "Sync cancelled before export.", 6, "cancelled");
          const target = await this.oracle.verifyTarget(env, readConnection);
          if (!target.application)
            throw new Fault("SYNC_SCOPE_UNSUPPORTED", "Sync requires an existing application.", 5);
          const metadata = await this.oracle.applicationMetadata(env, readConnection);
          const exported = await this.oracle.exportApplication(env, readConnection, "APEXLANG");
          const syncId = randomUUID4(), backupId = randomUUID4();
          const baselineDir = ".apexrest/sync/" + targetDigest(env) + "/baselines/" + syncId + "/application";
          const baselineRoot = await syncPath(ctx, baselineDir), backupRoot = await syncPath(ctx, ".apexrest/backups/" + backupId);
          await mkdir7(path11.dirname(baselineRoot), { recursive: true, mode: 448 });
          await privateCopy(exported.directory, baselineRoot);
          const baseline = { directory: baselineDir, files: exported.files, digest: exported.digest };
          await checkSnapshot(ctx, baseline);
          await mkdir7(backupRoot, { recursive: true, mode: 448 });
          await privateCopy(exported.directory, path11.join(backupRoot, "application"));
          await writeJson(path11.join(backupRoot, "backup.json"), {
            schemaVersion: 1,
            backupId,
            targetDigest: targetDigest(env),
            environment: name3,
            digest: exported.digest,
            files: exported.files,
            format: "APEXLANG",
            scope: "full",
            restoreProcedure: "Reviewed APEXlang import; application metadata only. Schema/data recovery is separate."
          });
          await checkSyncBackup(ctx, { backupId, checksum: exported.digest }, targetDigest(env), name3);
          const observedTarget = await this.oracle.verifyTarget(env, readConnection);
          const observedMetadata = await this.oracle.applicationMetadata(env, readConnection);
          if (canonical(target) !== canonical(observedTarget) || canonical(metadata) !== canonical(observedMetadata))
            throw new Fault(
              "SYNC_SERVER_CHANGED",
              "Application changed during sync. Staged artifacts were retained.",
              5
            );
          await this.lease(env, runId, false);
          if (signal?.aborted)
            throw new Fault("CANCELLED", "Sync cancelled before installing sources.", 6, "cancelled");
          const state = {
            schemaVersion: 1,
            syncId,
            revision: (previous?.revision ?? -1) + 1,
            projectRoot: ctx.root,
            projectId: ctx.config.projectId,
            environment: name3,
            targetDigest: targetDigest(env),
            target,
            sourceDir: ctx.config.application.sourceDir,
            toolchainDigest: hash(await readFile11(await contained(ctx.root, ctx.config.toolchain.lockFile))),
            runtimeVersion: VERSION,
            compilerVersion: exported.compiler.version,
            exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
            baseline,
            backup: { backupId, checksum: exported.digest },
            observedMetadata: metadata,
            lastSuccessfulImport: null,
            status: "ready",
            importingRunId: null
          };
          const source2 = await syncPath(ctx, ctx.config.application.sourceDir);
          const refreshKnown = action === "refresh" && previous?.sourceDir === ctx.config.application.sourceDir;
          let normalized = [];
          let adoptedFromRun;
          if (await exists(source2)) {
            const expected = refreshKnown ? checkpoint(previous).files : exported.files;
            const local = await inventory(source2);
            const differences = sourceDifferences(local, expected);
            if (differences.length) {
              let adopt = action === "init" ? await generatedSourceNormalizations(
                source2,
                baselineRoot,
                local,
                expected,
                env.applicationId
              ) : void 0;
              let proof;
              if (!adopt && action === "init") {
                proof = await lastImportProof(ctx, name3, env, local, { target, metadata });
                if (!("refused" in proof)) {
                  adopt = lastImportRewrites(local, expected);
                  adoptedFromRun = proof.runId;
                }
              }
              if (!adopt)
                throw sourceConflict(differences, proof && "refused" in proof ? proof.refused : void 0);
              for (const change of adopt) {
                const target2 = await contained(source2, change.file);
                await assertSourceLease(ctx);
                if (change.action === "removed") await rm4(target2);
                else {
                  await mkdir7(path11.dirname(target2), { recursive: true });
                  await cp3(await contained(baselineRoot, change.file), target2, { force: true });
                }
              }
              const installed = await inventory(source2);
              if (canonical(installed) !== canonical(expected))
                throw sourceConflict(sourceDifferences(installed, expected));
              normalized = adopt;
            }
            if (refreshKnown) {
              const retained = await syncPath(
                ctx,
                ".apexrest/sync/" + targetDigest(env) + "/baselines/" + syncId + "/previous-working-copy"
              );
              const replacement = await syncPath(
                ctx,
                ".apexrest/sync/" + targetDigest(env) + "/baselines/" + syncId + "/new-working-copy"
              );
              await privateCopy(baselineRoot, replacement);
              await store2.write({ ...state, status: "importing", importingRunId: runId });
              await assertSourceLease(ctx);
              await rename(source2, retained);
              try {
                await assertSourceLease(ctx);
                await rename(replacement, source2);
              } catch (error) {
                await rename(retained, source2);
                throw error;
              }
            }
          } else {
            await mkdir7(path11.dirname(source2), { recursive: true });
            const replacement = await syncPath(
              ctx,
              ".apexrest/sync/" + targetDigest(env) + "/baselines/" + syncId + "/new-working-copy"
            );
            await privateCopy(baselineRoot, replacement);
            await store2.write({ ...state, status: "importing", importingRunId: runId });
            await assertSourceLease(ctx);
            await rename(replacement, source2);
          }
          if (previous && previous.targetDigest !== state.targetDigest)
            await store2.write({ ...previous, status: "invalidated", revision: previous.revision + 1 });
          await store2.write(state);
          await this.oracle.discardStage?.(exported.stage);
          return normalized.length ? {
            ...await store2.status(),
            normalized,
            ...adoptedFromRun ? { normalizedFromDeploymentRunId: adoptedFromRun } : {}
          } : store2.status();
        } finally {
          await this.releaseLease(env, runId);
        }
      })
    );
  }
  async releaseLease(env, runId) {
    await new LocalDeploymentControl(env).release(runId);
  }
  /** Planning only reads the target: its reads share one connected SQLcl server. */
  async plan(ctx, name3, options = {}) {
    assertReadable(ctx.root);
    const plan = await withConnectedReads(() => this.planObserved(ctx, name3, options));
    assertReadable(ctx.root);
    await new LocalDeploymentControl(environment(ctx, name3)).registerExisting();
    return plan;
  }
  async planObserved(ctx, name3, options = {}) {
    const configured = name3 && Object.hasOwn(ctx.config.environments, name3) ? ctx.config.environments[name3] : void 0;
    if (configured) await refuseProductionDeployment(configured, name3);
    if (typeof options === "boolean") return this.legacyPlan(ctx, name3, options);
    const requested = importOptions(options);
    if (requested.importMode === "none") return this.databasePlan(ctx, name3);
    const source2 = await contained(ctx.root, ctx.config.application.sourceDir);
    const release = await sourceRelease(source2);
    if (release !== "26.2") {
      if (requested.importMode === "files")
        throw new Fault(
          "PARTIAL_IMPORT_UNSUPPORTED",
          "File import requires an Oracle-exported 26.2 source tree.",
          3
        );
      return this.legacyPlan(ctx, name3);
    }
    const stored = await new SyncStore(ctx, environment(ctx, name3), name3).read();
    if (requested.importMode !== "full" && stored && stored.status !== "invalidated") {
      await new SyncStore(ctx, environment(ctx, name3), name3).validate(stored);
      const sources = await sourceInventory(ctx);
      const local = applicationFiles(ctx, sources);
      const candidates = requested.importMode === "files" ? requested.files : changedFiles(checkpoint(stored).files, local);
      if (!candidates.length || candidates.every((file) => local[file] === checkpoint(stored).files[file])) {
        if (requested.importMode === "auto") {
          const control = new LocalDeploymentControl(environment(ctx, name3));
          const [history, packages] = await Promise.all([
            control.history(),
            control.packages(ctx.config.projectId)
          ]);
          checkMigrations(ctx, sources, history);
          if (history.some((row) => row.status !== "succeeded"))
            throw new Fault(
              "MIGRATION_HISTORY_CONFLICT",
              "Resolve earlier migration outcomes before deployment.",
              5
            );
          const applied = new Map(history.map((row) => [row.version, row.checksum]));
          let pending = false;
          for (const [file, sha] of Object.entries(sources)) {
            if (file.startsWith(ctx.config.database.migrationsDir + "/")) {
              const previous = applied.get(path11.basename(file));
              if (previous && previous !== sha)
                throw new Fault("MIGRATION_HISTORY_CONFLICT", "Applied migration changed.", 5);
              if (!previous) pending = true;
            }
            if (file.startsWith(ctx.config.database.packagesDir + "/") && packages[file] !== sha)
              pending = true;
          }
          if (pending) return this.databasePlan(ctx, name3);
        }
        throw new Fault(
          "NO_LOCAL_CHANGES",
          "No local changes in the requested scope; server freshness was not checked.",
          2
        );
      }
    }
    const env = environment(ctx, name3), connection = await resolveConnection(env.readConnectionRef);
    const observed = this.oracle.versionedTarget ? await this.oracle.versionedTarget(env, connection) : void 0;
    const versions = observed?.versions ?? await this.oracle.targetVersions(connection);
    if (!/^26\.2(?:\.|$)/.test(versions.apexVersion) || !databaseMeetsApex262Minimum(versions.databaseVersion))
      throw new Fault(
        "APEX_VERSION_MISMATCH",
        "APEX 26.2 sources require a qualified 26.2 target and supported database release.",
        3,
        "blocked"
      );
    const partial = requested.importMode === "full" ? { reasons: ["full-import-requested"] } : await this.planFiles(ctx, name3, requested, versions, void 0, observed);
    if ("plan" in partial && partial.plan) return partial.plan;
    if (requested.importMode === "files")
      throw new Fault("PARTIAL_IMPORT_UNSUPPORTED", partial.reasons.join("; "), 3, "blocked", {
        reasons: partial.reasons
      });
    const reuseIdentity = requested.importMode === "full" || !stored || stored.status === "invalidated";
    const full = await this.legacyPlan(ctx, name3, false, true, reuseIdentity ? observed : void 0);
    const plan = {
      ...full,
      schemaVersion: 4,
      scope: "full-application-import",
      mode: full.schemaVersion === 1 ? "full-export" : full.mode,
      backupStrategy: full.schemaVersion === 1 ? "fresh-export" : full.backupStrategy,
      workingCopy: full.schemaVersion === 1 ? null : full.workingCopy,
      composer: full.schemaVersion === 3 ? full.composer : null,
      importSelection: {
        requestedMode: requested.importMode,
        resolvedMode: "full",
        files: [],
        reasons: partial.reasons,
        dependencies: [],
        before: null,
        effective: null,
        capabilities: { ...versions }
      }
    };
    plan.digest = planDigest2(plan);
    return plan;
  }
  async planFiles(ctx, name3, options, versions, desiredSource, observed) {
    const env = environment(ctx, name3);
    if (await isProductionTarget(env)) return { reasons: ["production-requires-full-import"] };
    const store2 = new SyncStore(ctx, env, name3), working = await store2.read();
    if (!working || working.status === "invalidated") return { reasons: ["trusted-sync-baseline-required"] };
    await store2.validate(working);
    const source2 = await syncPath(ctx, ctx.config.application.sourceDir);
    const sources = await sourceInventory(ctx), local = desiredSource ? await inventory(desiredSource) : applicationFiles(ctx, sources);
    const candidates = options.importMode === "files" ? options.files : changedFiles(checkpoint(working).files, local);
    if (candidates.some((file) => !local[file] || !supportedFile(file)))
      return { reasons: ["unsupported-component-files"] };
    const connection = await resolveConnection(env.readConnectionRef);
    const capabilities = await this.oracle.partialImportCapabilities(source2, versions);
    const observation = chooseObservation({
      files: candidates,
      targetDigest: targetDigest(env),
      applicationId: env.applicationId,
      apexVersion: versions.apexVersion,
      compilerVersion: String(capabilities.compilerVersion ?? ""),
      profile: await readExportProfile(ctx, targetDigest(env))
    });
    const exportScope = observation.exportScope;
    if (capabilities.compilerVersion !== working.compilerVersion)
      throw new Fault(
        "SYNC_COMPILER_CHANGED",
        "Refresh the working copy explicitly after a compiler upgrade.",
        5
      );
    const current = await this.fingerprint(
      env,
      connection,
      {
        files: candidates,
        source: desiredSource ?? source2,
        knownFiles: checkpoint(working).files,
        exportScope,
        monitor: {
          ctx,
          target: working.target,
          apexVersion: versions.apexVersion,
          compilerVersion: capabilities.compilerVersion
        }
      },
      observed
    );
    try {
      if (!current.exported) return { reasons: ["existing-application-required"] };
      if (canonical(current.target) !== canonical(working.target))
        throw new Fault("SYNC_SERVER_CHANGED", "Application identity changed since the sync baseline.", 5);
      const remote = { ...checkpoint(working).files };
      const canonicalOnly = await canonicalOnlyChanges(
        ctx,
        checkpoint(working),
        current.exported,
        candidates.filter((file) => current.exported.files[file] !== checkpoint(working).files[file])
      );
      for (const file of candidates) {
        if (canonicalOnly.has(file)) continue;
        if (current.exported.files[file]) remote[file] = current.exported.files[file];
        else delete remote[file];
      }
      const selected = selectImport(checkpoint(working).files, local, remote, options);
      const fallback = (reasons) => {
        if (selected.remoteChanges.length)
          throw new Fault(
            "SYNC_SERVER_CHANGED",
            "The server has changed and this selection needs a full import. Reconcile the observed remote changes before making a full plan.",
            5
          );
        return { reasons };
      };
      if (!capabilities.supported) return fallback(capabilities.reasons);
      if (selected.reasons.length) return fallback(selected.reasons);
      for (const file of selected.files) sqlclToken(file);
      if (current.history.some((row) => row.status !== "succeeded"))
        throw new Fault(
          "MIGRATION_HISTORY_CONFLICT",
          "Resolve earlier migration outcomes before deployment.",
          5
        );
      checkMigrations(ctx, sources, current.history);
      const history = new Map(current.history.map((row) => [String(row.version), row]));
      const packageHistory = await new LocalDeploymentControl(env).packages(ctx.config.projectId);
      const pending = [];
      for (const [file, sha] of Object.entries(sources)) {
        if (file.startsWith(ctx.config.database.packagesDir + "/")) {
          if (packageHistory[file] !== sha) pending.push({ kind: "package", file, sha256: sha });
          continue;
        }
        if (file.startsWith(ctx.config.database.migrationsDir + "/")) {
          const old = history.get(path11.basename(file));
          if (!old) {
            pending.push({ kind: "migration", file, sha256: sha });
            continue;
          }
          if (old.checksum !== sha)
            throw new Fault("MIGRATION_HISTORY_CONFLICT", "Applied migration changed.", 5);
        }
      }
      if (pending.length && !options.mixedFile) return fallback(["database-operations-require-full-import"]);
      pending.sort(operationOrder);
      const mixed = options.mixedFile ? await bindMixed(
        ctx,
        options.mixedFile,
        selected.files,
        sources,
        pending,
        targetDigest(env),
        packageHistory
      ) : null;
      if (mixed) {
        if (!checkpoint(working).files[mixed.manifest.page] || !current.exported.files[mixed.manifest.page])
          return fallback(["existing-page-required"]);
        const first = mixed.manifest.steps.find((s) => pending.some((p) => p.file === s.file));
        if (first) await verifyMixedStep(this.oracle, connection, env.parsingSchema, first, "before");
      }
      const id = randomUUID4(), root = ".apexrest/plans/" + id;
      await overlaySelection(
        await syncPath(ctx, checkpoint(working).directory),
        current.exported.directory,
        candidates.filter((file) => !canonicalOnly.has(file)),
        await syncPath(ctx, root + "/before")
      );
      const beforeFiles = await inventory(await syncPath(ctx, root + "/before"));
      const before = {
        directory: root + "/before",
        files: beforeFiles,
        digest: hash(canonical(beforeFiles))
      };
      const effective = await stageSelection(
        ctx,
        before,
        desiredSource ?? source2,
        selected.files,
        selected.effective,
        root + "/effective"
      );
      const validation = await this.oracle.validate(await syncPath(ctx, effective.directory));
      if (validation.compiler.version !== working.compilerVersion)
        throw new Fault("SYNC_COMPILER_CHANGED", "Compiler changed while validating the import.", 5);
      if (canonical(await sourceInventory(ctx)) !== canonical(sources))
        throw new Fault("SOURCE_DRIFT", "Sources changed during selected-file planning.", 5);
      const risks = await securityChanged(
        { root: await syncPath(ctx, effective.directory), files: effective.files },
        { root: await syncPath(ctx, before.directory), files: before.files }
      ) ? ["authentication-or-authorization-change"] : [];
      await this.keepPlanObservation(ctx, id, current.exported.directory);
      const createdAt = Date.now();
      const plan = {
        schemaVersion: 4,
        mode: "working-copy",
        backupStrategy: "fresh-export",
        workingCopy: this.syncBinding(working),
        composer: await deploymentBinding(ctx),
        id,
        projectId: ctx.config.projectId,
        projectRoot: ctx.root,
        environment: name3,
        createdAt: new Date(createdAt).toISOString(),
        expiresAt: new Date(createdAt + PLAN_LIFETIME_MS).toISOString(),
        sourceDigest: hash(canonical(sources)),
        sources,
        configurationDigest: hash(canonical(ctx.config)),
        toolchainDigest: hash(await readFile11(await contained(ctx.root, ctx.config.toolchain.lockFile))),
        compiler: validation.compiler.version,
        targetDigest: targetDigest(env),
        target: current.target,
        fingerprint: current.fingerprint,
        migrationHistory: current.history,
        packageHistory,
        coordination: coordination(env),
        scope: "selected-file-import",
        operations: [{ kind: "import" }, { kind: "verify" }],
        risks,
        approval: "task-authorized",
        backupRequired: true,
        digest: "0".repeat(64),
        importSelection: {
          // importMode none never reaches file selection (plan() returns a database plan first).
          requestedMode: options.importMode,
          resolvedMode: "files",
          files: selected.files,
          reasons: observation.provenance.kind === "required" ? ["shared-components-require-full-apexlang-observation"] : [],
          dependencies: selected.files.filter((file) => file.startsWith("shared-components/")),
          before,
          effective,
          capabilities,
          readbackPolicy: APEXLANG_EQUIVALENCE_POLICY,
          exportScope,
          observation: {
            strategy: observation.strategy,
            reason: observation.reason,
            provenance: observation.provenance
          }
        }
      };
      if (mixed) {
        const bound = {
          ...plan,
          schemaVersion: 5,
          mixed,
          operations: [...pending, ...plan.operations]
        };
        for (const op of pending)
          bound.risks.push(
            ...migrationRisk(await readFile11(await syncPath(ctx, op.file), "utf8")).map(
              (r) => r + ":" + op.file
            )
          );
        bound.databaseReview = await this.databaseReview(ctx, bound);
        if (bound.databaseReview.operations.some((item2) => item2.dependenciesStatus === "unavailable"))
          throw new Fault(
            "MIXED_DEPENDENCY_UNSUPPORTED",
            "Read the affected database dependencies before mixed deployment.",
            5
          );
        bound.digest = planDigest2(bound);
        return { plan: planV5Schema.parse(bound), reasons: [] };
      }
      plan.digest = planDigest2(plan);
      return { plan, reasons: [] };
    } finally {
      await this.oracle.discardStage?.(current.exported?.stage);
    }
  }
  /**
   * Migrations and changed package scripts only. The target is observed with a fresh export like a
   * full plan, so identity, drift and history checks are unchanged; nothing is backed up or imported.
   * A working copy stays bound (mode `working-copy`) so apply still checks its revision.
   */
  async databasePlan(ctx, name3) {
    const full = await this.legacyPlan(ctx, name3, false, true, void 0, void 0, false);
    const operations = full.operations.filter((o) => o.kind === "migration" || o.kind === "package");
    if (!operations.length)
      throw new Fault(
        "NO_DATABASE_CHANGES",
        "No pending migrations or changed package scripts; nothing to deploy to the database.",
        2
      );
    const plan = { ...full, scope: "database-only", operations, backupRequired: false };
    plan.digest = planDigest2(plan);
    return plan;
  }
  async legacyPlan(ctx, name3, restore = false, fresh = false, observed, backupAlias, applicationImport = true) {
    const env = environment(ctx, name3);
    await refuseProductionDeployment(env, name3);
    const connection = await resolveConnection(env.readConnectionRef);
    const syncStore = new SyncStore(ctx, env, name3), stored = await syncStore.read();
    const working = !restore && stored?.status !== "invalidated" ? stored : null;
    const alias = restore ? backupAlias : ctx.config.application.alias;
    if (working) await syncStore.validate(working);
    if (restore && stored && ["importing", "outcome_unknown"].includes(stored.status))
      throw new Fault("SYNC_BLOCKED", "Reconcile interrupted writes before restore planning.", 5);
    const [targetCheck, sourceCheck, aliasCheck] = await Promise.allSettled([
      working && !fresh ? this.workingFingerprint(ctx, name3, working) : this.fingerprint(env, connection, void 0, observed),
      (async () => {
        const sources2 = await sourceInventory(ctx);
        const startedAt = (/* @__PURE__ */ new Date()).toISOString();
        const validation2 = await this.oracle.validate(
          await contained(ctx.root, ctx.config.application.sourceDir)
        );
        await recordRevision(ctx.root, "validated", {
          revision: revisionOf(sources2),
          startedAt,
          finishedAt: (/* @__PURE__ */ new Date()).toISOString()
        }).catch(() => false);
        const lock2 = await contained(ctx.root, ctx.config.toolchain.lockFile);
        if (!await exists(lock2))
          throw new Fault("TOOLCHAIN_LOCK_REQUIRED", "The project needs its pinned toolchain lock.", 3);
        return { sources: sources2, validation: validation2, lock: lock2 };
      })(),
      // APEX imports an application whose alias another workspace application already uses
      // under a changed alias, which then fails post-import verification. Refuse it here.
      // Only without a sync baseline (a new or first-imported application); the post-import identity
      // check stays the guard, so a failed lookup never blocks planning.
      applicationImport && !working && alias && typeof this.oracle.aliasHolders === "function" ? this.oracle.aliasHolders(env, connection, alias).catch(() => []) : Promise.resolve([])
    ]);
    if (targetCheck.status === "rejected") throw targetCheck.reason;
    if (sourceCheck.status === "rejected") throw sourceCheck.reason;
    if (aliasCheck.status === "rejected") throw aliasCheck.reason;
    if (aliasCheck.value.length)
      throw new Fault(
        "APPLICATION_ALIAS_IN_USE",
        `Alias ${alias} is already used by application ${aliasCheck.value.join(", ")} in workspace ${env.workspace}. APEX would import application ${env.applicationId} under a changed alias and the deployment would fail verification. Choose an unused alias, set it in apexrest.json (application.alias) and in application.apx (alias), then plan again.`,
        5,
        "conflict",
        { alias, usedBy: aliasCheck.value }
      );
    const current = targetCheck.value, { sources, validation, lock } = sourceCheck.value, risks = [];
    if (fresh && working && current.exported) {
      const changed = changedFiles(checkpoint(working).files, current.exported.files);
      const canonicalOnly = await canonicalOnlyChanges(ctx, checkpoint(working), current.exported, changed);
      const remoteChanges = changed.filter((file) => !canonicalOnly.has(file));
      if (remoteChanges.some((file) => applicationFiles(ctx, sources)[file] !== current.exported.files[file]))
        throw new Fault(
          "SYNC_SERVER_CHANGED",
          "A full import would overwrite remote changes. Reconcile the full export first.",
          5
        );
    }
    if (working && validation.compiler.version !== working.compilerVersion)
      throw new Fault(
        "SYNC_COMPILER_CHANGED",
        "SQLcl compiler version changed. Explicit working-copy refresh is required.",
        5
      );
    const operations = [];
    const history = new Map(current.history.map((row) => [String(row.version), row]));
    if (current.history.some((row) => row.status !== "succeeded"))
      throw new Fault(
        "MIGRATION_HISTORY_CONFLICT",
        "An earlier migration has an unresolved outcome. Reconcile it before any new deployment.",
        5
      );
    checkMigrations(ctx, sources, current.history);
    const packageHistory = await new LocalDeploymentControl(env).packages(ctx.config.projectId);
    for (const [file, sha256] of Object.entries(sources)) {
      const migration = file.startsWith(ctx.config.database.migrationsDir + "/");
      const pkg = file.startsWith(ctx.config.database.packagesDir + "/");
      if (!migration && !pkg) continue;
      if (!file.endsWith(".sql"))
        throw new Fault("UNSUPPORTED_DB_SOURCE", "Database execution directories accept .sql files only.", 3);
      const sql = await readFile11(await contained(ctx.root, file), "utf8");
      const runs = migration ? !history.has(path11.basename(file)) : packageHistory[file] !== sha256;
      if (runs) risks.push(...migrationRisk(sql).map((r) => `${r}:${file}`));
      if (migration) {
        const version2 = path11.basename(file);
        if (!/^\d{4,}__[A-Za-z0-9_-]+\.sql$/.test(version2))
          throw new Fault(
            "INVALID_MIGRATION_NAME",
            "Use ordered immutable migration names such as 0001__customers.sql.",
            2
          );
        const previous = history.get(version2);
        if (previous && (previous.checksum !== sha256 || previous.status !== "succeeded"))
          throw new Fault(
            "MIGRATION_HISTORY_CONFLICT",
            "An existing migration changed checksum or has an unresolved outcome.",
            5
          );
        if (!previous) operations.push({ kind: "migration", file, sha256 });
      } else if (runs) operations.push({ kind: "package", file, sha256 });
    }
    const id = randomUUID4();
    if (current.exported) {
      try {
        if (await securityChanged(
          {
            root: await contained(ctx.root, ctx.config.application.sourceDir),
            files: applicationFiles(ctx, sources)
          },
          { root: path11.resolve(ctx.root, current.exported.directory), files: current.exported.files }
        ))
          risks.push("authentication-or-authorization-change");
        if (!working || fresh)
          await this.keepPlanObservation(ctx, id, path11.resolve(ctx.root, current.exported.directory));
      } finally {
        if (!working || fresh)
          await this.oracle.discardStage?.(current.exported.stage);
      }
    }
    operations.sort(operationOrder);
    operations.push({ kind: "import" }, { kind: "verify" });
    const createdAt = Date.now();
    const plan = {
      schemaVersion: 2,
      mode: working ? "working-copy" : "full-export",
      backupStrategy: working && !fresh ? "initial-backup" : "fresh-export",
      workingCopy: working ? this.syncBinding(working) : null,
      id,
      projectId: ctx.config.projectId,
      projectRoot: ctx.root,
      environment: name3,
      createdAt: new Date(createdAt).toISOString(),
      expiresAt: new Date(createdAt + PLAN_LIFETIME_MS).toISOString(),
      sourceDigest: hash(canonical(sources)),
      sources,
      configurationDigest: hash(canonical(ctx.config)),
      toolchainDigest: hash(await readFile11(lock)),
      compiler: validation.compiler.version,
      targetDigest: targetDigest(env),
      target: current.target,
      fingerprint: current.fingerprint,
      migrationHistory: current.history,
      packageHistory,
      coordination: coordination(env),
      scope: "full-application-import",
      operations,
      risks: [...new Set(risks)],
      approval: "task-authorized",
      backupRequired: !!current.target.application,
      digest: "0".repeat(64)
    };
    const composer = await deploymentBinding(ctx);
    plan.databaseReview = await this.databaseReview(ctx, plan);
    const bound = composer ? { ...plan, schemaVersion: 3, composer } : plan;
    bound.digest = planDigest2(bound);
    return bound;
  }
  syncBinding(state) {
    return {
      syncId: state.syncId,
      revision: state.revision,
      baselineDigest: state.baseline.digest,
      checkpointDigest: checkpoint(state).digest,
      backupId: state.backup.backupId,
      backupChecksum: state.backup.checksum
    };
  }
  async checkWorkingPlan(ctx, plan, permitImporting = false) {
    const store2 = new SyncStore(ctx, environment(ctx, plan.environment), plan.environment), state = await store2.read();
    if (plan.restore && state && ["importing", "outcome_unknown"].includes(state.status) && !permitImporting)
      throw new Fault("SYNC_BLOCKED", "Reconcile interrupted imports before restoring.", 5);
    if (state && state.status !== "invalidated" && (!plan.restore || (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files")) {
      if (plan.schemaVersion === 1 || plan.mode !== "working-copy" || canonical(plan.workingCopy) !== canonical(this.syncBinding(state)) || plan.compiler !== state.compilerVersion)
        throw new Fault(
          "SYNC_REPLAN_REQUIRED",
          "Plan does not bind the current working-copy revision. Re-plan.",
          5
        );
      const reviewed = checkpoint(state);
      if (!plan.risks.includes("authentication-or-authorization-change") && !((plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files") && await securityChanged(
        {
          root: await contained(ctx.root, ctx.config.application.sourceDir),
          files: applicationFiles(ctx, plan.sources)
        },
        { root: await syncPath(ctx, reviewed.directory), files: reviewed.files }
      ))
        throw new Fault("PLAN_TAMPERED", "Plan omits an authentication or authorization change.", 5);
      await store2.validate(state, !(permitImporting && state.status === "importing"));
      return state;
    }
    if (plan.schemaVersion !== 1 && plan.mode === "working-copy")
      throw new Fault("SYNC_REPLAN_REQUIRED", "The reviewed working copy is no longer active.", 5);
    return null;
  }
  async checkLocal(ctx, value, permitImporting = false) {
    const plan = parse(deployPlanSchema, value), env = environment(ctx, plan.environment);
    const composer = await deploymentBinding(ctx);
    if (canonical(composer) !== canonical(
      plan.schemaVersion === 3 || plan.schemaVersion === 4 || plan.schemaVersion === 5 ? plan.composer : null
    ))
      throw new Fault(
        "COMPOSITION_REPLAN_REQUIRED",
        "Deployment plan must bind the current materialized Composer generation.",
        5
      );
    if (plan.sourceDigest !== hash(canonical(plan.sources)) || plan.digest !== planDigest2(plan))
      throw new Fault("PLAN_TAMPERED", "Plan digest verification failed.", 5);
    if (plan.projectId !== ctx.config.projectId || plan.projectRoot !== ctx.root || plan.targetDigest !== targetDigest(env))
      throw new Fault("PLAN_TARGET_MISMATCH", "Plan project or target differs from the current request.", 5);
    if (Date.parse(plan.expiresAt) <= Date.now())
      throw new Fault("PLAN_EXPIRED", "Create and review a new plan.", 5);
    const lifetime = Date.parse(plan.expiresAt) - Date.parse(plan.createdAt);
    if (!(lifetime > 0 && lifetime <= PLAN_LIFETIME_MS) || Date.parse(plan.createdAt) > Date.now() + 6e4)
      throw new Fault("PLAN_TAMPERED", "Plan lifetime exceeds the reviewed plan limit.", 5);
    if (plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))) || plan.configurationDigest !== hash(canonical(ctx.config)) || plan.toolchainDigest !== hash(await readFile11(await contained(ctx.root, ctx.config.toolchain.lockFile))))
      throw new Fault("SOURCE_DRIFT", "Sources, configuration or toolchain lock changed after review.", 5);
    const databaseOnly = plan.scope === "database-only";
    if (plan.backupRequired !== (!databaseOnly && Boolean(plan.target.application)))
      throw new Fault("PLAN_TAMPERED", "Backup requirement does not match reviewed target.", 5);
    if (databaseOnly && plan.restore)
      throw new Fault("PLAN_TAMPERED", "A restore always imports the application.", 5);
    if (canonical(plan.coordination) !== canonical(coordination(env)))
      throw new Fault(
        "CONTROL_STORE_CHANGED",
        "Deployment control mode or local history store changed. Re-plan using the original durable state.",
        5
      );
    const expected = [];
    if (!plan.restore) {
      checkMigrations(ctx, plan.sources, plan.migrationHistory);
      const history = new Map(plan.migrationHistory.map((row) => [String(row.version), row]));
      for (const [file, sha256] of Object.entries(plan.sources)) {
        const kind = file.startsWith(ctx.config.database.migrationsDir + "/") ? "migration" : file.startsWith(ctx.config.database.packagesDir + "/") ? "package" : void 0;
        if (!kind) continue;
        if (!file.endsWith(".sql"))
          throw new Fault("UNSUPPORTED_DB_SOURCE", "Database sources must be SQL files.", 5);
        const previous = history.get(path11.basename(file));
        if (kind === "migration" && previous && (previous.checksum !== sha256 || previous.status !== "succeeded"))
          throw new Fault("MIGRATION_HISTORY_CONFLICT", "Migration requires reconciliation.", 5);
        const runs = kind === "migration" ? !previous : plan.packageHistory?.[file] !== sha256;
        if (!runs) continue;
        expected.push({ kind, file, sha256 });
        const risks = migrationRisk(await readFile11(await contained(ctx.root, file), "utf8")).map(
          (r) => `${r}:${file}`
        );
        if (risks.some((r) => !plan.risks.includes(r)))
          throw new Fault("PLAN_TAMPERED", "Plan omits a SQL risk.", 5);
      }
      expected.sort(operationOrder);
    } else if (plan.restore.format !== "APEXLANG") {
      if (!plan.risks.includes(legacyRestoreRisk))
        throw new Fault("PLAN_TAMPERED", "Legacy restore plan omits executable SQL. Create a new plan.", 5);
      const backup = await contained(ctx.root, ".apexrest/backups/" + plan.restore.backupId);
      const metadata = await readJson(await contained(backup, "backup.json"));
      if (metadata.environment !== plan.environment || metadata.targetDigest !== plan.targetDigest)
        throw new Fault("BACKUP_TARGET_MISMATCH", "Backup belongs to another target.", 5);
      if (metadata.format === "APEXLANG" || metadata.digest !== plan.restore.checksum)
        throw new Fault("BACKUP_INVALID", "Legacy backup metadata changed after review.", 5);
      const { file } = await readLegacyRestore(await contained(backup, "application"), plan.restore.checksum);
      if (canonical(plan.databaseReview?.operations ?? []) !== canonical([legacyRestoreOperation(plan.restore.backupId, file)]))
        throw new Fault(
          "PLAN_TAMPERED",
          "Legacy restore plan omits or changes the SQL review. Create a new plan.",
          5
        );
    }
    if (!databaseOnly) expected.push({ kind: "import" }, { kind: "verify" });
    if (databaseOnly && !expected.length)
      throw new Fault("PLAN_TAMPERED", "A database-only plan must run at least one script.", 5);
    if (canonical(expected) !== canonical(plan.operations))
      throw new Fault(
        "PLAN_TAMPERED",
        "Plan operations do not match reviewed sources and migration history.",
        5
      );
    if (plan.schemaVersion === 5) {
      const bound = await bindMixed(
        ctx,
        plan.mixed.file,
        plan.importSelection.files,
        plan.sources,
        expected,
        plan.targetDigest,
        plan.packageHistory
      );
      if (canonical(bound) !== canonical(plan.mixed))
        throw new Fault("PLAN_TAMPERED", "Mixed contract changed after review.", 5);
    }
    await this.checkWorkingPlan(ctx, plan, permitImporting);
    if ((plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files") {
      const selection = plan.importSelection;
      if (selection.before.directory !== ".apexrest/plans/" + plan.id + "/before" || selection.effective.directory !== ".apexrest/plans/" + plan.id + "/effective")
        throw new Fault("PLAN_TAMPERED", "Selected-import artifacts must belong to this plan.", 5);
      await checkSnapshot(ctx, selection.before);
      await checkSnapshot(ctx, selection.effective);
      const working = await this.checkWorkingPlan(ctx, plan, permitImporting);
      const selected = selectImport(
        checkpoint(working).files,
        plan.restore?.format === "APEXLANG" ? selection.effective.files : applicationFiles(ctx, plan.sources),
        selection.before.files,
        {
          importMode: selection.requestedMode,
          ...selection.requestedMode === "files" ? { files: selection.files } : {}
        }
      );
      if (selected.reasons.length || canonical(selected.files) !== canonical(selection.files) || canonical(selected.effective) !== canonical(selection.effective.files))
        throw new Fault("PLAN_TAMPERED", "Selected files do not match the reviewed three-way comparison.", 5);
      if (!plan.risks.includes("authentication-or-authorization-change") && await securityChanged(
        { root: await syncPath(ctx, selection.effective.directory), files: selection.effective.files },
        { root: await syncPath(ctx, selection.before.directory), files: selection.before.files }
      ))
        throw new Fault(
          "PLAN_TAMPERED",
          "Selected import omits its authentication or authorization risk.",
          4,
          "blocked"
        );
    }
    return { plan, env };
  }
  /** Acquire or re-confirm local schema ownership. No Oracle objects are touched. */
  async lease(env, runId, acquire) {
    const control = new LocalDeploymentControl(env);
    if (acquire) await control.acquire(runId);
    else await control.assertOwner(runId);
  }
  async apply(ctx, value, signal, progress) {
    return withSqlclTimings(() => withConnectedReads(() => this.applyObserved(ctx, value, signal, progress)));
  }
  async applyObserved(ctx, value, signal, progress) {
    const applyTimingStart = sqlclTimings().length;
    const { env, plan } = await spanned(
      "setup",
      async () => {
        const checked = await this.checkLocal(ctx, value);
        await refuseProductionDeployment(checked.env, checked.plan.environment, checked.plan.targetDigest);
        const locality = checked.plan.risks.length ? await this.localTarget(ctx, checked.plan) : { local: false };
        await authorizePlan(ctx, checked.plan, checked.env, locality.local);
        await this.oracle.requireMutationSupport();
        return checked;
      },
      { stage: "apply" }
    );
    const runId = randomUUID4();
    const waiting = openSpan("ownershipWait");
    return withSourceWriter(ctx, async () => {
      waiting.end();
      await this.lease(env, runId, true);
      try {
        return await this.applyLocked(ctx, value, runId, signal, progress, applyTimingStart);
      } finally {
        const control = new LocalDeploymentControl(env);
        const owner = await control.owner();
        if (owner?.runId === runId && owner.phase !== "writing") await control.release(runId);
      }
    });
  }
  async applyLocked(ctx, value, runId, signal, progress, applyTimingStart = 0) {
    if (signal?.aborted)
      throw new Fault("CANCELLED", "Deployment cancelled before execution.", 6, "cancelled");
    const { plan, env } = await this.checkLocal(ctx, value);
    const selection = (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files" ? plan.importSelection : null;
    const scoped = selection?.exportScope !== void 0 ? {
      files: selection.files,
      source: await syncPath(ctx, selection.effective.directory),
      knownFiles: selection.before.files,
      exportScope: selection.exportScope
    } : void 0;
    const fresh = plan.schemaVersion !== 1 && plan.backupStrategy === "fresh-export";
    const readConnection = await resolveConnection(env.readConnectionRef), deployConnection = await resolveConnection(env.deployConnectionRef);
    let working = await this.checkWorkingPlan(ctx, plan);
    const syncStore = new SyncStore(ctx, env, plan.environment);
    const prepare = !plan.restore && plan.scope !== "database-only" && !!this.oracle.prepareImport;
    const runDir = path11.join(ctx.root, ".apexrest/deployments", runId);
    const importDirectory = prepare && selection ? path11.join(runDir, "snapshot", ctx.config.application.sourceDir) : void 0;
    if (importDirectory) await mkdir7(importDirectory, { recursive: true, mode: 448 });
    const preparing = prepare ? openSpan("compilerPreparation", void 0, { background: true }) : void 0;
    const warmImport = prepare ? await this.oracle.prepareImport(
      await contained(ctx.root, ctx.config.application.sourceDir),
      deployConnection,
      importDirectory
    ).catch(() => void 0) : void 0;
    const ready = warmImport?.ready;
    if (!warmImport) preparing?.end({ prepared: false });
    else if (ready)
      void ready.then(
        (usable) => preparing?.end({ prepared: usable !== false }),
        (error) => preparing?.fail(error)
      );
    else preparing?.end({ prepared: true });
    try {
      return await this.applyPrepared(
        ctx,
        plan,
        env,
        runId,
        selection,
        scoped,
        fresh,
        working,
        signal,
        progress,
        applyTimingStart
      );
    } finally {
      await warmImport?.close().catch(() => {
      });
      for (let directory = importDirectory; directory && directory.startsWith(runDir); directory = path11.dirname(directory)) {
        try {
          await rmdir(directory);
        } catch {
          break;
        }
      }
    }
  }
  async applyPrepared(ctx, plan, env, runId, selection, scoped, fresh, working, signal, progress, applyTimingStart) {
    const readConnection = await resolveConnection(env.readConnectionRef), deployConnection = await resolveConnection(env.deployConnectionRef);
    const syncStore = new SyncStore(ctx, env, plan.environment);
    const freshTarget = (async () => {
      if (working && !selection && !fresh) return this.workingFingerprint(ctx, plan.environment, working);
      const kept = fresh ? await this.planObservation(ctx, plan, env, readConnection, !!selection) : null;
      return kept ?? this.fingerprint(env, readConnection, scoped);
    })();
    const observing = openSpan("targetObservation");
    const [deployTargetCheck, fingerprintCheck, capabilityCheck] = await Promise.allSettled([
      canonical(readConnection) === canonical(deployConnection) ? freshTarget.then((observation) => observation.target) : this.oracle.verifyTarget(env, deployConnection),
      freshTarget,
      this.oracle.requireCapability("import")
    ]);
    observing.end({
      observation: fingerprintCheck.status === "fulfilled" && "kept" in fingerprintCheck.value ? "retained-plan-observation" : working && !selection && !fresh ? "working-copy" : "fresh-export"
    });
    const liveStage = (!working || selection || fresh) && fingerprintCheck.status === "fulfilled" ? fingerprintCheck.value.exported?.stage : void 0;
    let backupSource = null;
    let backupOrigin;
    try {
      if (deployTargetCheck.status === "rejected") throw deployTargetCheck.reason;
      if (fingerprintCheck.status === "rejected") throw fingerprintCheck.reason;
      const live = fingerprintCheck.value;
      if (live.fingerprint !== plan.fingerprint)
        throw new Fault("TARGET_DRIFT", "Target or migration history changed after review.", 5);
      if (fresh && live.exported) {
        backupOrigin = "kept" in live ? "retained-plan-observation" : "start-observation-export";
        if ("kept" in live)
          backupSource = {
            directory: planObservationDirectory(plan.id),
            files: live.exported.files,
            digest: live.exported.digest
          };
        else {
          await rm4(await syncPath(ctx, planObservationDirectory(plan.id)), { recursive: true, force: true });
          backupSource = await persistSnapshot(
            ctx,
            live.exported.directory,
            planObservationDirectory(plan.id)
          );
        }
      }
      if (canonical(live.target) !== canonical(plan.target) || canonical(live.history) !== canonical(plan.migrationHistory))
        throw new Fault("PLAN_TAMPERED", "Plan target or migration history differs from the live target.", 5);
      if (!working && !plan.restore && live.exported && !plan.risks.includes("authentication-or-authorization-change") && await securityChanged(
        {
          root: await contained(ctx.root, ctx.config.application.sourceDir),
          files: applicationFiles(ctx, plan.sources)
        },
        { root: live.exported.directory, files: live.exported.files }
      ))
        throw new Fault("PLAN_TAMPERED", "Plan omits an authentication or authorization change.", 5);
    } finally {
      await this.oracle.discardStage?.(liveStage);
    }
    const liveApplication = fingerprintCheck.value.target.application ?? deployTargetCheck.value.application;
    if (capabilityCheck.status === "rejected") throw capabilityCheck.reason;
    const capability = capabilityCheck.value;
    if (capability.version !== plan.compiler)
      throw new Fault("COMPILER_DRIFT", "SQLcl version changed after plan.", 5);
    if ((plan.schemaVersion === 4 || plan.schemaVersion === 5) && !selection && plan.importSelection.capabilities.apexVersion) {
      const versions = await this.oracle.targetVersions(readConnection);
      if (canonical(versions) !== canonical(plan.importSelection.capabilities))
        throw new Fault("TARGET_DRIFT", "Target release changed after the full-import plan.", 5);
    }
    if (selection) {
      const observed = await this.oracle.partialImportCapabilities(
        await syncPath(ctx, selection.effective.directory),
        fingerprintCheck.value.versions ?? await this.oracle.targetVersions(readConnection)
      );
      if (!observed.supported || canonical(observed) !== canonical(selection.capabilities))
        throw new Fault("COMPILER_DRIFT", "Selected-import capabilities changed after planning.", 5);
    }
    if (signal?.aborted)
      throw new Fault("CANCELLED", "Deployment cancelled before lease acquisition.", 6, "cancelled");
    const runs = path11.join(ctx.root, ".apexrest/deployments"), runDir = path11.join(runs, runId);
    await mkdir7(runDir, { recursive: true, mode: 448 });
    let state = "planned", writeStarted = false, importConfirmed = false, importRejected = false, scriptRejected = false, syncMarked = false, syncSucceeded = false;
    const mixed = plan.schemaVersion === 5 ? plan.mixed : void 0;
    const committedScripts = [];
    let sqlPending = false, apexSubmitted = false;
    let freshBackupId = null;
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    let timingCursor = applyTimingStart;
    const revisionStartedAt = (/* @__PURE__ */ new Date()).toISOString();
    const recordRunRevision = async (nextState, details) => {
      const revision = plan.sourceDigest;
      const kind = nextState === "migrating" ? "importing" : nextState === "succeeded" ? "deployed" : nextState === "failed" ? "failed" : void 0;
      if (!revision || !kind) return;
      try {
        const code = details?.code;
        await recordRevision(ctx.root, kind, {
          revision,
          startedAt: revisionStartedAt,
          finishedAt: (/* @__PURE__ */ new Date()).toISOString(),
          environment: plan.environment,
          runId,
          ...kind === "failed" && typeof code === "string" ? { detail: { code } } : {}
        });
      } catch {
      }
    };
    let readback;
    const record = async (nextState, details = {}) => {
      assertTransition(state, nextState);
      const timingPhase = state;
      state = nextState;
      if (nextState === "verifying") readback = openSpan("readback");
      else if (timingPhase === "verifying" && nextState === "succeeded") readback?.end();
      else if (timingPhase === "verifying")
        readback?.fail(new Fault(nextState === "failed" ? "FAILED" : "OUTCOME_UNKNOWN", "", 1, nextState));
      const terminal = ["succeeded", "failed", "outcome_unknown"].includes(nextState);
      const trace = correlationId();
      try {
        progress?.(nextState);
      } catch {
      }
      const event = {
        runId,
        planId: plan.id,
        planDigest: plan.digest,
        targetDigest: plan.targetDigest,
        state,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        ...trace ? { correlationId: trace } : {},
        details: {
          ...details,
          sqlclTimings: sqlclTimings().slice(timingCursor),
          timingPhase,
          // The operation spans so far, on the run's last event (unfinished ones without an end).
          ...terminal && trace ? { operations: traceReport() } : {}
        }
      };
      timingCursor = sqlclTimings().length;
      await appendJournal(runDir, event);
      await recordRunRevision(nextState, details);
    };
    const writes = writeJournal(runDir, runId, plan);
    await writeJson(path11.join(runDir, "plan.json"), plan);
    await record("approved");
    await this.lease(env, runId, false);
    try {
      await record("backing_up");
      const backingUp = openSpan("backup");
      working = await this.checkWorkingPlan(ctx, plan);
      if (working) await checkSyncBackup(ctx, working.backup, plan.targetDigest, plan.environment);
      const databaseOnly = plan.scope === "database-only";
      backingUp.set({
        path: databaseOnly || !(plan.backupRequired || liveApplication) ? "none" : working && !selection && !fresh ? "working-copy-baseline" : backupSource ? backupOrigin ?? "retained-plan-observation" : "fresh-export"
      });
      if (!databaseOnly && (plan.backupRequired || liveApplication) && (!working || selection || fresh)) {
        const backup = backupSource ?? await spanned(
          "backupExport",
          () => this.oracle.exportApplication(env, readConnection, "APEXLANG"),
          void 0,
          backingUp.id
        );
        const copying = openSpan("backupCopyHash", void 0, { parent: backingUp.id });
        try {
          const backupId = randomUUID4(), directory = path11.join(ctx.root, ".apexrest/backups", backupId);
          await mkdir7(directory, { recursive: true, mode: 448 });
          const backupPath = backup.directory.startsWith(".apexrest/") ? await syncPath(ctx, backup.directory) : backup.directory;
          await privateCopy(backupPath, path11.join(directory, "application"));
          const files = await inventory(path11.join(directory, "application"));
          if (!scoped && !Object.keys(files).length || hash(canonical(files)) !== backup.digest)
            throw new Fault("BACKUP_INVALID", "Backup copy failed checksum verification.", 1);
          await writeJson(path11.join(directory, "backup.json"), {
            schemaVersion: 1,
            backupId,
            runId,
            planDigest: plan.digest,
            targetDigest: plan.targetDigest,
            environment: plan.environment,
            digest: backup.digest,
            files,
            format: "APEXLANG",
            scope: scoped ? "selected" : "full",
            ...scoped ? { selectedFiles: scoped.files, absentFiles: scoped.files.filter((file) => !files[file]) } : {},
            ...typeof liveApplication?.alias === "string" ? { alias: liveApplication.alias } : {},
            restoreProcedure: "Reviewed APEXlang import in the recorded scope; newly created components have no previous source to restore. Schema/data recovery is separate."
          });
          freshBackupId = backupId;
          await writeJson(path11.join(runDir, "backup.json"), {
            backupId,
            checksum: backup.digest,
            targetDigest: plan.targetDigest
          });
          copying.end({ files: Object.keys(files).length });
        } catch (error) {
          copying.fail(error);
          throw error;
        } finally {
          await this.oracle.discardStage?.(backup.stage);
        }
      }
      backingUp.end();
      await this.checkLocal(ctx, plan);
      if ((!working || selection) && !fresh) {
        const after = await spanned("backupDriftCheck", () => this.fingerprint(env, readConnection, scoped));
        try {
          if (after.fingerprint !== plan.fingerprint)
            throw new Fault("TARGET_DRIFT", "Target changed during backup.", 5);
        } finally {
          await this.oracle.discardStage?.(after.exported?.stage);
        }
      }
      const snapshot2 = path11.join(runDir, "snapshot");
      await freezeSources(ctx, snapshot2, plan.sources, selection?.effective ?? void 0, controller.signal);
      if (plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))))
        throw new Fault("SOURCE_DRIFT", "Reviewed sources changed during freeze.", 5);
      if (controller.signal.aborted)
        throw new Fault("CANCELLED", "Deployment cancelled before writes.", 6, "cancelled");
      if (working && !databaseOnly) {
        await syncStore.lock(async () => {
          await this.checkWorkingPlan(ctx, plan);
          await syncStore.write({ ...working, status: "importing", importingRunId: runId });
          syncMarked = true;
        });
      }
      const expectedPackages = { ...plan.packageHistory };
      const mixedChecks = async (file, phase2) => {
        if (!mixed) return;
        const step2 = mixed.manifest.steps.find((s) => s.file === file);
        if (!step2) throw new Fault("MIXED_DEPENDENCY_UNSUPPORTED", "Missing reviewed script dependency.", 5);
        const binding = journalBinding(runId, plan);
        try {
          const evidence = await spanned(
            "dependencyCheck",
            () => verifyMixedStep(this.oracle, readConnection, env.parsingSchema, step2, phase2, controller.signal),
            { phase: phase2 }
          );
          await appendJournal(
            runDir,
            {
              ...binding,
              state: "dependency",
              at: (/* @__PURE__ */ new Date()).toISOString(),
              status: "confirmed",
              ...evidence
            },
            false
          );
        } catch (error) {
          await appendJournal(
            runDir,
            {
              ...binding,
              state: "dependency",
              at: (/* @__PURE__ */ new Date()).toISOString(),
              status: "failed",
              phase: phase2,
              file,
              checksum: step2.checksum
            },
            false
          );
          throw error;
        }
      };
      if (mixed) {
        if (!freshBackupId || !selection)
          throw new Fault(
            "BACKUP_INVALID",
            "Mixed execution needs the selected application backup before SQL.",
            5
          );
        if (canonical(await this.databaseReview(ctx, plan)) !== canonical(plan.databaseReview))
          throw new Fault("TARGET_DRIFT", "Database dependencies or locality changed since review.", 5);
      }
      const completedMigrations = [];
      const checkBeforeImport = () => spanned("prewriteObservation", checkBeforeImportNow);
      const checkBeforeImportNow = async () => {
        if (mixed && canonical(await new LocalDeploymentControl(env).packages(plan.projectId)) !== canonical(expectedPackages))
          throw new Fault("TARGET_DRIFT", "Package history changed before submission.", 5);
        if (selection && plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))))
          throw new Fault("SOURCE_DRIFT", "Reviewed sources changed before submission.", 5);
        const sameConnection = canonical(readConnection) === canonical(deployConnection);
        const observation = working && !selection && !fresh ? await this.workingFingerprint(
          ctx,
          plan.environment,
          working,
          sameConnection ? deployConnection : readConnection
        ) : await this.fingerprint(env, readConnection, scoped);
        try {
          const expectedHistory = [...plan.migrationHistory, ...completedMigrations].sort(
            (a, b) => String(a.version).localeCompare(String(b.version))
          );
          if (canonical(observation.history) !== canonical(expectedHistory))
            throw new Fault("TARGET_DRIFT", "Migration history changed before import.", 5);
          const fingerprint = completedMigrations.length ? hash(
            canonical({
              target: observation.target,
              history: plan.migrationHistory,
              ..."metadata" in observation ? { metadata: observation.metadata } : { exportDigest: observation.exported?.digest ?? null }
            })
          ) : observation.fingerprint;
          if (fingerprint !== plan.fingerprint)
            throw new Fault("TARGET_DRIFT", "Target changed before import.", 5);
          if (!sameConnection) await this.oracle.verifyTarget(env, deployConnection);
        } finally {
          if (!working || selection || fresh)
            await this.oracle.discardStage?.(observation.exported?.stage);
        }
      };
      if (plan.operations.some((o) => ["migration", "package"].includes(o.kind))) await checkBeforeImport();
      await writes.prepare();
      await record("migrating");
      await new LocalDeploymentControl(env).markWriting(runId);
      const scripts = plan.operations.filter((o) => ["migration", "package"].includes(o.kind));
      const scripting = scripts.length ? openSpan("scripts", { count: scripts.length }) : void 0;
      const scriptSession = scripts.length > 1 ? await this.oracle.prepareScripts?.(deployConnection).catch(() => void 0) : void 0;
      try {
        for (const operation of scripts) {
          if (controller.signal.aborted)
            throw new Fault(
              "LEASE_OR_CANCELLATION",
              "Execution was interrupted.",
              6,
              writeStarted ? "outcome_unknown" : "cancelled"
            );
          await this.lease(env, runId, false);
          const file = await syncPath(ctx, path11.join(snapshot2, operation.file));
          if (mixed) {
            if (committedScripts.length) await checkBeforeImport();
            const step2 = mixed.manifest.steps.find((s) => s.file === operation.file);
            for (const predecessor of step2.requires) await mixedChecks(predecessor, "after");
            await mixedChecks(operation.file, "before");
          }
          if (hash(await readFile11(file)) !== operation.sha256)
            throw new Fault("SOURCE_DRIFT", "Frozen database script changed before execution.", 5);
          if (operation.kind === "migration")
            await new LocalDeploymentControl(env).migration(
              runId,
              path11.basename(file),
              operation.sha256,
              "started"
            );
          sqlPending = true;
          await writes.submit(operation);
          writeStarted = true;
          const marker = scriptCompletionMarker();
          let executed;
          try {
            executed = await spanned(
              "databaseStep",
              () => this.oracle.session(
                `@${sqlclToken(file)}
prompt ${marker}`,
                deployConnection,
                true,
                controller.signal,
                void 0,
                "text",
                SCRIPT_RESTRICT_LEVEL,
                false,
                "session",
                scriptSession?.usable ? scriptSession : void 0
              ),
              { kind: operation.kind }
            );
          } catch (error) {
            if (error instanceof Fault && error.code === "ORACLE_COMMAND_FAILED" && scriptCompleted(error.message, marker) && !CONNECTION_LOST.test(error.message) && !controller.signal.aborted) {
              await writes.finish(operation.kind === "package" ? "rejected" : "confirmed");
              scriptRejected = true;
              const report = error.message.replace(marker, "").trim();
              if (operation.kind === "package")
                throw new Fault(
                  "PACKAGE_SCRIPT_FAILED",
                  `${path11.basename(file)} ran to completion and Oracle reported errors; it is not recorded as applied. Fix the script and ship again.
${report}`.slice(
                    0,
                    6e3
                  ),
                  1,
                  "failed",
                  { file: operation.file }
                );
              await new LocalDeploymentControl(env).migration(
                runId,
                path11.basename(file),
                operation.sha256,
                "succeeded"
              );
              throw new Fault(
                "MIGRATION_COMPILED_WITH_ERRORS",
                `${path11.basename(file)} ran every statement and is recorded as applied, but Oracle reported errors such as objects compiled with errors. It will not run again: add a new migration that fixes the reported objects (for example CREATE OR REPLACE), then ship again.
${report}`.slice(
                  0,
                  6e3
                ),
                1,
                "failed",
                { file: operation.file }
              );
            }
            throw error;
          }
          if (!scriptCompleted(executed?.output, marker))
            throw new Fault(
              "SCRIPT_INCOMPLETE",
              `SQLcl did not confirm that ${path11.basename(file)} ran to completion.`,
              6,
              "outcome_unknown"
            );
          await writes.finish("confirmed");
          committedScripts.push({ file: operation.file, checksum: operation.sha256 });
          if (operation.kind === "package")
            await new LocalDeploymentControl(env).packageApplied(
              runId,
              ctx.config.projectId,
              operation.file,
              operation.sha256
            );
          if (operation.kind === "migration") {
            await new LocalDeploymentControl(env).migration(
              runId,
              path11.basename(file),
              operation.sha256,
              "succeeded"
            );
            completedMigrations.push({
              version: path11.basename(file),
              checksum: operation.sha256,
              status: "succeeded",
              run_id: runId
            });
          }
          if (operation.kind === "package") expectedPackages[operation.file] = operation.sha256;
          sqlPending = false;
          await mixedChecks(operation.file, "after");
        }
        if (mixed)
          for (const step2 of mixed.manifest.steps) {
            if (!committedScripts.some((s) => s.file === step2.file)) await mixedChecks(step2.file, "after");
          }
        scripting?.end();
      } catch (error) {
        scripting?.fail(error);
        throw error;
      } finally {
        await scriptSession?.close();
      }
      if (databaseOnly) {
        await this.oracle.verifyTarget(env, readConnection);
        await record("succeeded");
        return { runId, state, directory: runDir };
      }
      await record("importing");
      await this.lease(env, runId, false);
      const previousAlias = plan.target.application?.alias;
      const expectedAlias = plan.restore ? plan.restore.alias ?? (typeof previousAlias === "string" ? previousAlias : ctx.config.application.alias) : ctx.config.application.alias;
      if (plan.restore && plan.restore.format !== "APEXLANG") {
        const backupRoot = await contained(
          ctx.root,
          ".apexrest/backups/" + plan.restore.backupId + "/application"
        );
        const { file, bytes: bytes2 } = await readLegacyRestore(backupRoot, plan.restore.checksum);
        await atomicWrite(path11.join(runDir, "restore", file), bytes2);
        const restoredSync = await syncStore.read();
        if (restoredSync && restoredSync.status !== "invalidated")
          await syncStore.lock(
            () => syncStore.write({ ...restoredSync, status: "invalidated", revision: restoredSync.revision + 1 })
          );
        await checkBeforeImport();
        if (controller.signal.aborted)
          throw new Fault("CANCELLED", "Deployment cancelled before import.", 6, "cancelled");
        await writes.submit({ kind: "import" });
        apexSubmitted = true;
        writeStarted = true;
        await spanned(
          "importSubmission",
          () => this.oracle.restoreApplication(env, deployConnection, bytes2, controller.signal),
          { kind: "restore" }
        );
      } else {
        if (plan.restore && hash(
          canonical(
            await inventory(
              await syncPath(ctx, ".apexrest/backups/" + plan.restore.backupId + "/application")
            )
          )
        ) !== plan.restore.checksum)
          throw new Fault("BACKUP_INVALID", "Restore source changed after approval.", 5);
        if (selection && canonical(await inventory(path11.join(snapshot2, ctx.config.application.sourceDir))) !== canonical(selection.effective.files))
          throw new Fault("SOURCE_DRIFT", "Frozen selected source changed before import.", 5);
        if (controller.signal.aborted)
          throw new Fault("CANCELLED", "Deployment cancelled before import.", 6, "cancelled");
        let importSource = path11.join(snapshot2, ctx.config.application.sourceDir);
        if (plan.restore && !selection) {
          const frozen = path11.join(runDir, "restore");
          await privateCopy(
            await syncPath(ctx, ".apexrest/backups/" + plan.restore.backupId + "/application"),
            frozen
          );
          if (hash(canonical(await inventory(frozen))) !== plan.restore.checksum)
            throw new Fault("BACKUP_INVALID", "Restore copy changed.", 5);
          importSource = frozen;
          const restoredSync = await syncStore.read();
          if (restoredSync && restoredSync.status !== "invalidated")
            await syncStore.lock(
              () => syncStore.write({
                ...restoredSync,
                status: "invalidated",
                revision: restoredSync.revision + 1
              })
            );
        }
        await checkBeforeImport();
        if (selection && canonical(await inventory(importSource)) !== canonical(selection.effective.files))
          throw new Fault("SOURCE_DRIFT", "Frozen selected source changed before import.", 5);
        const composer = (plan.schemaVersion === 3 || plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.composer;
        if (!plan.restore && composer) {
          try {
            await verifyDeploymentPredicates(
              ctx,
              composer,
              env,
              readConnection,
              this.oracle,
              controller.signal
            );
          } catch (error) {
            importRejected = true;
            throw error;
          }
        }
        if (controller.signal.aborted)
          throw new Fault("CANCELLED", "Deployment cancelled before import.", 6, "cancelled");
        await writes.submit({ kind: "import" });
        apexSubmitted = true;
        writeStarted = true;
        const importTimings = sqlclTimings().length;
        const importing = openSpan("importSubmission", { kind: selection ? "selected-files" : "full" });
        try {
          await this.oracle.importApplication(
            plan.restore && !selection ? {
              ...ctx,
              config: { ...ctx.config, application: { ...ctx.config.application, alias: expectedAlias } }
            } : ctx,
            env,
            deployConnection,
            importSource,
            controller.signal,
            selection?.files
          );
          const timing = sqlclTimings().slice(importTimings).find((entry2) => entry2.label === "import");
          importing.end(
            timing ? {
              transport: timing.transport,
              reusedServer: timing.reused,
              ...timing.connectMs !== null ? { connectMs: Math.round(timing.connectMs) } : {},
              ...timing.spawnMs !== null ? { spawnMs: Math.round(timing.spawnMs) } : {},
              executeMs: Math.round(timing.executeMs)
            } : void 0
          );
        } catch (error) {
          importing.fail(error);
          if (!(error instanceof Fault) || error.code !== "ORACLE_COMMAND_FAILED" || CONNECTION_LOST.test(error.message) || controller.signal.aborted)
            throw error;
          try {
            await checkBeforeImport();
          } catch {
            throw error;
          }
          await writes.finish("rejected");
          importRejected = true;
          throw new Fault(
            "IMPORT_REJECTED",
            `Oracle rejected the import and the target is unchanged (confirmed by a fresh read). Fix the reported source and ship again.
${error.message}`,
            1,
            "failed",
            { ...error.details, targetUnchanged: true }
          );
        }
      }
      await writes.finish("confirmed");
      importConfirmed = true;
      const recordsImport = !plan.restore && !selection;
      let serverSnapshot = null;
      let target;
      let postImportMetadata;
      try {
        await record("verifying");
        if (working) {
          const observed = await this.oracle.targetWithMetadata(env, readConnection);
          target = observed.target;
          postImportMetadata = observed.metadata;
        } else if (recordsImport && typeof this.oracle.targetWithMetadata === "function") {
          try {
            const observed = await this.oracle.targetWithMetadata(env, readConnection);
            target = observed.target;
            postImportMetadata = observed.metadata;
          } catch {
            target = await this.oracle.verifyTarget(env, readConnection);
          }
        } else target = await this.oracle.verifyTarget(env, readConnection);
        if (!target.application || String(target.application.alias).toLowerCase() !== String(expectedAlias).toLowerCase())
          throw new Fault(
            "POST_DEPLOY_IDENTITY_FAILED",
            target.application ? `Application ${env.applicationId} was imported with alias ${String(target.application.alias)}, not ${String(expectedAlias)}: another application in workspace ${env.workspace} probably uses that alias. Change application.alias in apexrest.json and application.apx to an unused alias, then ship again.` : `Application ${env.applicationId} was not found in workspace ${env.workspace} after the import.`,
            1,
            "failed",
            {
              deploymentRunId: runId,
              expectedAlias: String(expectedAlias),
              ...target.application ? { observedAlias: String(target.application.alias) } : {}
            }
          );
        if (selection) {
          const observed = scoped ? await this.oracle.exportSelection(
            env,
            readConnection,
            scoped.files,
            scoped.source,
            selection.effective.files,
            scoped.exportScope
          ) : await this.oracle.exportApplication(env, readConnection, "APEXLANG");
          try {
            serverSnapshot = await persistSnapshot(
              ctx,
              observed.directory,
              ".apexrest/deployments/" + runId + "/server/" + ctx.config.application.sourceDir
            );
            const comparison = selection.readbackPolicy && APEXLANG_EQUIVALENCE_POLICIES.includes(selection.readbackPolicy) ? await compareApplicationExports(
              await syncPath(ctx, selection.effective.directory),
              await syncPath(ctx, serverSnapshot.directory),
              scoped ? pickFiles(selection.effective.files, selection.files) : selection.effective.files,
              serverSnapshot.files,
              selection.files
            ) : {
              equivalent: canonical(serverSnapshot.files) === canonical(selection.effective.files),
              policy: "exact-bytes",
              normalizations: []
            };
            await writeJson(path11.join(runDir, "readback-verification.json"), {
              ...comparison,
              scope: scoped ? "selected" : "full",
              sourceObservationScope: selection.exportScope ?? "full",
              verifiedFiles: selection.files,
              unselectedServerContentChecked: !scoped
            });
            if (!comparison.equivalent)
              throw new Fault(
                "POST_DEPLOY_CONTENT_FAILED",
                "Import confirmed but readback differs from the reviewed result; reconcile the retained server snapshot.",
                5
              );
            if (scoped) {
              const mergedDirectory = ".apexrest/deployments/" + runId + "/snapshot/" + ctx.config.application.sourceDir;
              await overlaySelection(
                await syncPath(ctx, selection.before.directory),
                observed.directory,
                selection.files,
                await syncPath(ctx, mergedDirectory)
              );
              const mergedFiles = await inventory(await syncPath(ctx, mergedDirectory));
              serverSnapshot = {
                directory: mergedDirectory,
                files: mergedFiles,
                digest: hash(canonical(mergedFiles))
              };
            }
          } finally {
            await this.oracle.discardStage?.(observed.stage);
          }
        }
      } catch (error) {
        if (error instanceof Fault) throw error;
        throw new Fault(
          "POST_DEPLOY_VERIFICATION_FAILED",
          `Import was confirmed but verification failed: ${error instanceof Error ? error.message : "unexpected error"}`,
          1
        );
      }
      if (working) {
        await this.completeWorkingCopy(
          ctx,
          plan,
          env,
          runId,
          working,
          target,
          serverSnapshot,
          postImportMetadata
        );
        syncSucceeded = true;
      }
      if (recordsImport && postImportMetadata) {
        try {
          const files = applicationFiles(ctx, plan.sources);
          await writeJson(
            path11.join(runDir, POST_IMPORT_FILE),
            postImportSchema.parse({
              schemaVersion: 1,
              runId,
              planDigest: plan.digest,
              projectId: plan.projectId,
              projectRoot: plan.projectRoot,
              environment: plan.environment,
              targetDigest: plan.targetDigest,
              sourceDir: ctx.config.application.sourceDir,
              applicationDigest: hash(canonical(files)),
              target,
              metadata: postImportMetadata,
              observedAt: (/* @__PURE__ */ new Date()).toISOString()
            })
          );
        } catch {
        }
      }
      await record("succeeded");
      return { runId, state, directory: runDir, ...freshBackupId ? { backupId: freshBackupId } : {} };
    } catch (error) {
      if (mixed && committedScripts.length && !apexSubmitted && !sqlPending) importRejected = true;
      if (mixed && committedScripts.length && error instanceof Fault) {
        error.details = {
          ...error.details,
          committedScripts,
          apexSubmitted,
          backupId: freshBackupId,
          backupScope: "APEX metadata only"
        };
        error.message += " Database steps were completed. The selected APEX backup does not restore schema or business data.";
      }
      await writes.finish("unknown").catch(() => {
      });
      const unknown = writeStarted && !importRejected && !scriptRejected && (!importConfirmed || !(error instanceof Fault) || error.exitCode === 6);
      const applicationWritten = writeStarted && !importRejected && !scriptRejected;
      if (working && syncMarked) {
        try {
          await syncStore.lock(async () => {
            const owned = await syncStore.read();
            if (!owned || owned.importingRunId !== runId && owned.lastSuccessfulImport?.runId !== runId)
              throw new Error("Sync ownership changed during failure recording.");
            const status = unknown ? "outcome_unknown" : applicationWritten ? "verification_failed" : "ready";
            await syncStore.write(
              syncSucceeded || owned.lastSuccessfulImport?.runId === runId ? { ...owned, status, importingRunId: status === "ready" ? null : runId } : { ...working, importingRunId: applicationWritten ? runId : null, status }
            );
          });
        } catch {
          state = "outcome_unknown";
          throw new Fault(
            "OUTCOME_UNKNOWN",
            `Deployment ${runId} needs reconciliation; durable sync state could not be saved.`,
            6,
            "outcome_unknown"
          );
        }
      }
      await record(unknown ? "outcome_unknown" : "failed", {
        code: error instanceof Fault ? error.code : "UNEXPECTED_FAILURE",
        ...mixed ? { committedScripts, apexSubmitted } : {}
      });
      if (unknown)
        throw new Fault(
          "OUTCOME_UNKNOWN",
          `Deployment ${runId} requires reconciliation before retry.`,
          6,
          "outcome_unknown",
          { deploymentRunId: runId, cause: error instanceof Fault ? error.code : "UNEXPECTED_FAILURE" }
        );
      if (error instanceof Fault) error.details = { ...error.details, deploymentRunId: runId };
      throw error;
    } finally {
      signal?.removeEventListener("abort", abort);
      if (state !== "outcome_unknown")
        await new LocalDeploymentControl(env).release(runId).catch(() => {
        });
    }
  }
  /** Record a confirmed, verified import as the working copy's new successful checkpoint. */
  async completeWorkingCopy(ctx, plan, env, runId, working, target, serverSnapshot, metadata) {
    const selection = (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files" ? plan.importSelection : null;
    const syncStore = new SyncStore(ctx, env, plan.environment);
    const directory = ".apexrest/deployments/" + runId + "/snapshot/" + ctx.config.application.sourceDir;
    const files = await inventory(await syncPath(ctx, directory));
    const snapshot2 = serverSnapshot ?? { directory, files, digest: hash(canonical(files)) };
    if (selection && serverSnapshot) {
      try {
        await rebaseAfterImport(
          ctx,
          runId,
          applicationFiles(ctx, plan.sources),
          checkpoint(working).files,
          serverSnapshot,
          selection.files
        );
      } catch (error) {
        if (error instanceof Fault) throw error;
        throw new Fault(
          "LOCAL_RECONCILIATION_REQUIRED",
          "Import confirmed; local rebase failed. Inspect the retained source and server snapshots.",
          5
        );
      }
    }
    await syncStore.lock(async () => {
      const state = await syncStore.read();
      if (!state || state.importingRunId !== runId || state.revision !== working.revision)
        throw new Error("Sync ownership changed after import.");
      await syncStore.write({
        ...state,
        status: "ready",
        revision: state.revision + 1,
        importingRunId: null,
        observedMetadata: metadata,
        target,
        lastSuccessfulImport: {
          at: (/* @__PURE__ */ new Date()).toISOString(),
          runId,
          snapshot: snapshot2,
          ...selection?.exportScope !== void 0 ? { verifiedFiles: selection.files } : {}
        },
        recoveryCheckpoint: null
      });
    });
  }
  async recoverySetup(ctx, runId, requestedEnvironment) {
    parse(external_exports.uuid(), runId);
    const directory = await contained(ctx.root, ".apexrest/deployments/" + runId);
    if (!await exists(path11.join(directory, "plan.json")))
      throw new Fault(
        "DEPLOYMENT_RUN_NOT_FOUND",
        `No deployment run ${runId} exists in this project. Pass the deploymentRunId from the failed apexrest_ship result (data.deploymentRunId), not the result's runId or a jobId.`,
        2
      );
    const plan = parse(deployPlanSchema, await readJson(path11.join(directory, "plan.json")));
    if (requestedEnvironment !== void 0 && requestedEnvironment !== plan.environment)
      throw new Fault(
        "PLAN_ENVIRONMENT_MISMATCH",
        "The interrupted deployment belongs to a different environment. Use the environment recorded with the run.",
        5
      );
    const env = environment(ctx, plan.environment);
    if (plan.digest !== planDigest2(plan) || plan.sourceDigest !== hash(canonical(plan.sources)) || plan.projectRoot !== ctx.root || plan.projectId !== ctx.config.projectId || plan.targetDigest !== targetDigest(env))
      throw new Fault("PLAN_TARGET_MISMATCH", "Reconciliation must use the original project and target.", 5);
    if (canonical(plan.coordination) !== canonical(coordination(env)))
      throw new Fault(
        "COORDINATION_STORE_CHANGED",
        "Reconciliation requires the original managed coordination home.",
        5
      );
    const control = new LocalDeploymentControl(env), owner = await control.owner();
    if (owner && owner.runId !== runId) throw new Fault("TARGET_LOCKED", "Another run owns this schema.", 5);
    const journal2 = await readDeploymentJournal(directory, runId, plan);
    const attestation = await readAttestation(directory, runId, plan);
    const scripts = await scriptEvidence(control, runId, plan, journal2);
    const mixed = plan.operations.some((op) => ["migration", "package"].includes(op.kind));
    if (attestation && attestation.importStarted !== journal2.importStarted)
      throw new Fault("RECOVERY_JOURNAL_INVALID", "The statement and operation journal differ.", 5);
    const databasePending = mixed && (!journal2.importStarted || !!scripts.unknown.length || scripts.known.some(
      (s) => !s.applied && !attestation?.statements.some((d) => d.file === s.file && !d.applied)
    ));
    const needsSettlement = mixed || [
      "TIMEOUT",
      "CANCELLED",
      "OUTPUT_LIMIT",
      "LEASE_OR_CANCELLATION",
      "SQLCL_MCP_INCOMPLETE",
      "SCRIPT_INCOMPLETE",
      "ORACLE_COMMAND_FAILED"
    ].includes(String(journal2.lastCode)) || !["failed", "outcome_unknown", "succeeded"].includes(journal2.originalState);
    const settled = journal2.executionSettled || !!attestation && journal2.reconciled || !needsSettlement;
    return {
      directory,
      env,
      plan,
      control,
      owner,
      journal: journal2,
      attestation,
      scripts,
      mixed,
      databasePending,
      settled
    };
  }
  async recoveryRead(ctx, runId, setup) {
    const { plan, env, directory, owner, mixed, databasePending, settled } = setup;
    const selection = (plan.schemaVersion === 4 || plan.schemaVersion === 5) && plan.importSelection.resolvedMode === "files" ? plan.importSelection : null;
    const scoped = selection?.exportScope !== void 0 ? {
      files: selection.files,
      source: await syncPath(ctx, selection.effective.directory),
      knownFiles: selection.before.files,
      exportScope: selection.exportScope
    } : void 0;
    const current = await this.fingerprint(env, await resolveConnection(env.readConnectionRef), scoped);
    try {
      if (canonical(current.target.identity) !== canonical(plan.target.identity) || canonical(current.target.workspace) !== canonical(plan.target.workspace) || plan.target.application && canonical(current.target.application) !== canonical(plan.target.application))
        throw new Fault(
          "IDENTITY_MISMATCH",
          "The actual server/application identity changed before reconciliation.",
          5
        );
      const state = await readJson(path11.join(directory, "state.json"));
      const expectedDirectory = selection?.effective?.directory ?? ".apexrest/deployments/" + runId + "/snapshot/" + ctx.config.application.sourceDir;
      const expectedInventory = selection?.effective?.files ?? applicationFiles(ctx, plan.sources);
      const expectedFiles = scoped ? pickFiles(expectedInventory, selection.files) : expectedInventory;
      const expectedRoot = await syncPath(ctx, expectedDirectory);
      const workingState = plan.schemaVersion !== 1 && plan.workingCopy ? await new SyncStore(ctx, env, plan.environment).read() : null;
      if (workingState) await new SyncStore(ctx, env, plan.environment).validate(workingState, false);
      let before = selection?.before ?? (workingState ? checkpoint(workingState) : null);
      if (before) await checkSnapshot(ctx, before);
      if (!before && mixed && await exists(path11.join(directory, "backup.json"))) {
        const backup = external_exports.object({ backupId: external_exports.uuid(), checksum: digestSchema, targetDigest: digestSchema }).parse(await readJson(path11.join(directory, "backup.json")));
        const previous = ".apexrest/backups/" + backup.backupId + "/application";
        const files = await inventory(await syncPath(ctx, previous));
        if (hash(canonical(files)) !== backup.checksum || backup.targetDigest !== plan.targetDigest)
          throw new Fault("BACKUP_INVALID", "Original application backup changed.", 5);
        before = { directory: previous, files, digest: backup.checksum };
      }
      const allowed = selection?.files ?? Object.keys(expectedFiles).filter((file) => file.endsWith(".apx"));
      let comparison = null;
      let conflictFiles = [];
      if (current.exported && !plan.restore && await exists(expectedRoot)) {
        if (canonical(await inventory(expectedRoot)) !== canonical(expectedInventory))
          throw new Fault("SOURCE_DRIFT", "The frozen reviewed sources changed before reconciliation.", 5);
        comparison = await compareApplicationExports(
          expectedRoot,
          current.exported.directory,
          expectedFiles,
          current.exported.files,
          allowed
        );
        if (!comparison.equivalent) {
          if (!before) conflictFiles = comparison.mismatchedFiles;
          else
            for (const file of comparison.mismatchedFiles) {
              const prior = await compareApplicationExports(
                await syncPath(ctx, before.directory),
                current.exported.directory,
                before.files[file] ? { [file]: before.files[file] } : {},
                current.exported.files[file] ? { [file]: current.exported.files[file] } : {},
                allowed
              );
              if (!prior.equivalent) conflictFiles.push(file);
            }
        }
      } else conflictFiles = ["reviewed-source-or-server-export-unavailable"];
      const normalized = hash(
        canonical({
          target: current.target,
          history: plan.migrationHistory,
          exportDigest: current.exported?.digest ?? null
        })
      );
      let unchanged = normalized === plan.fingerprint;
      if (before && current.exported && !comparison?.equivalent) {
        const prior = await compareApplicationExports(
          await syncPath(ctx, before.directory),
          current.exported.directory,
          scoped ? pickFiles(before.files, selection.files) : before.files,
          current.exported.files,
          allowed
        );
        unchanged = prior.equivalent;
        if (!unchanged) conflictFiles = [.../* @__PURE__ */ new Set([...conflictFiles, ...prior.mismatchedFiles])];
      }
      if (unchanged) conflictFiles = [];
      if (mixed && comparison?.equivalent && setup.scripts.known.some((d) => !d.applied))
        conflictFiles.push("unapplied-database-predecessor");
      const blocked = databasePending || !!plan.restore;
      const result = {
        runId,
        state,
        currentTarget: current.target,
        currentFingerprint: current.fingerprint,
        comparisonProvenance: "explicit-live-export",
        targetUnchanged: unchanged,
        coordination: coordinationBoundary,
        databaseOperations: mixed,
        executionSettled: settled,
        unresolvedScripts: setup.scripts.unknown.map((op) => ({ file: op.file, checksum: op.sha256 })),
        importedSourcesMatch: comparison?.equivalent ?? false,
        history: current.history,
        retryAllowed: settled && !blocked && unchanged && !conflictFiles.length && !comparison?.equivalent,
        recoveryStatus: blocked ? "database-review-required" : !settled ? "execution-unsettled" : conflictFiles.length ? "conflict" : comparison?.equivalent ? "already-applied" : "safe-to-replan",
        conflictFiles,
        readbackComparison: comparison,
        ...selection ? { importMode: "files", selectedFiles: selection.files } : { importMode: "full" }
      };
      return { result, plan, env, current, directory, selection, owner };
    } catch (error) {
      await this.oracle.discardStage?.(current.exported?.stage);
      throw error;
    }
  }
  async reconcile(ctx, runId) {
    const observed = await this.recoveryRead(ctx, runId, await this.recoverySetup(ctx, runId));
    try {
      return observed.result;
    } finally {
      await this.oracle.discardStage?.(observed.current.exported?.stage);
    }
  }
  /** Recovery makes no SQL write. One resumable decision owns the target through publication. */
  async recover(ctx, runId, requestedEnvironment) {
    return withSourceWriter(ctx, async () => {
      const setup = await this.recoverySetup(ctx, runId, requestedEnvironment);
      const { plan, env, directory, control, journal: journal2, mixed, attestation } = setup;
      await refuseProductionDeployment(env, plan.environment, plan.targetDigest);
      const receipt = path11.join(directory, "recovery", "terminal.json");
      const binding = journalBinding(runId, plan);
      const finish = async (outcome, at) => {
        const success = outcome.status === "succeeded";
        if (!success && (outcome.retryPlan.digest !== planDigest2(outcome.retryPlan) || outcome.retryPlan.targetDigest !== plan.targetDigest || outcome.planPath !== ".apexrest/plans/recovery-" + outcome.retryPlan.id + ".json"))
          throw new Fault("RECOVERY_JOURNAL_INVALID", "Residual plan does not match the recovery record.", 5);
        const state = await readJson(path11.join(directory, "state.json"));
        if (!state.details?.reconciled)
          await appendJournal(directory, {
            ...binding,
            state: success ? "succeeded" : "failed",
            at,
            details: { reconciled: true, recoveryStatus: outcome.reconciliation.recoveryStatus }
          });
        await recordRevision(ctx.root, success ? "deployed" : "failed", {
          revision: plan.sourceDigest,
          runId,
          environment: plan.environment,
          startedAt: plan.createdAt,
          finishedAt: at,
          detail: { reconciled: true }
        });
        if ((await control.owner())?.runId === runId) {
          await control.claimReconciled(runId, true);
          await control.release(runId);
        }
        return outcome;
      };
      if (await exists(receipt)) {
        const { checksum, ...saved } = await readJson(receipt);
        if (!journal2.settling || canonical(saved.binding) !== canonical(binding) || hash(canonical(saved)) !== checksum || saved.outcome.runId !== runId)
          throw new Fault("RECOVERY_JOURNAL_INVALID", "Terminal recovery checkpoint changed.", 5);
        return finish(saved.outcome, saved.at);
      }
      if (!["migrating", "importing", "verifying", "failed", "outcome_unknown"].includes(journal2.originalState))
        throw new Fault("RUN_NOT_HELD", "This deployment is not awaiting recovery.", 5);
      if (setup.databasePending || plan.restore)
        throw new Fault(
          "DATABASE_RECOVERY_REQUIRED",
          "Inspect unresolved scripts and their checksums with deploy reconcile. No SQL was replayed.",
          4,
          "blocked",
          { unresolved: setup.scripts.unknown }
        );
      if (!setup.settled)
        throw new Fault(
          "ORIGINAL_EXECUTION_UNSETTLED",
          "Verify the original Oracle call stopped, then record deploy reconcile --execution-settled for this run. " + coordinationBoundary,
          4,
          "blocked",
          { runId, expected: runId + ":" + plan.digest.slice(0, 12) }
        );
      if (attestation && !journal2.reconciled)
        throw new Fault(
          "DATABASE_RECOVERY_REQUIRED",
          "Resume the same reconciliation to finish writing its history.",
          4,
          "blocked"
        );
      await control.claimReconciled(runId, true);
      if (mixed) {
        const history = await control.history(), packages = await control.packages(plan.projectId);
        const expectedHistory = [...plan.migrationHistory], expectedPackages = { ...plan.packageHistory };
        for (const item2 of attestation?.statements ?? setup.scripts.known) {
          if (!item2.applied) continue;
          if (item2.kind === "migration")
            expectedHistory.push({
              version: item2.version,
              checksum: item2.checksum,
              status: "succeeded",
              run_id: runId
            });
          else expectedPackages[item2.file] = item2.checksum;
        }
        expectedHistory.sort((a, b) => String(a.version).localeCompare(String(b.version)));
        if (canonical(history) !== canonical(expectedHistory) || canonical(packages) !== canonical(expectedPackages))
          throw new Fault(
            "MIGRATION_HISTORY_CONFLICT",
            "Reconcile the exact committed scripts before APEX recovery.",
            5
          );
      }
      const observed = await withRecoveryRead(ctx, env, runId, () => this.recoveryRead(ctx, runId, setup));
      const { result, current, selection } = observed;
      try {
        if (!result.importedSourcesMatch && !result.retryAllowed && !result.conflictFiles.length)
          throw new Fault("TARGET_DRIFT", "Cannot establish the original baseline in the reviewed scope.", 5);
        if (result.conflictFiles.length)
          throw new Fault(
            "TARGET_DRIFT",
            "Server content differs from both reviewed desired and baseline sources. Preserve the server snapshot and resolve these files: " + result.conflictFiles.join(", "),
            5
          );
        if (plan.configurationDigest !== hash(canonical(ctx.config)) || plan.toolchainDigest !== hash(await readFile11(await contained(ctx.root, ctx.config.toolchain.lockFile))) || plan.sourceDigest !== hash(canonical(await sourceInventory(ctx))))
          throw new Fault(
            "SOURCE_DRIFT",
            "Local sources/configuration/toolchain changed; recovery cannot repeat a different task.",
            5
          );
        const connection = await resolveConnection(env.readConnectionRef);
        const scoped = selection?.exportScope !== void 0 ? {
          files: selection.files,
          source: await syncPath(ctx, selection.effective.directory),
          knownFiles: selection.before.files,
          exportScope: selection.exportScope
        } : void 0;
        if (plan.schemaVersion === 5) {
          for (const step2 of plan.mixed.manifest.steps)
            await verifyMixedStep(this.oracle, connection, env.parsingSchema, step2, "after");
        }
        const second = await this.fingerprint(env, connection, scoped);
        try {
          if (second.fingerprint !== current.fingerprint)
            throw new Fault("TARGET_DRIFT", "Server changed during reconciliation.", 5);
        } finally {
          await this.oracle.discardStage?.(second.exported?.stage);
        }
        await control.assertOwner(runId);
        const store2 = new SyncStore(ctx, env, plan.environment);
        const working = await store2.read();
        const checkpointed = working?.lastSuccessfulImport?.runId === runId || working?.recoveryCheckpoint?.runId === runId;
        if (plan.schemaVersion !== 1 && plan.workingCopy && (!working || !checkpointed && canonical(this.syncBinding(working)) !== canonical(plan.workingCopy)))
          throw new Fault("SYNC_REPLAN_REQUIRED", "The original working-copy checkpoint changed.", 5);
        if (checkpointed && result.importedSourcesMatch !== (working?.lastSuccessfulImport?.runId === runId))
          throw new Fault(
            "TARGET_DRIFT",
            "Current observation no longer matches the durable recovery decision.",
            5
          );
        const at = (/* @__PURE__ */ new Date()).toISOString();
        const decisionFile = path11.join(directory, "recovery", "decision.json");
        const decision = { ...binding, observed: current.fingerprint, applied: result.importedSourcesMatch };
        if (await exists(decisionFile)) {
          if (canonical(await readJson(decisionFile)) !== canonical(decision))
            throw new Fault("TARGET_DRIFT", "Recovery observation changed after a partial checkpoint.", 5);
        } else await writeJson(decisionFile, decision);
        if (!journal2.settling)
          await appendJournal(directory, { ...binding, state: "settling", at, decision }, false);
        if (checkpointed && working && working.status !== "ready") {
          await store2.lock(async () => {
            const latest = await store2.read();
            if (!latest || latest.revision !== working.revision || latest.importingRunId !== runId)
              throw new Fault("TARGET_DRIFT", "Working copy changed during recovery.", 5);
            await store2.write({ ...latest, status: "ready", importingRunId: null });
          });
        }
        if (working && !checkpointed) {
          if (working.importingRunId && working.importingRunId !== runId)
            throw new Fault("TARGET_LOCKED", "Another import owns the working copy.", 5);
          let server = await persistSnapshot(
            ctx,
            current.exported.directory,
            ".apexrest/deployments/" + runId + "/recovery/" + Date.now() + "/application"
          );
          if (scoped) {
            const raw = await syncPath(ctx, server.directory);
            const merged = server.directory + "-context";
            await overlaySelection(
              await syncPath(ctx, selection.before.directory),
              raw,
              scoped.files,
              await syncPath(ctx, merged)
            );
            await rm4(raw, { recursive: true });
            await rename(await syncPath(ctx, merged), raw);
            const mergedFiles = await inventory(raw);
            server = {
              directory: server.directory,
              files: mergedFiles,
              digest: hash(canonical(mergedFiles))
            };
          }
          if (result.importedSourcesMatch) {
            if (!working.importingRunId)
              await store2.lock(() => store2.write({ ...working, importingRunId: runId }));
            const recoveredObservation = await this.oracle.targetWithMetadata(env, connection);
            await this.completeWorkingCopy(
              ctx,
              plan,
              env,
              runId,
              { ...working, importingRunId: runId },
              recoveredObservation.target,
              server,
              recoveredObservation.metadata
            );
          } else {
            const metadata = await this.oracle.applicationMetadata(env, connection);
            await store2.lock(async () => {
              const latest = await store2.read();
              if (!latest || latest.revision !== working.revision)
                throw new Fault("TARGET_DRIFT", "Working copy changed during recovery.", 5);
              await store2.write({
                ...latest,
                status: "ready",
                importingRunId: null,
                revision: latest.revision + 1,
                target: current.target,
                observedMetadata: metadata,
                recoveryCheckpoint: { at: (/* @__PURE__ */ new Date()).toISOString(), runId, snapshot: server }
              });
            });
          }
        }
        let outcome;
        if (result.importedSourcesMatch)
          outcome = {
            status: "succeeded",
            runId,
            state: "succeeded",
            directory,
            recovered: true,
            reconciliation: result
          };
        else {
          const options = selection ? {
            importMode: "files",
            files: selection.files,
            ...plan.schemaVersion === 5 ? { mixedFile: plan.mixed.file } : {}
          } : { importMode: "full" };
          const retryPlan = await withRecoveryRead(
            ctx,
            env,
            runId,
            () => this.plan(ctx, plan.environment, options)
          );
          const allowed = attestation?.statements.filter((s) => !s.applied) ?? [];
          const residual = retryPlan.operations.filter((o) => ["migration", "package"].includes(o.kind));
          if (residual.length !== allowed.length || residual.some(
            (op, i) => op.kind !== allowed[i]?.kind || op.file !== allowed[i]?.file || op.sha256 !== allowed[i]?.checksum
          ) || retryPlan.sourceDigest !== plan.sourceDigest || retryPlan.scope !== plan.scope || selection && (retryPlan.schemaVersion !== 4 && retryPlan.schemaVersion !== 5 || canonical(retryPlan.importSelection.files) !== canonical(selection.files)))
            throw new Fault(
              "RECOVERY_SCOPE_CHANGED",
              "New plan would extend or change the reviewed residual operations.",
              5
            );
          const planPath = ".apexrest/plans/recovery-" + retryPlan.id + ".json";
          await writeJson(await contained(ctx.root, planPath), retryPlan);
          outcome = { status: "replan_required", runId, planPath, retryPlan, reconciliation: result };
        }
        const saved = JSON.parse(JSON.stringify({ binding, at, outcome }));
        await writeJson(receipt, { ...saved, checksum: hash(canonical(saved)) });
        return await finish(outcome, at);
      } finally {
        await this.oracle.discardStage?.(current.exported?.stage);
      }
    });
  }
  async restorePlan(ctx, backupId) {
    parse(external_exports.uuid(), backupId);
    const directory = await contained(ctx.root, ".apexrest/backups/" + backupId);
    const backup = await readJson(await contained(directory, "backup.json"));
    const env = environment(ctx, backup.environment);
    await refuseProductionDeployment(env, backup.environment);
    if (targetDigest(env) !== backup.targetDigest)
      throw new Fault("BACKUP_TARGET_MISMATCH", "Backup belongs to another target.", 5);
    const application = await contained(directory, "application");
    const legacy = backup.format === "APEXLANG" ? null : await readLegacyRestore(application, backup.digest);
    const files = legacy ? {} : await inventory(application);
    if (!legacy && hash(canonical(files)) !== backup.digest)
      throw new Fault("BACKUP_INVALID", "Backup digest does not match.", 5);
    let plan;
    const backupAlias = refName.safeParse(backup.alias).data;
    if (backup.format === "APEXLANG" && backup.scope === "selected") {
      if (!backup.selectedFiles?.length || backup.absentFiles?.length || !Object.keys(files).length)
        throw new Fault(
          "RESTORE_LAYOUT_UNSUPPORTED",
          "A creation snapshot records absence; removing the new component requires a separately reviewed deletion.",
          3
        );
      if (canonical(Object.keys(files).sort()) !== canonical([...backup.selectedFiles].sort()))
        throw new Fault("BACKUP_INVALID", "Selected backup files differ from its recorded scope.", 5);
      const context2 = await syncPath(ctx, ".apexrest/restore-context/" + randomUUID4());
      await overlaySelection(
        await syncPath(ctx, ctx.config.application.sourceDir),
        path11.join(directory, "application"),
        backup.selectedFiles,
        context2
      );
      try {
        const planned = await this.planFiles(
          ctx,
          backup.environment,
          importOptions({ importMode: "files", files: backup.selectedFiles }),
          await this.oracle.targetVersions(await resolveConnection(env.readConnectionRef)),
          context2
        );
        if (!planned.plan) throw new Fault("RESTORE_LAYOUT_UNSUPPORTED", planned.reasons.join("; "), 3);
        plan = planned.plan;
      } finally {
        await rm4(context2, { recursive: true, force: true });
      }
    } else {
      if (backup.format === "APEXLANG") await this.oracle.validate(path11.join(directory, "application"));
      plan = await withConnectedReads(
        () => this.legacyPlan(ctx, backup.environment, true, false, void 0, backupAlias)
      );
    }
    if (plan.targetDigest !== backup.targetDigest)
      throw new Fault("BACKUP_TARGET_MISMATCH", "Backup belongs to another target.", 5);
    const alias = backupAlias ?? plan.target.application?.alias;
    plan.restore = {
      backupId,
      checksum: backup.digest,
      ...backup.format === "APEXLANG" ? { format: "APEXLANG" } : {},
      ...typeof alias === "string" && refName.safeParse(alias).success ? { alias } : {}
    };
    plan.risks = ["application-restore"];
    plan.operations = [{ kind: "import" }, { kind: "verify" }];
    if (legacy) {
      plan.risks.push(legacyRestoreRisk);
      const locality = await this.localTarget(ctx, plan);
      plan.databaseReview = {
        local: locality.local,
        localityEvidence: locality.evidence,
        operations: [legacyRestoreOperation(backupId, legacy.file)]
      };
    }
    plan.digest = planDigest2(plan);
    return plan;
  }
};

export {
  exportCohort,
  median,
  exportProfilePolicy,
  coordinationBoundary,
  journalBinding,
  appendJournal,
  readDeploymentJournal,
  scriptEvidence,
  readAttestation,
  saveAttestation,
  semanticDigest,
  safePath,
  readDocument,
  journalEntry,
  bytes,
  currentHash,
  durable,
  prepareEntry,
  writeEntry,
  digest3 as digest,
  blueprintSchema,
  loadCatalog,
  catalogSearch,
  catalogRead,
  ArtifactService,
  changeManifest,
  applicationManifest,
  previewPages,
  declarations,
  editSpans,
  COMPOSER_262_PROFILE,
  composerProfiles,
  isRef,
  isObject,
  parseApexLang,
  get,
  str,
  num,
  bool,
  ref,
  list,
  loadApplication,
  statSignature,
  sharedEnumValuesSupported,
  enumLovSource,
  journal,
  effectiveInventory,
  readPlan,
  metadataInputSchema,
  metadataRead,
  digestOf,
  ApexLangDocument,
  scalarText,
  setProperty,
  referenceText,
  setPropertyText,
  removeProperty,
  applyEdits,
  setFencedText,
  removeComponent,
  appendChild,
  readProperty,
  allocatePage,
  declarationIdentity,
  executionMapping,
  scaffoldMapping,
  processMappings,
  expression,
  oracleName,
  oracleType,
  indent,
  group,
  node,
  fence,
  appearance,
  refreshAction,
  composePlanInput,
  composeMaterializeInput,
  readMetadataBatch,
  composePlan,
  composeMaterialize,
  PLAN_LIFETIME_MS,
  composerBindingSchema,
  deployPlanSchema,
  assertTransition,
  planDigest2 as planDigest,
  scriptCompletionMarker,
  scriptCompleted,
  sqlclControlLines,
  migrationRisk,
  securityAttributes,
  securityChanged,
  authorizePlan,
  sourceInventory,
  DeploymentService
};
