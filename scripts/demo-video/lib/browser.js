import { chromium } from '@playwright/test';

// Prefers the installed Google Chrome: the Playwright-bundled browser often lags behind the
// installed @playwright/test version on this machine.
export async function launchBrowser() {
  try {
    return await chromium.launch({ channel: 'chrome' });
  } catch {
    return chromium.launch();
  }
}
