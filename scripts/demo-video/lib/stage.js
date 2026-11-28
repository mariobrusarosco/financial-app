import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchBrowser } from './browser.js';

const STAGE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'stage', 'stage.html');

// Opens the animation stage with a storyboard and its capture; returns the page and its timeline
export async function openStage(storyboard, outDir) {
  const capturePath = path.join(outDir, 'capture.json');
  if (!fs.existsSync(capturePath)) {
    throw new Error(`No capture yet for "${storyboard.id}". Run the capture command first.`);
  }
  const data = {
    storyboard,
    capture: JSON.parse(fs.readFileSync(capturePath, 'utf8')),
    base: `${pathToFileURL(outDir).href}/`,
  };

  const browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', error => console.error(`stage error: ${error.message}`));
  await page.addInitScript(`window.__DEMO__ = ${JSON.stringify(data)};`);
  await page.goto(pathToFileURL(STAGE).href);
  try {
    const timeline = await page.evaluate(() => window.demoReady);
    return { browser, page, timeline };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

export async function renderFrames(page, times, dir, nameOf) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [index, time] of times.entries()) {
    await page.evaluate(t => window.render(t), time);
    await page.screenshot({ path: path.join(dir, nameOf(time, index)) });
    if (times.length > 20 && index % 150 === 0) console.log(`frame ${index} / ${times.length}`);
  }
}
