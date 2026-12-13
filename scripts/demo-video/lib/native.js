import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN_DIR = path.join(ROOT, 'out', '.bin');

// Compiles a Swift tool once (and again when its source changes). macOS only: MP4 encoding
// uses AVFoundation, so no ffmpeg install is needed.
function tool(name) {
  const source = path.join(ROOT, 'native', `${name}.swift`);
  const binary = path.join(BIN_DIR, name);
  if (fs.existsSync(binary) && fs.statSync(binary).mtimeMs >= fs.statSync(source).mtimeMs) {
    return binary;
  }
  fs.mkdirSync(BIN_DIR, { recursive: true });
  const result = spawnSync('swiftc', ['-O', source, '-o', binary], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(
      `Could not compile ${name}.swift (needs macOS with the Xcode command line tools).\n${result.stderr}`
    );
  }
  return binary;
}

export function encode(framesDir, mp4Path, fps) {
  execFileSync(tool('encode'), [framesDir, mp4Path, String(fps)], { stdio: 'inherit' });
}

// Prints the MP4's duration, size and codec, and saves frames decoded from it at the given times
export function probe(mp4Path, outDir, times) {
  fs.mkdirSync(outDir, { recursive: true });
  execFileSync(tool('probe'), [mp4Path, outDir, times.map(t => t.toFixed(2)).join(',')], {
    stdio: 'inherit',
  });
}
