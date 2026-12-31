// APEXREST paper, typography and annotations.
const { createCanvas } = require('@napi-rs/canvas');
const font = require('./type.cjs');
const { sin, cos, PI, abs, pow, min, max, sqrt } = Math;
const col = {
  paper: '#faf9f6',
  ink: '#1e1e1e',
  soft: '#42413f',
  muted: '#62615e',
  line: '#dedcd6',
  red: '#c93424',
  accent: '#bc3123',
  signal: '#b82e2e',
  yellow: '#ffd541',
  blue: '#31bef9',
  green: '#286348',
  navy: '#132b43',
  corn: '#fff5cd',
  sky: '#e2f5fc',
  frost: '#f7f6f1',
  gray: '#858581',
};
const clamp = (t, l = 0, h = 1) => max(l, min(t, h));
const mix = (a, b, t) => a + (b - a) * t;
const fraction = (n) => n - Math.floor(n);
const rand = (n) => fraction(sin(n * 89.832 + 759.31) * 9261.94);
const norm = (t, a, b) => clamp((t - a) / (b - a));
const ease = (p) => p * p * p * (10 + p * (-15 + 6 * p));
const go = (t, a, b) => ease(norm(t, a, b));
const out = (t, a, b) => 1 - (1 - norm(t, a, b)) ** 4;
const arc = (t, a, b, c, d) => go(t, a, b) * (1 - go(t, c, d));
function rgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}
function tint(a, b, p) {
  const l = rgb(a),
    r = rgb(b);
  return (
    '#' +
    l
      .map((n, i) =>
        Math.round(mix(n, r[i], clamp(p)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
function layer(c, o, draw) {
  if (o < 0.001) return;
  c.save();
  c.globalAlpha *= clamp(o);
  draw();
  c.restore();
}
function at(c, x, y, k, rot, draw) {
  if (k <= 0) return;
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  c.scale(k, k);
  draw();
  c.restore();
}
function grad(c, x, y, u, v, s) {
  const g = c.createLinearGradient(x, y, u, v);
  s.forEach((v, i) =>
    Array.isArray(v) ? g.addColorStop(v[0], v[1]) : g.addColorStop(i / (s.length - 1), v),
  );
  return g;
}
function path(c, pts, color, w = 2, fill = null, close = false) {
  if (!pts.length) return;
  c.beginPath();
  c.moveTo(...pts[0]);
  for (const p of pts.slice(1)) c.lineTo(...p);
  if (close) c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (w && color) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
}
function seg(c, x, y, u, v, color, w = 2) {
  path(
    c,
    [
      [x, y],
      [u, v],
    ],
    color,
    w,
  );
}
function rect(c, x, y, w, h, r, fill, line = null, weight = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.lineWidth = weight;
    c.strokeStyle = line;
    c.stroke();
  }
}
function circle(c, x, y, r, color, lw = 0) {
  if (r < 0.01) return;
  c.beginPath();
  c.arc(x, y, r, 0, PI * 2);
  if (lw) {
    c.lineWidth = lw;
    c.strokeStyle = color;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}
function arrow(c, x, y, w, color = col.ink, weight = 6) {
  seg(c, x - w / 2, y, x + w / 2, y, color, weight);
  const d = w * 0.23;
  path(
    c,
    [
      [x + w / 2 - d, y - d],
      [x + w / 2, y],
      [x + w / 2 - d, y + d],
    ],
    color,
    weight,
  );
}
function sparks(c, x, y, k, r, color = col.red) {
  at(c, x, y, k, r, () => {
    for (const [a, w, d] of [
      [-0.58, 56, 20],
      [0.02, 82, 18],
      [0.48, 51, 24],
    ]) {
      seg(c, d * cos(a), d * sin(a), (w + d) * cos(a), (w + d) * sin(a), color, 6.6);
    }
  });
}
function noise(c, w, h, amp = 3.0, seed = 37106) {
  const d = c.getImageData(0, 0, w, h),
    a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    let n = amp * ((seed >>> 23) / 512 - 0.5);
    a[i] += n;
    a[i + 1] += n;
    a[i + 2] += n;
  }
  c.putImageData(d, 0, 0);
}
function paper(w, h, wide) {
  const board = createCanvas(w, h),
    c = board.getContext('2d');
  c.fillStyle = col.paper;
  c.fillRect(0, 0, w, h);
  const grid = wide ? 45 : 42;
  c.beginPath();
  for (let x = 0; x < w; x += grid) {
    c.moveTo(x + 0.5, 0);
    c.lineTo(x + 0.5, h);
  }
  for (let y = 0; y < h; y += grid) {
    c.moveTo(0, y + 0.5);
    c.lineTo(w, y + 0.5);
  }
  c.strokeStyle = '#c9c4ba4e';
  c.lineWidth = 1.1;
  c.stroke();
  let g = c.createRadialGradient(w * 0.3, h * 0.23, 50, w * 0.34, h * 0.25, w * 1.1);
  g.addColorStop(0, '#ffffff2c');
  g.addColorStop(0.6, '#f3ede307');
  g.addColorStop(1, '#c6af8a12');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  noise(c, w, h, 3.8);
  return board;
}
function text(c, s, x, y, sz, opt = {}) {
  const {
    fill = col.ink,
    weight = 755,
    space = -0.044,
    max = Infinity,
    align = 'center',
    mono = false,
  } = opt;
  return font.drawType(c, s, x, y, sz, fill, { weight, space, align, max, mono });
}
function code(c, s, x, y, sz, opt = {}) {
  return text(c, s, x, y, sz, { mono: true, space: 0.004, weight: 500, ...opt });
}
function mark(c, x, y, w, h, amt = 1, angle = -0.021, color = col.yellow) {
  if (amt < 0.001) return;
  at(c, x, y, 1, angle, () => {
    const X = -w / 2,
      E = X + w * amt;
    path(
      c,
      [
        [X - 3, -0.48 * h],
        [X + w * 0.08 * amt, -0.5 * h],
        [E + 4, -0.54 * h],
        [E - 1, 0.16 * h],
        [E + 1, 0.44 * h],
        [X + 0.61 * w * amt, 0.5 * h],
        [X - 5, 0.5 * h],
        [X - 1, -0.22 * h],
      ],
      null,
      0,
      color,
      true,
    );
    path(
      c,
      [
        [X - 5, 0.44 * h],
        [X + w * 0.65 * amt, 0.42 * h],
        [E, 0.44 * h],
        [E + 0.7, 0.5 * h],
        [X - 7, 0.54 * h],
      ],
      null,
      0,
      color + 'c2',
      true,
    );
  });
}
function underline(c, x, y, w, p = 1, color = col.red, thick = 8) {
  p = clamp(p);
  if (p < 0.002) return;
  c.save();
  c.translate(x, y);
  c.rotate(-0.015);
  const a = [],
    b = [];
  for (let i = 0; i <= 36; i++) {
    const t = (p * i) / 36,
      xx = (t - 0.5) * w,
      yy = w * 0.013 * (2 * t - 1) ** 2 + sin(7 * t + 2) * 0.75;
    a.push([xx, yy]);
    b.unshift([xx, yy + thick * (0.48 + 0.65 * Math.sin((0.08 + 0.91 * t) * PI))]);
  }
  path(c, a.concat(b), null, 0, color, true);
  c.restore();
}
// Only one glyph run determines the letter spacing, including around the highlighted word.
function rich(c, s, x, y, sz, opt = {}) {
  const {
    weight = 775,
    space = -0.047,
    max = 937,
    align = 'center',
    ink = col.ink,
    red,
    highlight,
    paint = 1,
    line,
    lineAt = 1,
    redColor = col.red,
  } = opt;
  const run = (t) => font.run(t, weight, 'm', space),
    r = run(s);
  const f = Math.min(sz, max / r.w);
  let left = x - (align === 'left' ? 0 : align === 'right' ? f * r.w : (f * r.w) / 2);
  const find = (t) => {
    const i = s.indexOf(t);
    if (i < 0) throw Error('Missing emphasis in ' + s + ' => ' + t);
    const prefix = i ? run(s.slice(0, i)).advance + space : 0;
    const ch = run(t);
    const lo = left + (prefix + ch.x0 - r.x0) * f,
      hi = lo + f * ch.w;
    return { x: (lo + hi) / 2, w: hi - lo, lo, hi };
  };
  if (highlight) {
    let b = find(highlight);
    mark(c, b.x, y + 0.125 * f, b.w + f * 0.23, f * 0.568, paint, -0.033);
  }
  const draw = (color) => text(c, s, left, y, f, { fill: color, weight, space, align: 'left' });
  draw(ink);
  if (red) {
    const b = find(red);
    c.save();
    c.beginPath();
    c.rect(b.lo - f * 0.044, y - f, b.w + f * 0.088, 2 * f);
    c.clip();
    draw(redColor);
    c.restore();
  }
  if (line) {
    const b = find(line);
    underline(
      c,
      b.x,
      y + f * r.h * 0.54 + f * 0.098,
      b.w + 0.052 * f,
      lineAt,
      col.red,
      Math.max(4.5, f * 0.062),
    );
  }
  return { left, width: r.w * f, height: r.h * f, size: f };
}
function ribbon(c, s, x, y, sz, opt = {}) {
  const { mono = true, align = 'center', tilt = -0.032, max = 900, ink = col.ink, bg = col.yellow } = opt;
  const run = font.run(s, mono ? 500 : 740, mono ? 'p' : 'm', mono ? -0.005 : -0.024);
  const size = min(sz, max / run.w),
    width = run.w * size;
  at(c, x + (align === 'left' ? width / 2 + sz * 0.38 : 0), y, 1, tilt, () => {
    mark(c, 0, 0, width + size * 0.81, size * 1.29, 1, 0, bg);
    text(c, s, 0, 0, size, { weight: mono ? 500 : 740, mono, space: mono ? -0.005 : -0.024, fill: ink });
  });
  return width;
}
module.exports = {
  col,
  font,
  PI,
  sin,
  cos,
  min,
  max,
  abs,
  clamp,
  mix,
  fraction,
  rand,
  norm,
  ease,
  go,
  out,
  arc,
  tint,
  layer,
  at,
  grad,
  path,
  seg,
  rect,
  circle,
  arrow,
  sparks,
  noise,
  paper,
  text,
  code,
  mark,
  underline,
  rich,
  ribbon,
};
