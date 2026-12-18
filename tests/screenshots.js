// Takes the README screenshots from the built demo guide.
// usage: node tests/screenshots.js dist/guide.html docs/img
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const file = path.resolve(process.argv[2] || 'dist/guide.html');
  const out = process.argv[3] || 'docs/img';
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 420, height: 760 }, deviceScaleFactor: 2 });
  await page.goto('file://' + file + '?skip');
  await page.locator('.opt').first().click();            // pick the group
  await page.locator('.opt').first().click();            // pick the theme
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, 'demo-question.png') });
  await page.locator('.opt').first().click();            // first answer
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, 'demo-answer.png') });
  await browser.close();
})();
