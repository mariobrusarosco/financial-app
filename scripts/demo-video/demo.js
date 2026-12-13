#!/usr/bin/env node
// Builds animated demo videos from a storyboard. See scripts/demo-video/README.md.
//
//   node scripts/demo-video/demo.js capture <storyboard.json>          screenshots + element boxes
//   node scripts/demo-video/demo.js plan    <storyboard.json>          prints the timeline
//   node scripts/demo-video/demo.js stills  <storyboard.json> [t,...]  key frames as PNGs
//   node scripts/demo-video/demo.js render  <storyboard.json>          MP4 + frames checked from it
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { capture } from './lib/capture.js';
import { encode, probe } from './lib/native.js';
import { openStage, renderFrames } from './lib/stage.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30;
const [command, storyboardPath, timesArg] = process.argv.slice(2);

if (!['capture', 'plan', 'stills', 'render'].includes(command) || !storyboardPath) {
  console.error(
    'usage: node scripts/demo-video/demo.js <capture|plan|stills|render> <storyboard.json> [t1,t2,...]'
  );
  process.exit(1);
}

const storyboard = JSON.parse(fs.readFileSync(storyboardPath, 'utf8'));
const outDir = path.join(ROOT, 'out', storyboard.id);
fs.mkdirSync(outDir, { recursive: true });

const fmt = seconds => seconds.toFixed(2).padStart(6);

function printPlan(timeline) {
  console.log(`\n${storyboard.title} — ${timeline.pace} pace, ${timeline.duration.toFixed(1)}s\n`);
  console.log('  start   click     end  step');
  for (const step of timeline.steps) {
    const click = step.click === null ? '     -' : fmt(step.click);
    console.log(
      `${fmt(step.start)}  ${click}  ${fmt(step.end)}  ${step.id}${step.hero ? '  (hero)' : ''}`
    );
  }
  console.log(`${fmt(timeline.endCard)}                  end card\n`);
}

// A moment from the middle of each step, each click, the title and the end card
function keyMoments(timeline) {
  const times = [1.6];
  for (const step of timeline.steps) {
    times.push(step.start + (step.end - step.start) * 0.45);
    if (step.click !== null) times.push(step.click - 0.05);
  }
  times.push(timeline.endCard + 1.5);
  return times.filter(t => t < timeline.duration);
}

async function main() {
  if (command === 'capture') {
    await capture(storyboard, outDir);
    console.log(`\nshots in ${path.join(outDir, 'shots')}`);
    return;
  }

  const { browser, page, timeline } = await openStage(storyboard, outDir);
  try {
    printPlan(timeline);
    if (command === 'plan') return;

    if (command === 'stills') {
      const times = timesArg ? timesArg.split(',').map(Number) : keyMoments(timeline);
      const dir = path.join(outDir, 'stills');
      fs.rmSync(dir, { recursive: true, force: true });
      await renderFrames(page, times, dir, t => `t${t.toFixed(2).padStart(6, '0')}.png`);
      console.log(`stills in ${dir}`);
      return;
    }

    // render: every frame, then the MP4, then frames decoded back out of the MP4
    const framesDir = path.join(outDir, 'frames');
    fs.rmSync(framesDir, { recursive: true, force: true });
    const count = Math.round(timeline.duration * FPS);
    const times = Array.from({ length: count }, (_, i) => i / FPS);
    await renderFrames(page, times, framesDir, (_, i) => `${String(i).padStart(5, '0')}.png`);
    await browser.close();

    const mp4 = path.join(outDir, `${storyboard.id}.mp4`);
    encode(framesDir, mp4, FPS);
    const checkDir = path.join(outDir, 'check');
    fs.rmSync(checkDir, { recursive: true, force: true });
    probe(mp4, checkDir, keyMoments(timeline));
    fs.rmSync(framesDir, { recursive: true, force: true });
    console.log(`\nvideo: ${mp4}`);
  } finally {
    await browser.close().catch(() => {});
  }
}

main().catch(error => {
  console.error(error.message ?? error);
  process.exit(1);
});
