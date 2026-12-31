const { init, frame, font } = require('./film.cjs'),
  { createCanvas } = require('@napi-rs/canvas');
const fs = require('node:fs');
const path = require('node:path');
const { language } = require('./locale.cjs');
const dest = path.resolve(__dirname, 'proof', language);
fs.mkdirSync(dest, { recursive: true });
async function render() {
  await font.init();
  const wide = process.argv.includes('wide'),
    view = init(wide);
  const samples = process.argv.filter((v) => Number.isFinite(+v)).map(Number);
  const list = samples.length ? samples : [1.91, 6.32, 10.42, 12.33, 15.8, 20.13, 24.54, 27.7];
  const cols = wide ? 2 : 3;
  const W = wide ? 674 : 396,
    H = wide ? 380 : 495;
  const file = wide ? 'h' : 'v';
  const out = createCanvas(cols * (W + 8) + 8, Math.ceil(list.length / cols) * (H + 8) + 8),
    c = out.getContext('2d');
  c.fillStyle = '#77736b';
  c.fillRect(0, 0, out.width, out.height);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  for (let i = 0; i < list.length; i++) {
    let canvas = frame(view, list[i]);
    c.drawImage(canvas, 8 + (i % cols) * (W + 8), 8 + Math.floor(i / cols) * (H + 8), W, H);
    fs.writeFileSync(path.join(dest, file + '-' + list[i] + '.png'), canvas.toBuffer('image/png'));
  }
  fs.writeFileSync(path.join(dest, 'grid-' + file + '.png'), out.toBuffer('image/png'));
  console.log(file, list, font.missing);
}
render().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
