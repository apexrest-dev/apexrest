const {
  col,
  PI,
  sin,
  min,
  max,
  mix,
  fraction,
  go,
  out,
  arc,
  layer,
  at,
  seg,
  rect,
  arrow,
  sparks,
  text,
  code,
  underline,
  rich,
  ribbon,
} = require('./drawing.cjs');
const { cap } = require('./keys.cjs');
const { example, parallel, calls } = require('./scenes.cjs');
const { words } = require('./locale.cjs');
const s = words.test;
function bars(c, d, wide) {
  const length = 922;
  const x = -length * 0.5;
  const tick = go(d, 0.46, 2.38);
  const fraction = 5088.4 / 10198.1;
  for (let i = 0; i < 2; i++) {
    const y = -153 + i * 229;
    const show = out(d, 0.11 + i * 0.09, 0.62 + i * 0.09);
    const limit = i === 0 ? tick : min(fraction, tick);
    layer(c, show, () => {
      const ty = y + (1 - show) * 25;
      const tone = i ? col.red : col.ink;
      code(c, s[2 + i * 2], x, ty, 51, { align: 'left', fill: tone });
      seg(c, x + 119, ty - 34, x + 119, ty + 34, '#b3b0aa', 2.4);
      const lines = s[3 + i * 2].split('\n');
      for (let n = 0; n < lines.length; n++) {
        text(c, lines[n], x + 149, ty + (n - (lines.length - 1) * 0.5) * 50, 45, {
          max: 524,
          weight: 665,
          space: -0.027,
          align: 'left',
        });
      }
      code(c, s[6 + i], x + length, ty, 50, { align: 'right', fill: tone, space: -0.014 });
      if (i === 1) underline(c, x + length - 88, ty + 32, 176, go(d, 2.38, 3.18), col.red, 5);
      const yy = ty + (i ? 75 : 90);
      rect(c, x, yy - 20, length, 40, 3, '#e1dfd9');
      if (limit > 0.0001) rect(c, x, yy - 20, length * limit, 40, 3, i ? col.red : col.gray);
    });
  }
}
function end(v, t, d) {
  const { c, wide, w, h } = v;
  const e = out(d, -0.04, 0.77),
    key = out(d, 0.035, 0.68);
  const x = wide ? w * 0.282 : w / 2,
    ky = wide ? 443 : 703,
    kx = wide ? 1411 : 540;
  layer(c, e, () => {
    const y = wide ? 521 : 443;
    rich(c, words.outro[0], x, y + 40 * (1 - e), wide ? 66 : 76, {
      max: wide ? 818 : 933,
      weight: 733,
      red: 'Oracle APEX',
    });
  });
  layer(c, key, () => {
    const tilt = -0.116 + 0.035 * sin(2 * t);
    const hit = arc(d, 0.76, 0.93, 1.04, 1.22);
    const a = out(d, 0.81, 1.19);
    at(c, kx, ky + 67 * (1 - key) + 8 * sin(t * 3), mix(0.87, 1, key) * (wide ? 1.38 : 1.13), tilt, () => {
      cap(c, 0, 0, 1.04, 0, { red: true, press: hit, label: words.marks.model });
      layer(c, a, () => {
        for (const r of [-1, 1]) sparks(c, r * 244, 3, a * 0.81, r < 0 ? PI : 0);
      });
    });
  });
  const b = out(d, 0.27, 0.87);
  layer(c, b, () =>
    ribbon(c, words.outro[1], kx, (wide ? 823 : 1009) + 20 * (1 - b), wide ? 48 : 46, { tilt: -0.034 }),
  );
  const cta = out(d, 0.42, 1.11);
  layer(c, cta, () => {
    const y = (wide ? 746 : 1183) + 27 * (1 - cta);
    at(c, x, y, 1, 0, () => {
      rect(c, -241, -64, 482, 128, 16, col.ink);
      code(c, words.outro[2], -40, 0, 53, { space: -0.02, fill: '#fff' });
      at(c, 160, 1, 1, -PI / 4, () => arrow(c, 0, 0, 59, col.yellow, 6));
    });
  });
}
function diagram(v, t, i, d, f) {
  const { wide, c } = v;
  if (i === 6) return end(v, t, d);
  const enter = out(d, -0.07, 0.59),
    leave = go(f, 0.03, 0.35);
  const alpha = go(d, -0.026, 0.22) * leave;
  const size = wide ? 0.908 : 1;
  const X = wide ? 1430 : 540,
    Y = wide ? 542 : [0, 0, 731, 741, 740, 804][i];
  layer(c, alpha, () =>
    at(
      c,
      X,
      Y + 31 * (1 - enter) - 28 * (1 - leave),
      size * (0.92 + 0.08 * enter) * (0.97 + 0.03 * leave),
      0,
      () => {
        if (i === 2) example(c, t, d);
        if (i === 3) parallel(c, t, d);
        if (i === 4) calls(c, t, d);
        if (i === 5) bars(c, d, wide);
      },
    ),
  );
}
module.exports = { diagram };
