// Explanations use only geometric symbols, never interface captures.
const {
  col,
  PI,
  sin,
  max,
  abs,
  clamp,
  mix,
  fraction,
  go,
  out,
  arc,
  tint,
  layer,
  at,
  path,
  seg,
  rect,
  circle,
  arrow,
  sparks,
  text,
  code,
} = require('./drawing.cjs');
const { cap, kind } = require('./keys.cjs');
const { words } = require('./locale.cjs');
const s = words.test,
  model = words.marks.model;
function guide(c, x, r, q) {
  const upper = -191;
  const len = 134;
  layer(c, q, () => {
    for (const a of [-1, 1]) {
      const u = a * x;
      seg(c, u, upper - 26, u, upper + 32, col.ink, 3.8);
      seg(c, u, upper, a * len, upper, col.ink, 3.5);
      path(
        c,
        [
          [u - a * 21, upper - 12],
          [u, upper],
          [u - a * 21, upper + 12],
        ],
        col.ink,
        3.8,
      );
    }
    code(c, r, 0, upper, 41, { max: 239, space: -0.035 });
  });
}
function example(c, t, d) {
  const bend = go(d, 1.49, 2.38),
    show = go(d, -0.01, 0.51);
  const width = 215,
    mid = 58;
  guide(c, 303 + bend * 106, words.measure[bend < 0.5 ? 0 : 1], show);
  for (let i = 0; i < 4; i++)
    for (let row = 0; row < 2; row++) {
      const entry = out(d, 0.01 + 0.053 * i + 0.036 * row, 0.57 + 0.053 * i + 0.036 * row);
      const added = i === 3;
      const p = added ? out(d, 1.68 + 0.115 * row, 2.46 + 0.115 * row) : entry;
      const x = (i - 1 - bend * 0.5) * width + (added ? (1 - p) * 94 : 0);
      const y = mid + (row - 0.5) * 162 - 12 - (1 - p) * 48;
      const a = added ? 0.23 * (1 - p) : 0.04 * (1 - p);
      const press = added
        ? arc(d, 2.32, 2.52, 2.56, 2.79)
        : arc(d, 0.67 + i * 0.13, 0.82 + i * 0.13, 0.93 + i * 0.13, 1.13 + i * 0.13);
      cap(c, x, y, 0.515 * (0.91 + 0.09 * p), a, {
        w: 363,
        red: added,
        opacity: p,
        press,
        legend: (v) => {
          if (added) {
            seg(v, -45, 0, 45, 0, '#fffcf6', 19);
            seg(v, 0, -45, 0, 45, '#fffcf6', 19);
          } else {
            // A repeated card symbol indicates one column without imitating an APEX screen.
            rect(v, -117, -53, 234, 108, 11, null, '#5b5952', 9);
            circle(v, -60, 0, 25, col.red);
            seg(v, -12, -15, 78, -15, col.ink, 10);
            seg(v, -12, 16, 46, 16, col.ink, 10);
          }
        },
      });
    }
  const k = arc(d, 2.36, 2.56, 3.19, 3.48);
  layer(c, k, () => sparks(c, 413, -103, 0.67 * k, -0.72));
}
function bus(c, x, y, q, p) {
  // Copper paths join the ten symbols to one shared request.
  const sg = Math.sign(y);
  const fromX = x * 0.227;
  const points = [
    [fromX, sg * 37],
    [fromX, sg * 75],
    [x * 0.86, sg * 104],
    [x, sg * 154],
  ];
  function bez(f) {
    const [a, b, d, e] = points,
      v = 1 - f;
    return [0, 1].map(
      (k) => a[k] * v * v * v + 3 * b[k] * f * v * v + 3 * d[k] * v * f * f + e[k] * f * f * f,
    );
  }
  layer(c, q, () => {
    c.beginPath();
    c.moveTo(...points[0]);
    c.bezierCurveTo(...points[1], ...points[2], ...points[3]);
    c.lineWidth = 4;
    c.strokeStyle = '#7e9ca4';
    c.stroke();
    if (p > 0 && p < 1) {
      const chain = Array.from({ length: 10 }, (_, i) => bez(clamp(p - (9 - i) * 0.024)));
      path(c, chain, col.red, 5.5);
      circle(c, ...bez(p), 7.3, col.red);
    }
  });
}
const glyphs = ['bar', 'calendar', 'cards', 'curve', 'map', 'clock', 'pie', 'report', 'check', 'rows'];
function parallel(c, t, d) {
  const nodes = [];
  for (let i = 0; i < 10; i++) {
    const j = (i % 5) - 2,
      x = j * 178,
      y = i > 4 ? 201 : -212;
    const shift = abs(j) * 0.047;
    const show = out(d, 0.12 + shift, 0.8 + shift);
    const p = fraction((d - 0.48 - shift) * 0.835);
    nodes.push({ i, x, y, show, p, shift });
    bus(c, x, y, show, p);
  }
  for (const { i, x, y, show, p, shift } of nodes) {
    cap(c, x, y + (1 - show) * Math.sign(y) * 46, 0.482 * (0.8 + 0.2 * show), 0.02 * sin(t * 2 + i * 3), {
      opacity: show,
      w: 237,
      press: arc(p, 0.82, 0.93, 0.95, 1) * 0.92,
      legend: (v) => kind(v, glyphs[i]),
    });
  }
  const press =
    arc(d, 0.41, 0.58, 0.64, 0.87) + arc(d, 1.6, 1.77, 1.86, 2.12) + arc(d, 2.8, 2.97, 3.02, 3.25);
  cap(c, 0, -11, 0.569, -0.021 + 0.019 * sin(t * 2.52), { red: true, press, label: model });
}
// Columns are chronological. Each count is a real plugin call in the reference run.
const counts = [5, 6, 7, 5, 6, 7, 5, 6, 7, 6];
function calls(c, t, d) {
  const left = -249,
    right = 249;
  const enter = out(d, 0.05, 0.56),
    est = out(d, 0.44, 1),
    reveal = out(d, 0.69, 1.41);
  layer(c, enter, () => {
    code(c, words.test[2], left, -203, 50, { fill: col.soft });
    code(c, words.test[4], right, -203, 50, { fill: col.red });
    text(c, '60', left, -55, 211, { weight: 790, space: -0.06 });
  });
  layer(c, est, () => at(c, 0, -51, est, 0, () => arrow(c, 0, 0, 126, col.ink, 10)));
  layer(c, reveal, () =>
    text(c, '11', right, -55 + 46 * (1 - reveal), 211, { weight: 790, space: -0.04, fill: col.red }),
  );
  for (let i = 0; i < 10; i++) {
    const x = left + (i - 4.5) * 35.5,
      tx = right + (i - 4.5) * 35.5;
    const q = go(d, 0.8 + 0.071 * i, 1.59 + 0.071 * i);
    const fly = arc(d, 0.74 + 0.071 * i, 0.91 + 0.071 * i, 1.59 + 0.071 * i, 1.75 + 0.071 * i);
    for (let j = 0; j < counts[i]; j++) {
      const y = 155 + 29 * (j - (counts[i] - 1) * 0.5);
      const now = out(d, 0.025 * i + 0.025 * j, 0.45 + 0.025 * i + 0.025 * j);
      circle(c, x, y, 9 * now, tint('#43423f', '#96938e', q));
      layer(c, fly, () => circle(c, mix(x, tx, q), mix(y, 113, q) - 55 * sin(q * PI), 8, col.red));
    }
    circle(c, tx, 113, 11 * go(q, 0.7, 1), col.red);
  }
  const k = out(d, 2.17, 2.72);
  layer(c, k, () => {
    seg(c, right - 55, 208, right - 23, 208, col.ink, 4.5);
    seg(c, right - 39, 192, right - 39, 224, col.ink, 4.5);
    at(c, right + 38, 208, 0.203 * k, -0.04, () =>
      cap(c, 0, -20, 1, 0, {
        w: 235,
        red: true,
        legend: (v) => {
          path(
            v,
            [
              [-48, 1],
              [-13, 39],
              [56, -40],
            ],
            '#fffcf6',
            19,
          );
        },
      }),
    );
  });
}
module.exports = { example, parallel, calls, counts };
