// Render both layouts. The English version includes a 28.5-second instrumental.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { init, frame, font, duration } = require('./film.cjs');
const { words, english, language, stem, root } = require('./locale.cjs');
const args = process.argv.slice(2);
const short = args.includes('--test');
const opt = (name) =>
  args
    .find((a) => a.startsWith('--' + name + '='))
    ?.split('=')
    .slice(1)
    .join('=');
const folder = path.resolve(
  opt('out') || (short ? path.join(__dirname, 'proof') : path.join(root, language)),
);
const encoder = opt('ffmpeg') || require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe');
const fps = 30;
const filmFrames = Math.round(duration * fps);
const trialTimes = [
  0, 1.4, 1.91, 2.94, 4.45, 4.62, 5.9, 7.15, 8.86, 9.61, 10.1, 11.12, 12.31, 13.4, 14.1, 15.87, 16.93, 17.42,
  18.3, 19.65, 20.56, 21.32, 22.64, 23.7, 24.3, 25.58, 25.89, 26.36, 27.46, 28.46,
];
async function render(wide) {
  const comp = init(wide);
  const { w, h } = comp;
  const aspect = wide ? '16x9' : '4x5';
  const file = path.join(folder, (short ? 'test-' : '') + stem + aspect + '.mp4');
  const options = [
    '-hide_banner',
    '-loglevel',
    'warning',
    '-nostdin',
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s:v',
    w + 'x' + h,
    '-framerate',
    String(fps),
    '-i',
    'pipe:0',
    ...(english && !short
      ? [
          '-i',
          path.join(root, 'audio', 'apexrest-jev.wav'),
          '-map',
          '0:v:0',
          '-map',
          '1:a:0',
          '-c:a',
          'aac',
          '-b:a',
          '224k',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-metadata:s:a:0',
          'language=zxx',
          '-t',
          String(duration),
        ]
      : ['-an']),
    '-vf',
    'scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p,setsar=1',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '15',
    '-profile:v',
    'high',
    '-level:v',
    '4.1',
    '-pix_fmt',
    'yuv420p',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-g',
    '60',
    '-threads',
    '5',
    '-movflags',
    '+faststart',
    '-metadata',
    'title=' + words.name,
    '-metadata',
    'artist=APEXREST',
    '-metadata:s:v:0',
    english ? 'language=eng' : 'language=ukr',
    file,
  ];
  const start = performance.now();
  const enc = spawn(encoder, options, { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
  let failed = null;
  const finished = new Promise((resolve) => {
    enc.on('error', (e) => {
      failed = e;
      resolve(-1);
    });
    enc.on('close', (code) => resolve(code));
  });
  enc.stderr.pipe(process.stderr, { end: false });
  enc.stdin.on('error', (e) => {
    failed = e;
  });
  const count = short ? trialTimes.length : filmFrames;
  try {
    for (let i = 0; i < count; i++) {
      const t = short ? trialTimes[i] : i / fps;
      const canvas = frame(comp, t);
      const buf = canvas.data();
      if (buf.length !== 4 * w * h) throw Error('Incorrect canvas size');
      if (failed) throw failed;
      // The pixel memory belongs to the canvas. Let FFmpeg read before the next draw.
      await new Promise((resolve, reject) => enc.stdin.write(buf, (err) => (err ? reject(err) : resolve())));
      if (i === 0 || (i + 1) % 120 === 0 || i === count - 1) {
        const dt = (performance.now() - start) / 1000;
        console.log(
          aspect +
            ' ' +
            (i + 1) +
            '/' +
            count +
            ' frames, ' +
            dt.toFixed(1) +
            's, ' +
            Math.round(process.memoryUsage().rss / 1048576) +
            ' MiB',
        );
      }
      if (i % 100 === 99 && typeof global.gc === 'function') global.gc();
    }
    enc.stdin.end();
    const code = await finished;
    if (code !== 0 || failed) throw failed || Error('FFmpeg exited with ' + code);
    if (font.missing.size) throw Error('Missing glyphs');
    console.log(path.basename(file) + '  ' + fs.statSync(file).size + ' bytes');
  } catch (err) {
    enc.stdin.destroy();
    enc.kill();
    throw err;
  }
}
async function main() {
  fs.mkdirSync(folder, { recursive: true });
  await font.init();
  if (!args.includes('wide')) await render(false);
  if (!args.includes('feed')) await render(true);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
