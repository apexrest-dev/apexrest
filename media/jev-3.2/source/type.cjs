// Load the project's original wordmark, Manrope and IBM Plex Mono as vector paths.
const fs = require('node:fs'),
  path = require('node:path');
const fk = require('fontkit'),
  woff = require('wawoff2');
const { Path2D, DOMMatrix, loadImage } = require('@napi-rs/canvas');
const assets = path.join(__dirname, 'assets');
const fonts = {},
  instances = new Map(),
  types = new Map(),
  paths = new WeakMap(),
  missing = new Set();
let logo, icon;
const read = (name) => fs.readFileSync(path.join(assets, name));
async function init() {
  for (const kind of ['m', 'p'])
    for (const subset of ['latin', 'cyrillic', 'latin-ext']) {
      const name = (kind === 'm' ? 'manrope-variable-' : 'ibm-plex-mono-500-') + subset + '.woff2';
      const buf = Buffer.from(await woff.decompress(read('fonts/' + name)));
      fonts[kind + subset] = fk.create(buf);
    }
  const svg = read('brand/apexrest-logo.svg').toString('utf8');
  icon = await loadImage(
    Buffer.from(
      read('brand/apexrest-symbol.svg').toString('utf8').replace('<svg ', '<svg width="768" height="768" '),
    ),
  );
  // Supersampled rasterization of the unmodified official viewBox.
  logo = await loadImage(Buffer.from(svg.replace('<svg ', '<svg width="2208" height="516" ')));
}
function fontOf(kind, weight, ch) {
  const cp = ch.codePointAt(0);
  let face = ['latin', 'cyrillic', 'latin-ext'].find((s) => fonts[kind + s].hasGlyphForCodePoint(cp));
  if (!face) {
    missing.add(ch);
    throw Error('Missing glyph ' + ch + ' U+' + cp.toString(16) + ' (' + kind + ')');
  }
  const f = kind + face,
    id = f + (kind === 'm' ? weight : 500);
  if (!instances.has(id))
    instances.set(id, kind === 'm' ? fonts[f].getVariation({ wght: weight }) : fonts[f]);
  return instances.get(id);
}
function getPath(g) {
  if (!paths.has(g)) paths.set(g, g.path.commands);
  return paths.get(g);
}
function run(txt, weight = 760, kind = 'm', space = -0.038) {
  const key = JSON.stringify([txt, weight, kind, space]);
  if (types.has(key)) return types.get(key);
  let parts = [];
  for (const ch of txt) {
    const face = fontOf(kind, weight, ch);
    if (parts.at(-1)?.face !== face) parts.push({ face, str: '' });
    parts.at(-1).str += ch;
  }
  let x = 0,
    seq = [],
    x0 = 1e6,
    x1 = -1e6,
    y0 = 1e6,
    y1 = -1e6;
  for (let { face, str } of parts) {
    const layout = face.layout(str),
      s = 1 / face.unitsPerEm;
    layout.glyphs.forEach((g, i) => {
      const p = layout.positions[i];
      const rad = g.bbox;
      if (g.id === 0) throw Error('Unresolved ' + str);
      const left = x + p.xOffset * s,
        base = p.yOffset * s;
      if (rad.maxX > rad.minX && Number.isFinite(rad.maxX)) {
        seq.push({ p: getPath(g), left, base, s });
        x0 = Math.min(x0, left + rad.minX * s);
        x1 = Math.max(x1, left + rad.maxX * s);
        y0 = Math.min(y0, base + rad.minY * s);
        y1 = Math.max(y1, base + rad.maxY * s);
      }
      x += p.xAdvance * s + space + (kind === 'm' && g.codePoints[0] === 32 ? 0.06 : 0);
    });
  }
  const outline = new Path2D();
  for (const { p, left, base, s } of seq)
    for (const { command, args } of p) {
      outline[command](...args.map((a, i) => (i % 2 === 0 ? (left + a * s) * 1000 : -(base + a * s) * 1000)));
    }
  const ret = { outline, advance: x - space, w: x1 - x0, h: y1 - y0, x0, x1, y0, y1 };
  types.set(key, ret);
  return ret;
}
function drawType(c, txt, x, y, size, fill, opt = {}) {
  const {
    weight = 760,
    mono = false,
    space = mono ? 0.038 : -0.04,
    align = 'center',
    max = Infinity,
    vertical = 'visual',
    opacity = 1,
  } = opt;
  const r = run(txt, weight, mono ? 'p' : 'm', space);
  size = Math.min(size, max / r.w);
  const xoff = align === 'left' ? r.x0 : align === 'right' ? r.x1 : (r.x0 + r.x1) / 2;
  const yoff = vertical === 'visual' ? (r.y0 + r.y1) / 2 : vertical === 'cap' ? 0.36 : 0;
  c.save();
  c.fillStyle = fill;
  c.globalAlpha *= Math.min(1, Math.max(0, opacity));
  const path = new Path2D();
  path.addPath(r.outline, new DOMMatrix([size / 1000, 0, 0, size / 1000, x - xoff * size, y + yoff * size]));
  c.fill(path);
  c.restore();
  return { w: size * r.w, h: size * r.h, sz: size };
}
function wordmark(c, x, y, width) {
  const h = (width * 86) / 368;
  c.drawImage(logo, x - width / 2, y - h / 2, width, h);
}
function symbol(c, x, y, w) {
  c.drawImage(icon, x - w / 2, y - w / 2, w, w);
}
module.exports = { init, drawType, wordmark, symbol, run, missing };
