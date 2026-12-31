// Orthographic extrusion of a tapered cap. Translation of the top along the switch
// stem shortens the visible skirt and changes the shadow, while the base stays fixed.
const { createCanvas } = require('@napi-rs/canvas');
const {
  col,
  PI,
  sin,
  min,
  max,
  clamp,
  mix,
  layer,
  at,
  grad,
  path,
  seg,
  rect,
  circle,
  noise,
  text,
  code,
} = require('./drawing.cjs');
const W = 437,
  H = 230,
  R = 42,
  DEPTH = 51;
const samples = new Map();
function cached(tag, width, height, scale, draw) {
  if (samples.has(tag)) return samples.get(tag);
  const canvas = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale)),
    c = canvas.getContext('2d');
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.translate(canvas.width / 2, canvas.height / 2);
  c.scale(scale, scale);
  draw(c, canvas);
  samples.set(tag, canvas);
  return canvas;
}
function shade(c, w, d) {
  const image = cached('shadow' + w, w + 276, H + 297, 1.3, (p, cn) => {
    const img = p.createImageData(cn.width, cn.height),
      pixels = img.data;
    for (let j = 0; j < cn.height; j++)
      for (let i = 0; i < cn.width; i++) {
        const x = (i - cn.width / 2) / 1.3,
          y = (j - cn.height / 2) / 1.3;
        let alpha = 0;
        for (const [dx, dy, s, a] of [
          [16, 23, 27, 0.155],
          [7, 10, 12, 0.189],
          [1, 4, 3.8, 0.26],
        ]) {
          const rx = max(0, Math.abs(x - dx) - w / 2 + R),
            ry = max(0, Math.abs(y - dy) - H / 2 + R);
          const dist = max(0, Math.sqrt(rx * rx + ry * ry) - R + 3);
          alpha += a * Math.exp((-0.5 * dist * dist) / (s * s));
        }
        const k = (j * cn.width + i) * 4;
        pixels[k] = 44;
        pixels[k + 1] = 29;
        pixels[k + 2] = 20;
        pixels[k + 3] = 255 * alpha;
      }
    p.putImageData(img, 0, 0);
  });
  const h = H + 297,
    b = w + 276;
  c.drawImage(image, -b / 2, d - h / 2, b, h);
}
function topImage(w, red) {
  const sw = w + 30,
    sh = H + 30;
  return cached('face' + red + w, sw, sh, 2.1, (p, cn) => {
    const rim = red
      ? ['#ffac88', '#ff7654', '#c42f21', '#a6251a', '#fa6241']
      : ['#fff', '#fffeff', '#e1dcd5', '#dbd5cc', '#f1ebe4'];
    rect(p, -w / 2, -H / 2, w, H, R, grad(p, -w / 2, -H / 2, w / 2, H / 2, rim));
    const b = 2.2;
    p.save();
    p.beginPath();
    p.roundRect(-w / 2 + b, -H / 2 + b, w - 2 * b, H - 2 * b, R - b);
    p.clip();
    p.fillStyle = grad(
      p,
      -w / 2,
      -H * 0.5,
      w * 0.53,
      H * 0.63,
      red
        ? [
            [0, '#ff7857'],
            [0.24, '#ed4e33'],
            [0.54, '#dd412a'],
            [0.78, '#cf3320'],
            [1, '#ae2418'],
          ]
        : [
            [0, '#ffffff'],
            [0.35, '#fdfcfa'],
            [0.74, '#f2efeb'],
            [1, '#e6e1d9'],
          ],
    );
    p.fillRect(-w / 2, -H / 2, w, H);
    // Reflections of the two soft boxes on the concave upper surface.
    let g = p.createRadialGradient(-w * 0.26, -H * 0.35, 0, -w * 0.22, -H * 0.36, w * 0.54);
    g.addColorStop(0, red ? '#ffab862d' : '#ffffff81');
    g.addColorStop(1, '#ffffff00');
    p.fillStyle = g;
    p.fillRect(-w / 2, -H / 2, w, H);
    g = grad(p, -w * 0.53, -H * 0.53, -w * 0.16, H * 0.01, [
      [0, '#ffffff3c'],
      [0.41, '#ffffff0d'],
      [0.56, '#ffffff13'],
      [0.68, '#ffffff00'],
      [1, '#fffffe00'],
    ]);
    p.fillStyle = g;
    p.fillRect(-w / 2, -H / 2, w, H);
    p.fillStyle = grad(
      p,
      0,
      H * 0.5,
      0,
      H * 0.1,
      red ? ['#ffae7250', '#ff6f3610', '#ff632700'] : ['#ffffff6a', '#ffffff16', '#ffffff00'],
    );
    p.fillRect(-w / 2, H * 0.1, w, H * 0.43);
    p.restore();
    for (let i = 0; i < 6; i++) {
      rect(
        p,
        -w / 2 + i * 0.77 + 1,
        -H / 2 + 1 + i * 0.77,
        w - 2 - 1.54 * i,
        H - 2 - 1.54 * i,
        R - 1 - i * 0.77,
        null,
        grad(p, 0, -H / 2, 0, H / 2, [i === 0 ? '#ffffff40' : '#ffffff0b', '#ffffff08', '#ffffff20']),
        1,
      );
    }
    noise(p, cn.width, cn.height, red ? 9 : 5);
  });
}
function skirtPaint(c, w, red, lower) {
  const d = 42 / w;
  const reds = lower
    ? ['#7c2419', '#9c291c', '#81291d', '#782012', '#551d17', '#5a1b11']
    : ['#bb2f1e', '#ed5436', '#c63722', '#b92d1d', '#91261b', '#781e12'];
  const whites = lower
    ? ['#a59b8c', '#bbb5ab', '#b0a799', '#948d83', '#807569', '#6d685f']
    : ['#d7cfc2', '#ece7dd', '#e5e0d7', '#d8d1c5', '#c1bbb2', '#ada69c'];
  const a = red ? reds : whites;
  return grad(c, -w / 2, 0, w / 2, 0, [
    [0, a[0]],
    [d * 0.36, a[1]],
    [d, a[2]],
    [1 - d * 0.84, a[3]],
    [1 - d * 0.22, a[4]],
    [1, a[5]],
  ]);
}
function cap(c, x, y, scale, angle, opts = {}) {
  const { w = W, red = false, press = 0, label = 'Jev', opacity = 1, legend, drop = 0, shadow = true } = opts;
  const k = clamp(press);
  layer(c, opacity, () =>
    at(c, x, y, scale, angle, () => {
      const base = DEPTH,
        start = k * 31 - drop,
        distance = base - start;
      if (shadow) shade(c, w, base + 1.5);
      const a = skirtPaint(c, w, red, true),
        b = skirtPaint(c, w, red, false);
      // Cross sections follow a rounded base, then the sloped wall, then the top lip.
      const fill = (y, dx, r, light) => {
        const lean = (y - base) * 0.07;
        rect(c, -w / 2 - dx + lean, y - H / 2 - dx, w + dx * 2, H + dx * 2, r, light);
      };
      fill(base + 3, 1, R, red ? '#602115' : '#8c867d');
      for (let i = 0; i <= 6; i++) fill(base + 1 - i, 4 * sin((PI * i) / 13), R + 2, a);
      for (let i = 0; i <= 18; i++) {
        const p = i / 18,
          u = Math.pow(p, 1.4);
        fill(mix(base - 6, start + 3, p), 4 - u * 6, R + 2 - 4 * p, b);
      }
      fill(
        base - 6,
        3.6,
        R + 2,
        grad(
          c,
          0,
          H / 2 + start,
          0,
          H / 2 + base,
          red ? ['#ff7b5c15', '#ff491305', '#6609004c'] : ['#ffffff62', '#ffffff0a', '#421c141b'],
        ),
      );
      fill(start + 4, -0.6, R, red ? '#b92e1d' : '#d7d1c8');
      fill(start + 2, 0.2, R, red ? '#de3a23' : '#ece7df');
      c.translate((start - base) * 0.07, start);
      c.drawImage(topImage(w, red), -(w + 30) / 2, -(H + 30) / 2, w + 30, H + 30);
      c.save();
      c.scale(1, 0.943);
      if (legend) legend(c, w, H);
      else if (label) {
        let size = red ? min(163, w * 0.422) : 128;
        let ink = red ? '#fffcf6' : '#393836';
        const opt = { weight: 800, space: -0.048, max: w * 0.797 };
        if (red) text(c, label, 0, 2, size, { ...opt, fill: '#aa2917' });
        if (label === '{' || label === '}') code(c, label, 0, -2, 144, { fill: ink });
        else text(c, label, 0, 0, size, { ...opt, fill: ink });
      }
      c.restore();
    }),
  );
}
function picture(c, phase = 0) {
  rect(c, -72, -58, 144, 116, 12, '#dcf5ff', col.ink, 8);
  circle(c, 31, -22, 13, col.yellow);
  circle(c, 31, -22, 13, col.ink, 4);
  path(
    c,
    [
      [-68, 30],
      [-27, -14],
      [14, 27],
      [36, 5],
      [68, 36],
      [68, 52],
      [-68, 52],
    ],
    null,
    0,
    col.blue,
    true,
  );
  path(
    c,
    [
      [-68, 30],
      [-27, -14],
      [14, 27],
      [36, 5],
      [68, 36],
    ],
    col.ink,
    7,
  );
  rect(c, -72, -58, 144, 116, 12, null, col.ink, 8);
  if (phase > 0 && phase < 1) {
    const y = mix(-64, 64, phase);
    seg(c, -81, y, 81, y, col.red, 5);
  }
}
function kind(c, kind, j = 0) {
  const a = col.red,
    b = col.ink,
    blue = '#188dc1';
  switch (kind) {
    case 'photo':
      picture(c, j);
      return;
    case 'text':
      text(c, 'Aa', 0, -2, 114, { weight: 779, space: -0.053 });
      return;
    case 'bar':
      [-1, 0, 1].forEach((q, i) => {
        const h = [71, 124, 94][i];
        rect(c, q * 46 - 16, 59 - h, 32, h, 4, [blue, a, b][i]);
      });
      return;
    case 'pie':
      circle(c, 0, 0, 63, blue);
      c.beginPath();
      c.moveTo(6, -6);
      c.arc(6, -6, 67, -PI * 0.5, 0);
      c.lineTo(6, -6);
      c.fillStyle = a;
      c.fill();
      circle(c, 0, 0, 25, '#faf9f7');
      return;
    case 'cards':
      for (let x of [-1, 1])
        for (let y of [-1, 1]) rect(c, x * 38 - 31, y * 35 - 28, 62, 56, 7, x * y === 1 ? b : a);
      return;
    case 'rows':
      for (let i = -1; i < 2; i++) {
        circle(c, -61, i * 43, 11, a);
        seg(c, -28, i * 43, 68 - i * i * 18, i * 43, b, 13);
      }
      return;
    case 'calendar':
      rect(c, -67, -52, 134, 115, 10, null, b, 9);
      rect(c, -67, -53, 134, 33, 5, a);
      for (let x of [-38, 38]) seg(c, x, -68, x, -46, b, 10);
      for (let i of [-32, 0, 32]) for (let j of [4, 35]) circle(c, i, j, 8, b);
      return;
    case 'clock':
      circle(c, 0, 0, 63, b, 9);
      path(
        c,
        [
          [0, -42],
          [0, 2],
          [32, 20],
        ],
        a,
        12,
      );
      return;
    case 'map':
      c.beginPath();
      c.moveTo(0, 71);
      c.bezierCurveTo(-132, -89, 132, -89, 0, 71);
      c.fillStyle = a;
      c.fill();
      circle(c, 0, -18, 19, '#fff');
      return;
    case 'report':
      rect(c, -69, -56, 138, 112, 4, null, b, 9);
      seg(c, -68, -18, 68, -18, a, 10);
      seg(c, -68, 22, 68, 22, b, 7);
      seg(c, -21, -55, -21, 56, b, 7);
      return;
    case 'curve': {
      let pts = [
        [-65, 42],
        [-24, -12],
        [10, 10],
        [58, -48],
      ];
      path(c, pts, b, 10);
      for (const p of pts) circle(c, ...p, 13, a);
      return;
    }
    case 'check':
      rect(c, -61, -58, 120, 120, 15, null, b, 10);
      path(
        c,
        [
          [-31, 0],
          [-8, 28],
          [71, -54],
        ],
        a,
        14,
      );
      return;
  }
}
module.exports = { cap, kind, W, H, DEPTH };
