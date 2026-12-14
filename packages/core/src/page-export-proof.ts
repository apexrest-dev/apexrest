import { readFile } from 'node:fs/promises';
import { loadPagePair, savePagePair, PAIR_MAX_AGE } from './page-pair-store.ts';
import { ApexLangDocument, type ComponentNode } from './edit/apexlang-edit.ts';
import { canonical, contained, hash, inventory } from './fs.ts';

/**
 * APEX 26.2.1 / SQLcl 26.3. Pair an APEXlang tree with the complete native split
 * SQL export. Later observations still export the entire application from Oracle.
 * Only allow already-present, unquoted captions that agree in BOTH formats at
 * the same component key. Everything outside those slots remains byte-bound,
 * including executable text, security, layout, shared definitions and file sets.
 * The SQL is data. Never load, submit or execute it.
 */
export interface PageExportCandidate {
  project: string;
  directory: string;
  release: string;
  phase: 'plan' | 'prewrite' | 'readback';
}

interface Slot {
  key: string;
  start: number;
  end: number;
}
type Argument = { value: string; start: number };
type Arguments = Map<string, Argument>;
type Block = { kind: string; args: Arguments };
function requireShape(ok: unknown): asserts ok {
  if (!ok) throw new Error('Unqualified native page export');
}

// Encode typed slots separately from literal segments. No sentinel in user text
// can stand in for a property or swallow adjacent bytes.
function layout(text: string, slots: Slot[]) {
  let offset = 0;
  const segments: string[] = [];
  for (const { key, start, end } of slots.sort((a, b) => a.start - b.start)) {
    requireShape(offset <= start && end > start && end <= text.length);
    segments.push(text.slice(offset, start), key);
    offset = end;
  }
  segments.push(text.slice(offset));
  return hash(JSON.stringify(segments));
}

/** Accept only native, line-delimited calls. Quoted SQL/PLSQL source, even
 * with argument-like fragments, can never supply another top-level field. */
