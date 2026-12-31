import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
import {
  containedChild,
  hash
} from "./chunk-WNEH6APA.mjs";
import {
  Fault
} from "./chunk-RSHOSTPD.mjs";

// packages/core/src/jev/screenshot.ts
import path from "node:path";
import { constants, lstat, open, realpath } from "node:fs/promises";
import { crc32 } from "node:zlib";
var maxBytes = 4 * 1024 * 1024;
var invalid = () => {
  throw new Fault(
    "JEV_SCREENSHOT_INVALID",
    "Supply one reviewed, project-local PNG or JPEG screenshot up to 4 MiB with both dimensions between 280 and 1568 pixels. Do not send sensitive data.",
    2
  );
};
function dimensions(width, height) {
  if (width < 280 || height < 280 || width > 1568 || height > 1568) invalid();
  return { width, height };
}
function png(bytes) {
  if (bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") invalid();
  const parts = [bytes.subarray(0, 8)];
  let size, pixels = false;
  for (let at = 8; at + 12 <= bytes.length; ) {
    const length = bytes.readUInt32BE(at);
    const end = at + 12 + length;
    if (end > bytes.length || crc32(bytes.subarray(at + 4, end - 4)) !== bytes.readUInt32BE(end - 4))
      invalid();
    const type = bytes.toString("latin1", at + 4, at + 8);
    if (type === "IHDR") {
      if (at !== 8 || length !== 13) invalid();
      size = dimensions(bytes.readUInt32BE(at + 8), bytes.readUInt32BE(at + 12));
    } else if (!size) invalid();
    if (type === "IDAT" && length > 0) pixels = true;
    if (["IHDR", "PLTE", "tRNS", "IDAT", "IEND"].includes(type)) parts.push(bytes.subarray(at, end));
    if (type === "IEND") {
      if (!pixels || length !== 0 || !size || end !== bytes.length) return invalid();
      return { ...size, format: "png", data: Buffer.concat(parts) };
    }
    at = end;
  }
  return invalid();
}
function jpeg(bytes) {
  if (bytes.readUInt16BE(0) !== 65496) invalid();
  const parts = [bytes.subarray(0, 2)];
  let size, scanned = false;
  for (let at = 2; at + 2 <= bytes.length; ) {
    if (bytes[at] !== 255) invalid();
    const marker = bytes[at + 1];
    if (marker === 217) {
      if (!scanned || !size || at + 2 !== bytes.length) return invalid();
      parts.push(bytes.subarray(at));
      return { ...size, format: "jpg", data: Buffer.concat(parts) };
    }
    if (at + 4 > bytes.length) invalid();
    const length = bytes.readUInt16BE(at + 2);
    const end = at + 2 + length;
    if (length < 2 || end > bytes.length) invalid();
    if (marker === 192 || marker === 194) {
      if (size || length < 8) invalid();
      size = dimensions(bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5));
    }
    if (marker !== 254 && !(marker >= 224 && marker <= 239)) parts.push(bytes.subarray(at, end));
    at = end;
    if (marker === 218) {
      if (!size) invalid();
      const start = at;
      while (at + 1 < bytes.length) {
        if (bytes[at] !== 255) {
          at++;
          continue;
        }
        const next = bytes[at + 1];
        if (next !== 0 && (next < 208 || next > 215)) break;
        at += 2;
      }
      if (at === start) invalid();
      parts.push(bytes.subarray(start, at));
      scanned = true;
    }
  }
  return invalid();
}
function screenshotBytes(bytes, format) {
  if (bytes.length < 32 || bytes.length > maxBytes) return invalid();
  return format === "png" ? png(bytes) : jpeg(bytes);
}
async function reviewedScreenshot(root, name) {
  try {
    if (!/\.(?:png|jpe?g)$/iu.test(name) || /[:\x00-\x1f]/u.test(name) || path.isAbsolute(name) || name.split(/[\\/]/u).some((p) => !p || p === "." || p === ".."))
      return invalid();
    const target = await containedChild(root, name);
    const info = await lstat(target);
    if (!info.isFile() || info.nlink !== 1 || info.size < 32 || info.size > maxBytes || await realpath(target) !== target)
      return invalid();
    const file = await open(target, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const current = await file.stat();
      if (!current.isFile() || current.nlink !== 1 || current.ino !== info.ino || current.dev !== info.dev || current.size !== info.size || typeof process.getuid === "function" && current.uid !== process.getuid())
        return invalid();
      const data = Buffer.alloc(info.size + 1);
      let offset = 0;
      while (offset < data.length) {
        const { bytesRead } = await file.read(data, offset, data.length - offset, offset);
        if (!bytesRead) break;
        offset += bytesRead;
      }
      if (offset !== info.size) return invalid();
      const contents = data.subarray(0, offset);
      return { ...screenshotBytes(contents, /\.png$/iu.test(name) ? "png" : "jpg"), digest: hash(contents) };
    } finally {
      await file.close();
    }
  } catch {
    return invalid();
  }
}

export {
  screenshotBytes,
  reviewedScreenshot
};
