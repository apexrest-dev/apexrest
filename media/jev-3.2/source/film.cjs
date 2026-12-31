// Two compositions share their animation clock, lettering and content.
const { createCanvas } = require('@napi-rs/canvas');
const {
  col,
  font,
  PI,
  sin,
  max,
  mix,
  fraction,
  norm,
  go,
  out,
  arc,
  tint,
  layer,
  at,
  grad,
  seg,
  rect,
  arrow,
  sparks,
  paper,
  text,
  code,
  underline,
  rich,
  ribbon,
} = require('./drawing.cjs');
const { cap, kind } = require('./keys.cjs');
const { words, english } = require('./locale.cjs');
const { cuts: cut, duration, marks: M } = words;
const { diagram } = require('./diagrams.cjs');
function init(wide = false) {
  const w = wide ? 1920 : 1080,
    h = wide ? 1080 : 1350;
  const canvas = createCanvas(w, h),
    c = canvas.getContext('2d', { alpha: false });
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  return { canvas, c, w, h, wide, bg: paper(w, h, wide) };
}
function bg(v, t) {
  const { c, bg, w, h } = v;
  c.globalAlpha = 1;
  c.drawImage(bg, 0, 0);
  const coats = [
    [cut[2], cut[3], '#ffe87f', 0.26],
    [cut[3], cut[4], '#a2e4ff', 0.3],
  ];
  for (const [a, b, color, o] of coats)
    layer(c, o * arc(t, a - 0.38, a + 0.37, b - 0.37, b + 0.38), () => {
      const g = grad(c, 0, h * 0.07, w * 0.6, h, [color + '8e', color]);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    });
}
function header(v, t) {
  const { c, w, wide } = v,
    m = wide ? 100 : 64,
    cy = wide ? 91 : 84,
    logoW = wide ? 301 : 251;
  const q = go(t, cut[6] - 0.14, cut[6] + 0.58);
  const width = mix(logoW, wide ? 616 : 557, q);
  const x = mix(m + logoW / 2, (wide ? w * 0.282 : w / 2) - (wide ? 102 : 91), q),
    y = mix(cy, wide ? 325 : 286, q) - 17 * sin(PI * q);
  const gutter = width * 0.063;
  c.fillStyle = tint(
    tint(col.paper, '#ffe87f', 0.151 * arc(t, cut[2] - 0.38, cut[2] + 0.37, cut[3] - 0.37, cut[3] + 0.38)),
    '#a2e4ff',
    0.179 * arc(t, cut[3] - 0.38, cut[3] + 0.37, cut[4] - 0.37, cut[4] + 0.38),
  );
  c.fillRect(
    x - width / 2 - gutter,
    y - width * 0.117 - gutter,
    width + 2 * gutter,
    width * 0.234 + 2 * gutter,
  );
  font.wordmark(c, x, y, width);
  const aVer = go(t, cut[6] + 0.15, cut[6] + 0.63);
  layer(c, aVer, () => {
    const lx = x + width / 2 + gutter + 10;
    seg(c, lx, y - 34, lx, y + 34, '#98948e', 2.2);
    code(c, words.test[4], lx + 26, y + 1, wide ? 66 : 60, { fill: col.red, align: 'left' });
  });
  const idx = cut.findLastIndex((time) => t >= time);
  const dt = t - cut[idx],
    left = (cut[idx + 1] ?? duration + 1) - t;
  const a = (idx ? out(dt, 0, 0.26) : 1) * go(left, 0, 0.18);
  const label = words.labels[idx],
    size = wide ? 29 : 25.5;
  const tw = font.run(label, 500, 'p', 0.02).w * size;
  const right = w - m;
  const lineEnd = right - tw - 22;
  layer(c, 1 - q, () => {
    seg(c, lineEnd - 41, cy + 1, lineEnd, cy + 1, col.red, 5);
    layer(c, a, () => code(c, label, right, cy + (1 - a) * 10, size, { align: 'right', space: 0.02 }));
  });
}
function title(v, lines, d, f, idx) {
  const { wide, c } = v,
    x = wide ? 105 : 540,
    align = wide ? 'left' : 'center';
  const width = wide ? 843 : 942;
  const l = lines.map((l, i) => {
    const [s, y0, y1, size, o = {}] = l;
    const a = idx ? go(d, -0.04 + 0.051 * i, 0.245 + 0.051 * i) : 1;
    const leave = go(f, 0.03 + 0.042 * i, 0.29 + 0.042 * i);
    const shift = idx ? (1 - out(d, -0.012 + 0.051 * i, 0.48 + 0.051 * i)) * 45 : (1 - out(d, 0, 0.63)) * 7;
    const y = (wide ? y1 : y0) + shift - (1 - leave) * 31;
    layer(c, a * leave, () =>
      rich(c, s, x, y, size * (wide ? 0.967 : 1), { align, max: width, weight: 777, space: -0.043, ...o }),
    );
    return y;
  });
  return l;
}
function captions(v, lines, d, f, idx) {
  const { wide, c } = v,
    x = wide ? 105 : 540,
    align = wide ? 'left' : 'center';
  const width = wide ? 855 : 945;
  for (let i = 0; i < lines.length; i++) {
    const [s, y0, y1, sz, opt = {}] = lines[i];
    const p = idx ? out(d, 0.3 + i * 0.064, 0.86 + i * 0.064) : 1;
    const exit = go(f, 0.04, 0.32);
    const y = (wide ? y1 : y0) + 26 * (1 - p) - 18 * (1 - exit);
    layer(c, p * exit, () =>
      rich(c, s, x, y, sz * (wide ? 0.912 : 1), { max: width, align, weight: 662, space: -0.03, ...opt }),
    );
  }
}
function clockStrip(v, t, exit = 1) {
  const { wide, c } = v;
  const x = wide ? 105 : 540,
    y = wide ? 721 : 1059;
  const size = wide ? 43 : 48;
  const align = wide ? 'left' : 'center';
  layer(c, exit, () => {
    ribbon(c, words.hook[3], x, y, size, { align, tilt: -0.022, mono: true });
    const str = words.test[6],
      next = words.test[7];
    const sizeTime = wide ? 95 : 108;
    const w1 = font.run(str, 779, 'm', -0.055).w * sizeTime;
    const w2 = font.run(next, 779, 'm', -0.055).w * sizeTime;
    const left = wide ? x : x - (w1 + w2 + 165) * 0.5;
    const yc = y + (wide ? 113 : 123);
    text(c, str, left, yc, sizeTime, { align: 'left', weight: 779, space: -0.055 });
    arrow(c, left + w1 + 82, yc + 1, 88, col.ink, 7.6);
    text(c, next, left + w1 + 165, yc, sizeTime, {
      align: 'left',
      weight: 779,
      space: -0.055,
      fill: col.red,
    });
    underline(c, left + w1 + 165 + w2 / 2, yc + sizeTime * 0.52, w2 * 1.03, go(t, 2.1, 2.77), col.red, 6.6);
  });
}
function handleKeys(v, t) {
  const { wide, c } = v;
  const atCut = cut[1],
    until = cut[2] - t;
  const turn = go(t, atCut - 0.34, atCut + 0.47);
  const input = t >= atCut;
  const entry = out(t, 0, 0.79);
  const accent =
    arc(t, 1.18, 1.38, 1.46, 1.77) + arc(t, atCut + 0.63, atCut + 0.83, atCut + 0.92, atCut + 1.23);
  const f = go(until, 0.005, 0.3);
  const ox = wide ? 1430 : 540,
    oy = wide ? 524 : 760;
  const s = wide ? 0.836 : 0.951;
  const tilt = mix(-0.143 + 0.032 * sin(t * 1.13), -0.008 + 0.026 * sin(t * 1.5), turn);
  const cue = arc(t, 1.39, 1.62, 2.21, 2.7) + arc(t, atCut + 0.78, atCut + 1.01, atCut + 1.53, atCut + 1.88);
  const micro = Math.sin(t * 2.15 + 0.3);
  layer(c, f, () =>
    at(
      c,
      ox,
      oy - (1 - f) * 38 + 9 * micro - 14 * (1 - entry),
      s * (0.96 + 0.04 * entry) * mix(0.91, 1, f),
      tilt,
      () => {
        for (const a of [-1, 1]) {
          const tm = t - atCut - 0.034 * a;
          const flip = arc(tm, -0.34, -0.03, 0.005, 0.37);
          const press = arc(
            t,
            atCut + 0.26 + 0.11 * a,
            atCut + 0.47 + 0.11 * a,
            atCut + 0.5 + 0.11 * a,
            atCut + 0.75 + 0.11 * a,
          );
          const distance = 357 + turn * 6 + flip * 74 + (1 - entry) * 9;
          const x = a * distance;
          const y = -14 * flip + 27 * a * flip - 3 * micro * a;
          const change = tm > -0.014;
          const opacity = 1 - flip;
          cap(c, x, y, 1 - 0.08 * flip, 0.22 * flip * a, {
            w: 214,
            label: a < 0 ? '{' : '}',
            opacity,
            press,
            legend: change
              ? (p) => kind(p, a < 0 ? 'text' : 'photo', fraction((t - atCut + 0.04) / 1.67))
              : null,
          });
        }
        cap(c, 0, 4 * Math.sin(2.15 * t), 1, 0, { red: true, label: M.model, press: accent });
        if (cue > 0) {
          const size = mix(0.63, 1, cue) * (wide ? 0.84 : 0.61);
          layer(c, cue, () => {
            // In the classification shot the red rule sits above the switch.
            // Let the two press marks fall beneath the cap to clear that text.
            const below = input && !wide;
            sparks(c, -179, below ? 184 : -124, size, below ? 2.02 : -2.02);
            sparks(c, 174, below ? 184 : -125, size, below ? 1.04 : -1.04);
          });
        }
      },
    ),
  );
}
function titles(v, t, i) {
  const c = v.c,
    d = t - cut[i],
    f = cut[i + 1] - t;
  if (i === 0) {
    const b = words.hook;
    title(
      v,
      [
        [b[0], 266, 273, english ? 125 : 104, { red: M.model }],
        [
          b[1],
          388,
          393,
          104,
          english ? { red: 'Oracle APEX' } : { highlight: M.factor, paint: go(d, 0.18, 0.91) },
        ],
        [
          b[2],
          508,
          509,
          english ? 108 : 101,
          english ? { highlight: M.factor, paint: go(d, 0.18, 0.91) } : { red: M.platform },
        ],
      ],
      d,
      f,
      i,
    );
    clockStrip(v, t, go(f, 0.04, 0.31));
  } else if (i === 1) {
    const b = words.input;
    title(
      v,
      [
        [b[0], 263, 265, 112, { red: M.model }],
        [b[1], 389, 398, 108, { highlight: M.text, paint: go(d, 0.32, 0.94) }],
        [b[2], 512, 526, 116, { red: M.image, line: M.image, lineAt: go(d, 0.99, 1.6) }],
      ],
      d,
      f,
      i,
    );
    captions(
      v,
      [
        [b[3], 1091, 735, 58],
        [b[4], 1177, 819, 62, { red: M.platform }],
      ],
      d,
      f,
      i,
    );
  } else if (i === 2) {
    const b = words.example;
    title(
      v,
      [
        [b[0], 274, 302, 100],
        [b[1], 402, 432, 123, { red: M.cards }],
      ],
      d,
      f,
      i,
    );
    captions(
      v,
      [
        [b[2], 1087, 725, 57.5],
        [b[3], 1172, 809, 65, { highlight: M.fourth, paint: go(d, 1.7, 2.33) }],
      ],
      d,
      f,
      i,
    );
  } else if (i === 3) {
    const b = words.parallel;
    title(
      v,
      [
        [b[0], 255, 321, 121, { red: M.request }],
        [b[1], 386, 461, 105, { highlight: '10', paint: go(d, 0.39, 0.87) }],
      ],
      d,
      f,
      i,
    );
    captions(
      v,
      [
        [b[2], 1100, 718, 66],
        [b[3], 1186, 811, 65, { red: M.setting }],
      ],
      d,
      f,
      i,
    );
  } else if (i === 4) {
    const b = words.calls;
    title(
      v,
      [
        [b[0], 274, 309, 111],
        [b[1], 408, 457, 133, { red: b[1], line: b[1], lineAt: go(d, 0.36, 0.95) }],
      ],
      d,
      f,
      i,
    );
    captions(
      v,
      [
        [b[2], 1092, 723, 68],
        [b[3], 1187, 816, 65, { highlight: M.finish, paint: go(d, 1.48, 2.11) }],
      ],
      d,
      f,
      i,
    );
  } else if (i === 5) {
    const b = words.test;
    title(
      v,
      [
        [b[0], 271, 331, 88],
        [b[1], 445, 503, 165, { red: M.speed, highlight: M.times, paint: go(d, 0.19, 0.81) }],
      ],
      d,
      f,
      i,
    );
    captions(
      v,
      [
        [b[8], 1118, 725, 46, { ink: col.soft, weight: 581, space: -0.014 }],
        [b[9], 1185, 786, 46, { ink: col.soft, weight: 581, space: -0.014 }],
      ],
      d,
      f,
      i,
    );
  }
}
function progress(v, t) {
  const { wide, c, w, h } = v;
  const y = h - (wide ? 75 : 72);
  const alpha = arc(t, cut[1] + 0.05, cut[1] + 0.34, cut[6] - 0.3, cut[6] - 0.02);
  layer(c, alpha, () => {
    for (let i = 0; i < 5; i++) {
      const x = w * 0.5 + (i - 2) * 67;
      const q =
        0.32 * go(t, cut[i + 1] - 0.12, cut[i + 1] + 0.13) +
        0.68 * norm(t, cut[i + 1] + 0.13, cut[i + 2] - 0.09);
      rect(c, x - 27, y, 54, 8, 4, '#d7d4ca');
      if (q > 0) rect(c, x - 27, y, 54 * q, 8, 4, col.red);
    }
  });
}
function frame(v, t) {
  const { c, wide, w, h } = v;
  bg(v, t);
  for (let i = 0; i < 6; i++)
    if (t >= cut[i] - 0.07 && t < cut[i + 1]) {
      titles(v, t, i);
      if (i >= 2) diagram(v, t, i, t - cut[i], cut[i + 1] - t);
    }
  if (t < cut[2]) handleKeys(v, t);
  if (t >= cut[6] - 0.12) diagram(v, t, 6, t - cut[6], duration - t);
  progress(v, t);
  header(v, t);
  return v.canvas;
}
module.exports = { frame, init, duration, cut, font, handleKeys, clockStrip, bg, header };
