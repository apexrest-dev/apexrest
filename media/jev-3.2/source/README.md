# Rendering the APEXREST 3.2 animation

Use Node 24 on Windows x64. This is a standalone media project. Its lockfile pins Windows builds of FFmpeg and FFprobe, the canvas library and font tools. The plugin and its installers do not depend on these packages.

Run from this directory. The scripts use the bundled fonts and brand artwork. They require no TypeSafe key, Oracle connection or screen captures.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node preview.cjs
node preview.cjs wide
node --expose-gc render.cjs
node assets.cjs
node storyboard.cjs
node check.cjs
node ../benchmark/verify.mjs
```

English is the default. Append `--uk` to the animation commands for Ukrainian. For example, `node --expose-gc render.cjs --uk` renders the two silent Ukrainian videos. `node check.cjs --uk` checks them. Rendering replaces the chosen outputs in the sibling language directory. Run `node render.cjs --test` for a short silent sample under `proof/`. Use `feed` or `wide` to render just one composition.

- [en.json](en.json) and [uk.json](uk.json) contain the text, highlights, scene cuts in seconds and storyboard captions. The text renderer checks each emphasized phrase.
- [film.cjs](film.cjs) lays out independent feed and wide compositions on one animation clock. [keys.cjs](keys.cjs), [scenes.cjs](scenes.cjs) and [diagrams.cjs](diagrams.cjs) draw the moving keycaps, diagrams and comparison bars.
- [render.cjs](render.cjs) streams 855 RGBA frames per layout into H.264 High, BT.709, 30 fps. The English encode uses [the original stereo WAV](../audio/apexrest-jev.wav) at 48 kHz and encodes AAC at 224 kbit/s. The MP3 is a listening copy. The instrumental was generated for this animation with OpenAI Sound.
- [assets.cjs](assets.cjs) exports a cover, ribbon and transparent key. [storyboard.cjs](storyboard.cjs) reads eight frames from the encoded feed video. [check.cjs](check.cjs) decodes both files, checks stream metadata, timing and audio, scans for blank frames and compares eight frames per layout against freshly drawn artwork.
- Preview grids, decoded frames and test encodes stay under the ignored `proof/` folder. Pass timestamps such as `node preview.cjs wide 1.9 7.1 24.7` to inspect specific frames.

The APEXREST logo and symbol are under [assets/brand](assets/brand). The bundled typefaces include the SIL Open Font License for [Manrope](assets/fonts/OFL-Manrope.txt) and [IBM Plex Mono](assets/fonts/OFL-IBM-Plex-Mono.txt).
