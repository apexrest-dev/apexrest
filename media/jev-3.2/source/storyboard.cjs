// Produce an eight-shot review board from the actual encoded file for copy approval.
const { createCanvas } = require('@napi-rs/canvas');
const fs = require('node:fs'),
  path = require('node:path');
const { spawnSync } = require('node:child_process');
const { col, code, font, text, rect, seg } = require('./drawing.cjs');
const { words, language, stem, root } = require('./locale.cjs');
const dir = path.join(root, language);
const proofs = path.resolve(__dirname, 'proof', language);
const source = path.join(dir, stem + '4x5.mp4');
fs.mkdirSync(proofs, { recursive: true });
const ffmpeg = require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe');
const boards = [1.9, 7.1, 10.48, 12.22, 15.07, 20.28, 24.68, 27.78].map((t, index) => [
  words.shots[index],
  t,
]);
const w = 648,
  h = 810,
  m = 60,
  g = 26,
  b = 112;
const width = 2 * m + 4 * w + 3 * g,
  height = 152 + 2 * (h + b) + m;
const main = createCanvas(width, height),
  c = main.getContext('2d');
const small = createCanvas(width / 2, height / 2),
  p = small.getContext('2d');
async function run() {
  await font.init();
  c.fillStyle = '#efece6';
  c.fillRect(0, 0, width, height);
  font.wordmark(c, m + 188, 79, 376);
  text(c, '3.2', m + 419, 78, 56, { fill: col.red, align: 'left' });
  code(c, words.slate, width - m, 74, 34, { align: 'right', fill: col.soft });
  seg(c, m, 151, width - m, 151, '#b4b1a9', 2);
  for (const [i, [name, t]] of boards.entries()) {
    const x = m + (i % 4) * (w + g),
      y = 152 + Math.floor(i / 4) * (h + b);
    const marker = (Math.round(t * 30) / 30).toFixed(6);
    const r = spawnSync(
      ffmpeg,
      [
        '-hide_banner',
        '-v',
        'error',
        '-ss',
        marker,
        '-i',
        source,
        '-frames:v',
        '1',
        '-vf',
        'scale=648:810:in_color_matrix=bt709:in_range=tv:out_range=full:flags=lanczos+accurate_rnd+full_chroma_int,format=rgba',
        '-f',
        'rawvideo',
        '-',
      ],
      { windowsHide: true, maxBuffer: 6400000 },
    );
    if (r.status !== 0 || r.stdout.length !== w * h * 4) throw Error('Decoder error ' + r.stderr.toString());
    const img = c.createImageData(w, h);
    img.data.set(r.stdout);
    c.putImageData(img, x, y + b);
    rect(c, x - 1, y + b - 1, w + 2, h + 2, 0, null, '#d7d4cb', 2);
    const seconds = Math.floor(t);
    code(c, '0:' + String(seconds).padStart(2, '0'), x, y + 62, 33, { align: 'left', fill: col.red });
    text(c, name, x + 126, y + 62, 38, { max: w - 127, align: 'left', weight: 719, space: -0.028 });
  }
  fs.writeFileSync(path.join(dir, stem + 'storyboard.jpg'), main.toBuffer('image/jpeg', 96));
  p.imageSmoothingEnabled = true;
  p.imageSmoothingQuality = 'high';
  p.drawImage(main, 0, 0, width / 2, height / 2);
  fs.writeFileSync(path.join(proofs, 'overview.png'), small.toBuffer('image/png'));
  console.log('Checked', boards.length, 'shots', width, height);
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
