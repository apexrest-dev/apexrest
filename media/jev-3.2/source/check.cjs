// Check the finished files, including a complete decode and comparison of selected frames.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createCanvas } = require('@napi-rs/canvas');
const { frame, init, duration, font } = require('./film.cjs');
const { language, english, stem, root } = require('./locale.cjs');
const source = path.resolve(root, language);
const proofs = path.resolve(__dirname, 'proof', language);
fs.mkdirSync(proofs, { recursive: true });
const probe = require.resolve('@ffprobe-installer/win32-x64/ffprobe.exe');
const ffmpeg = require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe');
function run(bin, params) {
  const r = spawnSync(bin, params, { windowsHide: true, maxBuffer: 64000000 });
  if (r.error) throw r.error;
  if (r.status !== 0) throw Error(r.stderr.toString() || String(r.status));
  return r.stdout;
}
async function check(wide) {
  const aspect = wide ? '16x9' : '4x5',
    name = stem + aspect + '.mp4';
  const file = path.join(source, name);
  const master = init(wide);
  const { w, h } = master;
  const data = JSON.parse(run(probe, ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file]));
  const { format, streams } = data;
  assert.equal(streams.length, english ? 2 : 1);
  if (english) {
    const sound = streams[1];
    assert.equal(sound.codec_name, 'aac');
    assert.equal(sound.channels, 2);
    assert.equal(sound.sample_rate, '48000');
    assert(Math.abs(+sound.duration - duration) < 0.035);
    const pcm = run(ffmpeg, [
      '-hide_banner',
      '-v',
      'error',
      '-xerror',
      '-i',
      file,
      '-map',
      '0:a:0',
      '-ac',
      '1',
      '-ar',
      '48000',
      '-f',
      's16le',
      '-',
    ]);
    assert(Math.abs(pcm.length / 96000 - duration) < 0.035);
    for (let i = 0; i < duration - 1; i += 2) {
      let peak = 0;
      for (let j = i * 96000; j < Math.min(pcm.length, (i + 2) * 96000); j += 2)
        peak = Math.max(peak, Math.abs(pcm.readInt16LE(j)));
      assert(peak > 50, 'Unexpectedly quiet at ' + i + ' seconds');
    }
  }
  const stream = streams[0];
  for (const [k, v] of Object.entries({
    codec_name: 'h264',
    codec_type: 'video',
    profile: 'High',
    pix_fmt: 'yuv420p',
    color_space: 'bt709',
    color_primaries: 'bt709',
    color_transfer: 'bt709',
    width: w,
    height: h,
    r_frame_rate: '30/1',
    nb_frames: String(duration * 30),
  }))
    assert.equal(stream[k], v, k);
  assert.equal(+stream.duration, duration);
  assert(Math.abs(+format.duration - duration) < 0.035);
  const buf = fs.readFileSync(file);
  assert(buf.indexOf('moov') > 0 && buf.indexOf('moov') < buf.indexOf('mdat'));
  const mw = wide ? 160 : 108,
    mh = wide ? 90 : 135;
  const tiny = run(ffmpeg, [
    '-hide_banner',
    '-v',
    'error',
    '-xerror',
    '-i',
    file,
    '-an',
    '-vf',
    'scale=' + mw + ':' + mh + ':flags=area,format=gray',
    '-vsync',
    '0',
    '-f',
    'rawvideo',
    '-',
  ]);
  const pixels = mw * mh,
    frames = tiny.length / pixels;
  assert.equal(frames, 30 * duration);
  const bright = [],
    ink = [],
    motion = [];
  for (let i = 0; i < frames; i++) {
    let active = 0,
      dark = 0,
      delta = 0;
    for (let j = 0; j < pixels; j++) {
      const k = i * pixels + j;
      if (tiny[k] > 192) active++;
      if (tiny[k] < 122) dark++;
      if (i > 0) delta += Math.abs(tiny[k] - tiny[k - pixels]);
    }
    if (i > 0) motion.push(delta / pixels);
    bright.push(active);
    ink.push(dark);
  }
  console.log(
    aspect,
    'low highlights at',
    bright
      .map((n, i) => (n < 35 ? [Number((i / 30).toFixed(2)), n] : null))
      .filter(Boolean)
      .slice(0, 20),
  );
  const dw = wide ? 480 : 288,
    dh = wide ? 270 : 360,
    cols = wide ? 2 : 4;
  const times = [0, 2.93, 7.19, 12.22, 15.57, 20.25, 24.55, 27.85];
  const sheet = createCanvas((dw + 8) * cols + 8, (dh + 8) * Math.ceil(times.length / cols) + 8);
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#484846';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const psnr = [];
  for (const [index, t] of times.entries()) {
    const time = Math.round(t * 30);
    const marker = (time / 30).toFixed(6);
    const rgb = run(ffmpeg, [
      '-hide_banner',
      '-v',
      'error',
      '-ss',
      marker,
      '-i',
      file,
      '-frames:v',
      '1',
      '-vf',
      'scale=in_color_matrix=bt709:in_range=tv:out_range=full:flags=accurate_rnd+full_chroma_int,format=rgba',
      '-f',
      'rawvideo',
      '-',
    ]);
    assert.equal(rgb.length, w * h * 4);
    const image = createCanvas(w, h),
      c = image.getContext('2d'),
      d = c.createImageData(w, h);
    d.data.set(rgb);
    c.putImageData(d, 0, 0);
    ctx.drawImage(image, 8 + (index % cols) * (dw + 8), 8 + Math.floor(index / cols) * (dh + 8), dw, dh);
    const expected = frame(master, time / 30).data();
    let total = 0;
    for (let n = 0; n < rgb.length; n += 4)
      for (let k = 0; k < 3; k++) total += (rgb[n + k] - expected[n + k]) ** 2;
    psnr.push(Number((10 * Math.log10((255 * 255 * w * h * 3) / total)).toFixed(1)));
  }
  fs.writeFileSync(path.join(proofs, 'decoded-' + aspect + '.png'), sheet.toBuffer('image/png'));
  const report = {
    name,
    bytes: buf.length,
    w,
    h,
    format: stream.codec_name,
    profile: stream.profile,
    color: stream.color_space,
    frames,
    duration,
    audioTracks: streams.length - 1,
    fastStart: true,
    minimumHighlightCount: Math.min(...bright),
    minimumInkCount: Math.min(...ink),
    duplicateFrames: motion.filter((x) => x === 0).length,
    highestAverageFrameChange: Math.max(...motion).toFixed(1),
    psnr,
  };
  console.log(report);
  assert(Math.min(...bright) > pixels * 0.4, 'Unexpected dark background.');
  assert(Math.min(...ink) > 0, 'Unexpected blank frame.');
  assert(Math.min(...psnr) > 29, 'An exported sample differs too much from its source.');
  return report;
}
(async () => {
  await font.init();
  for (const wide of [false, true]) await check(wide);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
