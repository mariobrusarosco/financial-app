import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser } from './browser.js';

// Every storyboard is captured at this size; the stage scales it into the video frame
export const VIEWPORT = { width: 1440, height: 900 };

// Logs in as the demo user, then for each storyboard step: takes a screenshot and records the
// box of every element the animation will point at, then performs the step's click.
export async function capture(storyboard, outDir) {
  const email = process.env.DEMO_USER_EMAIL || 'demo@example.com';
  const password = process.env.DEMO_USER_PASSWORD;
  if (!password) {
    throw new Error('Set DEMO_USER_PASSWORD (the demo account password) for this command.');
  }
  const baseUrl = process.env.DEMO_BASE_URL || 'http://localhost:2000';

  const shotsDir = path.join(outDir, 'shots');
  fs.rmSync(shotsDir, { recursive: true, force: true });
  fs.mkdirSync(shotsDir, { recursive: true });

  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 2 });
    await login(page, baseUrl, email, password);
    await page.goto(new URL(storyboard.start, baseUrl).href);
    await settle(page, storyboard);

    const steps = [];
    for (const [index, step] of storyboard.steps.entries()) {
      await runActions(page, step.before, baseUrl, storyboard);
      await hideFloating(page, storyboard.hide);
      await page.mouse.move(0, 0);
      await page.waitForTimeout(400);

      const shot = `shots/${String(index + 1).padStart(2, '0')}-${step.id}.png`;
      await page.screenshot({ path: path.join(outDir, shot) });

      const find = (selector, role) => boxOf(page, selector, `${step.id} ${role}`);
      const spotlight = [];
      for (const selector of step.spotlight ?? [])
        spotlight.push(await find(selector, 'spotlight'));
      const boxes = {
        focus: step.focus ? await find(step.focus, 'focus') : null,
        spotlight,
        click: step.click ? await find(step.click, 'click') : null,
        reveal: step.reveal ? await find(step.reveal, 'reveal') : null,
        callout: step.callout
          ? await textBoxOf(page, step.callout.target, `${step.id} callout`)
          : null,
      };
      const revealBg = step.reveal ? await backgroundOf(page, step.reveal) : null;
      steps.push({ id: step.id, shot, boxes, revealBg });
      console.log(`captured ${shot}`);

      if (step.click) {
        await page.locator(step.click).first().click();
        await settle(page, storyboard);
      }
      await runActions(page, step.after, baseUrl, storyboard);
    }

    fs.writeFileSync(
      path.join(outDir, 'capture.json'),
      JSON.stringify({ viewport: VIEWPORT, steps }, null, 2)
    );
  } finally {
    await browser.close();
  }
}

async function login(page, baseUrl, email, password) {
  await page.goto(new URL('/login', baseUrl).href);
  await page.getByTestId('login-email-input').fill(email);
  await page.getByTestId('login-password-input').fill(password);
  await page.getByTestId('login-submit-button').click();
  try {
    await page.waitForURL(url => !url.pathname.startsWith('/login'), { timeout: 15000 });
  } catch {
    throw new Error(
      `Login as ${email} failed. Check DEMO_USER_PASSWORD and that the demo user is seeded.`
    );
  }
}

async function settle(page, storyboard) {
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(storyboard.settleMs ?? 900);
}

// Setup steps that are not shown in the video: [{ goto }, { click }, { press }, { hover }, { wait }]
async function runActions(page, actions = [], baseUrl, storyboard) {
  for (const action of actions) {
    if (action.goto) await page.goto(new URL(action.goto, baseUrl).href);
    if (action.click) await page.locator(action.click).first().click();
    if (action.hover) await page.locator(action.hover).first().hover();
    if (action.press) await page.keyboard.press(action.press);
    if (action.wait) await page.waitForTimeout(action.wait);
    await settle(page, storyboard);
  }
}

// Small fixed widgets (dev avatars, floating buttons, toasts) only add noise to a demo
async function hideFloating(page, extraSelectors = []) {
  await page.evaluate(selectors => {
    for (const element of document.querySelectorAll('body *')) {
      const rect = element.getBoundingClientRect();
      if (getComputedStyle(element).position === 'fixed' && rect.width < 200 && rect.height < 200) {
        element.style.visibility = 'hidden';
      }
    }
    for (const selector of selectors) {
      for (const element of document.querySelectorAll(selector))
        element.style.visibility = 'hidden';
    }
  }, extraSelectors);
}

async function boxOf(page, selector, label) {
  const locator = page.locator(selector).first();
  try {
    await locator.waitFor({ state: 'visible', timeout: 8000 });
  } catch {
    throw new Error(`Step "${label}": nothing visible matches ${selector}`);
  }
  const box = await locator.boundingBox();
  const rounded = {
    x: Math.round(box.x),
    y: Math.round(box.y),
    w: Math.round(box.width),
    h: Math.round(box.height),
  };
  if (rounded.y + rounded.h / 2 > VIEWPORT.height || rounded.x + rounded.w / 2 > VIEWPORT.width) {
    console.warn(`warning: "${label}" (${selector}) is mostly below or beside the screen`);
  }
  return rounded;
}

// The box of an element's text rather than the element, so a callout points right at the words
// (a group name input can span the whole row while its text is one short word)
async function textBoxOf(page, selector, label) {
  const box = await boxOf(page, selector, label);
  const textWidth = await page
    .locator(selector)
    .first()
    .evaluate(element => {
      const style = getComputedStyle(element);
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        const context = document.createElement('canvas').getContext('2d');
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        return parseFloat(style.paddingLeft) + context.measureText(element.value).width;
      }
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect().right - element.getBoundingClientRect().left;
    });
  return { ...box, w: Math.min(box.w, Math.round(textWidth)) };
}

// The colour behind an element, used to paint the reveal wipe in the same colour
async function backgroundOf(page, selector) {
  return page
    .locator(selector)
    .first()
    .evaluate(element => {
      for (let node = element; node; node = node.parentElement) {
        const color = getComputedStyle(node).backgroundColor;
        if (color && color !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(color)) return color;
      }
      return '#ffffff';
    });
}