function blocks(text: string, page: string): Block[] {
  const lines = text.split('\n');
  requireShape(lines[0] === 'prompt --application/pages/page_' + page && lines[1] === 'begin');
  requireShape(
    lines[2] === '--   Manifest' && lines[3] === '--     PAGE: ' + page && lines[4] === '--   Manifest End',
  );
  const end = 'wwv_flow_imp.component_end;' + '\nend;\n/';
  requireShape(lines.slice(-4).join('\n') === end + '\n' || lines.slice(-3).join('\n') === end);
  const out: Block[] = [];
  let depth = 0,
    offset = 0;
  for (const [index, line] of lines.entries()) {
    const start = offset;
    offset += line.length + 1;
    if (index < 5) continue;
    if (depth === 0) {
      if (line === 'wwv_flow_imp.component_end;') {
        requireShape(lines.slice(index).join('\n').trimEnd() === end);
        break;
      }
      const call = /^wwv_flow_imp_(page|shared)\.(create_\w+)\($/u.exec(line);
      const kind =
        index === 5 && line === 'wwv_flow_imp.component_begin ('
          ? 'begin'
          : call?.[1] === 'shared'
            ? 'shared'
            : call?.[2];
      requireShape(kind);
      out.push({ kind, args: new Map() });
      depth = 1;
    } else if (line === ');') {
      requireShape(depth === 1);
      depth = 0;
    } else {
      // Oracle wraps multiline fields as a list of individual literals.
      // Decline alternative quoting, cross-line strings and comments.
      const fixed = line.replace(/'(?:''|[^'])*'/gu, "''");
      requireShape(!/(?:[qQ]'|--|\/\*|\*\/|"|;)/u.test(fixed) && !fixed.replaceAll("''", '').includes("'"));
      if (depth === 1) {
        const match = /^[ ,]p_(\w+)=>(.*)$/u.exec(line);
        requireShape(match);
        const args = out.at(-1)!.args,
          name = match[1]!,
          value = match[2]!;
        requireShape(!args.has(name));
        args.set(name, { value, start: start + line.length - value.length });
      }
      for (const c of fixed) {
        if (c === '(') depth++;
        if (c === ')') depth--;
        requireShape(depth >= 1);
      }
    }
  }
  requireShape(depth === 0 && out[0]?.kind === 'begin' && out[1]?.kind === 'create_page');
  return out;
}

function identifier(args: Arguments, name: string) {
  const value = args.get(name)?.value;
  return value && /^'[a-zA-Z0-9_$#-]+'$/u.test(value) ? value.slice(1, -1) : undefined;
}
// Compare with the exact native literal, never evaluate a SQL expression.
// SQLcl escapes non-ASCII captions as UNISTR using uppercase UTF-16 units.
function matchesCaption(value: string, sql: string) {
  const quoted = value.replaceAll("'", "''");
  if (sql === "'" + quoted + "'") return true;
  if (!/[^\x20-\x7e]/u.test(value) || /[^\u0000-\uffff]/u.test(value)) return false;
  const escaped = quoted.replace(
    /[^\x20-\x7e]/gu,
    (c) => '\\' + c.charCodeAt(0).toString(16).padStart(4, '0').toUpperCase(),
  );
  return sql === "unistr('" + escaped + "')";
}
function gridId(arg: Argument | undefined) {
  const id = /^wwv_flow_imp\.id\(([1-9]\d{9,37})\)$/u.exec(arg?.value ?? '')?.[1];
  requireShape(id);
  return id;
}
interface GridIds {
  declared: Map<string, number>;
  occurrences: Map<string, number>;
}
function occurrence(counts: Map<string, number>, value: string) {
  counts.set(value, (counts.get(value) ?? 0) + 1);
}
function pageLayouts(apx: string, sql: string, page: string, app: string, release: string, ids: GridIds) {
  const doc = new ApexLangDocument(apx);
  const root = doc.roots[0];
  const calls = blocks(sql, page);
  requireShape(root && doc.roots.length === 1 && root.kind === 'page' && root.key === String(Number(page)));
  requireShape(
    calls[0]!.args.get('default_application_id')?.value === app &&
      calls[0]!.args.get('release')?.value === "'" + release + "'" &&
      calls[1]!.args.get('id')?.value === root.key,
  );
  const apxSlots: Slot[] = [],
    sqlSlots: Slot[] = [];
  const bindings = new Set<string>();
  const caption = (node: ComponentNode, prop: string, args: Arguments, name: string) => {
    const col = node.properties.get(prop);
    const arg = args.get(name);
    if (
      !arg ||
      !col ||
      col.opaque ||
      !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .(),_+'’\/-]{0,254}$/u.test(col.value) ||
      col.value.trim() !== col.value ||
      ['true', 'false'].includes(col.value)
    )
      return;
    if (!matchesCaption(col.value, arg.value)) return;
    const key = canonical([node.kind, node.parent?.key ?? '', node.key, prop, name]);
    requireShape(!bindings.has(key));
    bindings.add(key);
    apxSlots.push({ key, start: col.valueStart, end: col.valueEnd });
    sqlSlots.push({ key, start: arg.start, end: arg.start + arg.value.length });
  };
  const idSlots: Slot[] = [];
  const viewIds = new Map<string, string>();
  const registerId = (args: Arguments, name: string, key: string) => {
    const arg = args.get(name)!;
    const id = gridId(arg);
    if (name === 'id') requireShape(!ids.declared.has(id));
    occurrence(ids.declared, id);
    idSlots.push({ key, start: arg.start, end: arg.start + arg.value.length });
    return id;
  };
  const component = (nodes: ComponentNode[], kind: string, key: string | undefined) => {
    if (!key) return;
    const found = nodes.filter((n) => n.kind === kind && n.key.toLowerCase() === key.toLowerCase());
    requireShape(found.length <= 1);
    return found[0]?.key === key ? found[0] : undefined;
  };
  let region: ComponentNode | undefined;
  let grid = 0,
    column = 0;
  for (const [index, { kind, args }] of calls.entries()) {
    if (kind === 'create_page') {
      requireShape(index === 1);
      caption(root, 'title', args, 'step_title');
    } else if (kind === 'create_page_item' || kind === 'create_page_button') {
      const button = kind === 'create_page_button';
      const node = component(
        root.children,
        button ? 'button' : 'pageItem',
        identifier(args, button ? 'static_id' : 'name'),
      );
      if (node) caption(node, button ? 'label' : 'label.label', args, button ? 'button_image_alt' : 'prompt');
    } else if (kind === 'create_page_plug' || kind === 'create_report_region') {
      region = component(root.children, 'region', identifier(args, 'static_id'));
      // The semantic region title lives in APEXlang "name". Classic
      // reports and page plugs use different native argument names.
      if (region) caption(region, 'name', args, kind === 'create_report_region' ? 'name' : 'plug_name');
    } else if (
      region &&
      ['create_region_column', 'create_report_columns', 'create_worksheet_column'].includes(kind)
    ) {
      if (args.has('region_id') || args.has('worksheet_id') || args.has('plug_id')) continue;
      const [name, heading] =
        kind === 'create_region_column'
          ? (['name', 'heading'] as const)
          : kind === 'create_report_columns'
            ? (['column_alias', 'column_heading'] as const)
            : (['db_column_name', 'column_label'] as const);
      const node = component(region.children, 'column', identifier(args, name));
      if (node) caption(node, 'heading.heading', args, heading);
    } else if (kind === 'create_ig_report_view') {
      // Oracle reassigns only these internal display ids. Keep every other
      // argument, the exact declaration order and every edge to the owning view.
      requireShape(args.get('view_type')?.value === "'GRID'");
      const key = 'view:' + grid++;
      viewIds.set(registerId(args, 'id', key), key);
    } else if (kind === 'create_ig_report_column') {
      const ref = viewIds.get(gridId(args.get('view_id')));
      requireShape(ref);
      registerId(args, 'id', 'grid-column:' + column++);
      registerId(args, 'view_id', 'owner:' + ref);
    }
  }
  return {
    apx: layout(apx, apxSlots),
    sql: layout(sql, [...sqlSlots, ...idSlots]),
    captions: bindings.size,
    ids: idSlots.length,
  };
}

export interface PageWitness {
  layout: string;
  native: string;
  apexlang: string;
  pages: number;
  captions: number;
  gridReferences: number;
}
async function boundedText(root: string, file: string, digest: string) {
  const b = await readFile(await contained(root, file));
  const text = b.toString('utf8');
  requireShape(b.length <= 2 * 1024 * 1024 && hash(b) === digest && hash(text) === digest);
  return text;
}

// Read all split SQL bytes with one bounded SQLcl fetch. Hex keeps delimiters,
// Unicode and embedded Oracle error strings out of the transport protocol.
// The application id is the already observed numeric target. This statement
// contains no user SQL, file paths or requested captions.
const WIDTH = 480;
export function nativePageTarget(app: string) {
  requireShape(/^[1-9]\d{0,14}$/u.test(app));
  return `select 1 from apex_applications a join apex_workspaces w on w.workspace=a.workspace
    where a.application_id=${app} and a.workspace=:p_workspace and a.owner=:p_owner and a.alias=:p_alias
      and to_char(w.workspace_id, 'TM9')=:p_workspace_id
      and sys_context('USERENV','DB_UNIQUE_NAME')=:p_db
      and sys_context('USERENV','SERVICE_NAME')=:p_service
      and sys_context('USERENV','CURRENT_SCHEMA')=:p_owner
      and (select version_no from apex_release)='26.2.1'`;
}
export function nativePageSql(app: string) {
  const match = nativePageTarget(app);
  // A batched export must be gated inside Oracle before the server-side
  // function is evaluated. The caller also checks every metadata result.
  const target = `case when exists (${match}) then ${app} else 1/0 end`;
  return `with files as (
    select f.name, f.contents, count(*) over() n,
           sum(dbms_lob.getlength(f.contents)) over() total
    from table(apex_export.get_application(p_application_id=>${target},
        p_type=>'SQL', p_split=>true, p_with_original_ids=>true,
        p_with_date=>false, p_with_comments=>true, p_with_supporting_objects=>'Y')) f
  ), chunks as (
    select f.name fn, dbms_lob.getlength(f.contents) len, seq, f.n,
           rawtohex(utl_i18n.string_to_raw(dbms_lob.substr(f.contents,${WIDTH},1+(seq-1)*${WIDTH}),'AL32UTF8')) part
    from files f cross apply (
      select level seq from dual connect by level<=ceil(dbms_lob.getlength(f.contents)/${WIDTH})
    )
    where f.n<=256 and f.total<=350000
  ) select fn,len,seq,n,part from (
    select chunks.*,sum(nvl(length(part),0)+6*lengthb(fn)+120) over() envelope from chunks
  ) where envelope<=900000 order by fn,seq`;
}

export function nativePageContents(app: string, rows: Record<string, unknown>[]) {
  requireShape(rows.length <= 1000);
  let total = 0;
  const files = new Map<string, string>();
  const prefix = 'f' + app + '/';
  let current = '',
    length = 0,
    count = 0,
    index = 0;
  for (const row of rows) {
    const { fn, len, seq, n, part } = row;
    requireShape(
      typeof fn === 'string' &&
        fn.startsWith(prefix) &&
        /^[a-zA-Z0-9_./-]+\.sql$/u.test(fn) &&
        !fn.split('/').some((s) => s === '' || s === '.' || s === '..'),
    );
    requireShape(
      typeof len === 'number' &&
        Number.isSafeInteger(len) &&
        len > 0 &&
        len <= 350000 &&
        typeof n === 'number' &&
        Number.isInteger(n) &&
        n > 0 &&
        n <= 256 &&
        typeof part === 'string' &&
        /^[A-F0-9]+$/u.test(part) &&
        part.length % 2 === 0,
    );
    const name = fn.slice(prefix.length);
    if (name !== current) {
      requireShape((!current || files.get(current)?.length === length) && !files.has(name));
      index = 0;
      current = name;
      length = len;
      total += length;
      requireShape(total <= 350000);
      count ||= n;
    }
    const chunk = Buffer.from(part, 'hex');
    const text = chunk.toString('utf8');
    requireShape(
      count === n &&
        len === length &&
        seq === ++index &&
        Buffer.from(text).equals(chunk) &&
        text.length === Math.min(WIDTH, length - (index - 1) * WIDTH),
    );
    files.set(name, (files.get(name) ?? '') + text);
  }
  requireShape(count && files.size === count && files.get(current)?.length === length);
  return files;
}

/** The combined export nests fNNN under the APEXlang root. SQL-only
 * exports place the application in fNNN/application. Match paths exactly. */
export async function pageWitness(input: {
  sqlRoot: string | Map<string, string>;
  apxRoot: string;
  files: Record<string, string>;
  combined: boolean;
  app: string;
  release: string;
}): Promise<PageWitness> {
  const { sqlRoot, apxRoot, app, release, files, combined } = input;
  const raw = typeof sqlRoot === 'string' ? await inventory(sqlRoot) : splitDigests(sqlRoot);
  requireShape(raw['install.sql'] && Object.keys(raw).length <= 3000);
  const sql: Record<string, string> = Object.create(null);
  const names = new Map<string, string>();
  const context = { ...files };
  for (const name of Object.keys(files)) {
    if (!name.startsWith('pages/')) continue;
    const id = /^pages\/p(\d{5})[-\w]*\.apx$/u.exec(name)?.[1];
    requireShape(id && !names.has(id));
    names.set(id, name);
  }
  requireShape(names.size > 0 && names.size <= 500 && files['application.apx']);
  const ids: GridIds = { declared: new Map(), occurrences: new Map() };
  let captions = 0,
    gridReferences = 0,
    bytes = 0;
  for (const [rel, digest] of Object.entries(raw)) {
    const name = combined && rel !== 'install.sql' ? 'application/' + rel : rel;
    requireShape(!Object.hasOwn(sql, name));
    sql[name] = digest;
    const text = typeof sqlRoot === 'string' ? await boundedText(sqlRoot, rel, digest) : sqlRoot.get(rel)!;
    bytes += text.length;
    requireShape(bytes <= 16 * 1024 * 1024);
    for (const n of text.matchAll(/\d{10,}/gu)) occurrence(ids.occurrences, n[0]);
    const id = /^application\/pages\/page_(\d{5})\.sql$/u.exec(name)?.[1];
    if (!id) continue;
    const file = names.get(id);
    requireShape(file);
    names.delete(id);
    const apx = await boundedText(apxRoot, file, files[file]!);
    const page = pageLayouts(apx, text, id, app, release, ids);
    context[file] = page.apx;
    sql[name] = page.sql;
    captions += page.captions;
    gridReferences += page.ids;
  }
  requireShape(!names.size && sql['application/create_application.sql']);
  // A generated id referenced anywhere else (even in an expression) is opaque.
  for (const [id, count] of ids.declared) requireShape(ids.occurrences.get(id) === count);
  return {
    layout: hash(canonical({ app, release, sql, context })),
    native: hash(
      canonical(
        Object.fromEntries(
          Object.entries(raw).map(([rel, sha]) => [
            combined && rel !== 'install.sql' ? 'application/' + rel : rel,
            sha,
          ]),
        ),
      ),
    ),
    apexlang: hash(canonical(files)),
    pages: Object.keys(files).filter((f) => f.startsWith('pages/')).length,
    captions,
    gridReferences,
  };
}

// Each entry comes from a co-observed pair. Retain up to eight layouts in
// memory across all bindings so a reviewed reversion can use the earlier
// proof. The on-disk entry still requires the installation's signature.
type PagePair = { witness: PageWitness; at: number };
const pairs = new Map<string, PagePair & { binding: string }>();
function remember(binding: string, pair: PagePair) {
  const key = binding + ':' + pair.witness.layout;
  pairs.delete(key);
  if (pairs.size >= 8) pairs.delete(pairs.keys().next().value!);
  pairs.set(key, { ...pair, binding });
}
function recent(pair: PagePair) {
  const age = Date.now() - pair.at;
  return age >= 0 && age < PAIR_MAX_AGE;
}
async function registerPagePair(binding: string, witness: PageWitness, persist: boolean) {
  const at = Date.now();
  remember(binding, { witness: { ...witness }, at });
  if (persist) await savePagePair(binding, witness, at);
}
export function pageProofEnabled() {
  return !/^(?:off|false|0)$/iu.test(process.env.APEXREST_PAGE_PROOF ?? '');
}
export interface PairedExport {
  directory: string;
  sqlRoot: string;
  output: string;
}
export async function confirmPagePair(input: {
  pair: PairedExport;
  app: string;
  release: string;
  binding: string;
  persist?: boolean;
  native: string;
}) {
  const { pair, app, release, binding } = input;
  const exported = await inventory(pair.directory);
  const observed = await pageWitness({
    app,
    release,
    files: exported,
    combined: true,
    sqlRoot: pair.sqlRoot,
    apxRoot: pair.directory,
  }).catch(() => undefined);
  if (!observed || observed.native !== input.native) return;
  await registerPagePair(binding, observed, !!input.persist);
  return {
    directory: pair.directory,
    files: exported,
    output: pair.output,
    proof: { method: 'native-apexlang-pair' as const, pairedSource: observed.apexlang, ...observed },
  };
}
export function splitDigests(root: Map<string, string>) {
  return Object.fromEntries([...root].map(([name, value]) => [name, hash(value)]));
}
export async function observePageExport(input: {
  candidate: PageExportCandidate;
  binding: string;
  persist?: boolean;
  app: string;
  files: Record<string, string>;
  live: () => Promise<Map<string, string> | undefined>;
  paired: () => Promise<PairedExport | undefined>;
}) {
  const { binding, app, candidate, files } = input;
  const { directory, release } = candidate;
  const choices: PagePair[] = [...pairs.values()].filter((p) => p.binding === binding && recent(p));
  if (!choices.length && input.persist) {
    const saved = await loadPagePair(binding);
    if (saved && recent(saved)) choices.push(saved);
  }
  if (!choices.length && candidate.phase !== 'plan') return;
  const live = await input.live();
  if (!live) return;
  const witness = await pageWitness({
    app,
    release,
    files,
    combined: false,
    sqlRoot: live,
    apxRoot: directory,
  }).catch(() => undefined);
  if (!witness) return;
  const previous = choices.find((p) => p.witness.layout === witness.layout && recent(p));
  if (previous) {
    remember(binding, previous);
    return {
      directory,
      files,
      output: 'Native SQL export compared with the paired APEXlang tree.',
      proof: {
        method: 'native-sql-comparison' as const,
        pairedSource: previous.witness.apexlang,
        ...witness,
      },
    };
  }
  if (candidate.phase !== 'plan') return;
  // Establish the correspondence only from an actual Oracle APEXlang export
  // bracketed by matching raw SQL exports. Never learn it from requested bytes.
  const pair = await input.paired();
  if (!pair) return;
  return confirmPagePair({
    pair,
    app,
    release,
    binding,
    persist: !!input.persist,
    native: witness.native,
  });
}
