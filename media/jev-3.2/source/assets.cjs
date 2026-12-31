// Standalone promotional stills using the exact same artwork as the film.
const fs = require('node:fs'),
  path = require('node:path');
const { createCanvas } = require('@napi-rs/canvas');
const { init, frame, font } = require('./film.cjs');
const { col, seg, text, code, rect, underline } = require('./drawing.cjs');
const { cap } = require('./keys.cjs');
const { words, language, stem, root } = require('./locale.cjs');
const dest = path.resolve(root, language);
const save = (name, canvas, format = 'png') => {
  const file = name === 'key' ? '../jev-key.png' : stem + name + '.' + format;
  fs.writeFileSync(
    path.join(dest, file),
    format === 'jpg' ? canvas.toBuffer('image/jpeg', 96) : canvas.toBuffer('image/png'),
  );
  console.log(file, canvas.width, canvas.height);
};
function surface(w, h, draw) {
  const cn = createCanvas(w, h),
    c = cn.getContext('2d');
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.lineCap = c.lineJoin = 'round';
  draw(c);
  return cn;
}
async function exportAssets() {
  fs.mkdirSync(dest, { recursive: true });
  await font.init();
  const v = init(false);
  frame(v, 1.91);
  const width = (s) => font.run(s, 779, 'm', -0.055).w * 108;
  const first = width(words.test[6]),
    second = width(words.test[7]);
  underline(v.c, 540 + first / 2 + 82.5, 1182 + 108 * 0.52, second * 1.03, 1, col.red, 6.6);
  save('cover', v.canvas, 'jpg');
  const icon = surface(1280, 960, (c) => {
    cap(c, 584, 367, 2.03, -0.147, { red: true, label: words.marks.model });
  });
  save('key', icon);
  const strip = surface(2880, 360, (c) => {
    c.scale(2, 2);
    c.fillStyle = '#fff5cd';
    c.fillRect(0, 0, 1440, 180);
    seg(c, 0, 179.5, 1440, 179.5, '#e6d9a8', 1);
    c.drawImage(icon, 21, 14, 224, 168);
    rect(c, 250, 42, 144, 36, 0, col.yellow);
    code(c, words.banner[0], 322, 60, 21, { space: 0.046 });
    text(c, words.banner[1], 415, 60, 37, { weight: 776, space: -0.032, align: 'left' });
    text(c, words.banner[2], 250, 119, 30, { weight: 556, space: -0.022, fill: col.soft, align: 'left' });
    seg(c, 1051, 36, 1051, 145, '#d7c88f', 1.8);
    code(c, words.test[6], 1093, 60, 33, { space: -0.02, align: 'left', fill: col.soft });
    text(c, words.test[7], 1093, 119, 55, { space: -0.035, align: 'left', weight: 797, fill: col.red });
    font.symbol(c, 1340, 90, 103);
  });
  save('ribbon', strip);
}
exportAssets().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
