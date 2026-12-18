// Random walks through a built guide in a real browser (Playwright).
// usage: node tests/walk_all_paths.js dist/guide.html [walks]
// Fails if a screen has no title, the page throws, or the console shows an error.
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const file = path.resolve(process.argv[2] || 'dist/guide.html');
  const walks = parseInt(process.argv[3] || '30', 10);
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
  const errors = [], broken = [];
  let screens = 0;
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  for (let w = 0; w < walks; w++) {
    await page.goto('file://' + file + '?skip');
    await page.locator('.opt').first().click(); // pick the theme
    for (let step = 0; step < 30; step++) {
      screens++;
      const title = await page.locator('h2').count() ? await page.locator('h2').first().innerText() : '';
      if (!title.trim()) { broken.push(`walk ${w}, step ${step}: no title`); break; }
      const opts = page.locator('.opt'), n = await opts.count();
      if (n > 0) { await opts.nth(Math.floor(Math.random() * n)).click(); continue; }
      const next = page.locator('.next');
      if (await next.count()) { await next.first().click(); continue; }
      break; // an answer card: end of the walk
    }
  }
  console.log(`walks ${walks}, screens ${screens}, broken ${broken.length ? broken.slice(0, 5) : 'none'}, errors ${errors.length ? errors.slice(0, 5) : 'none'}`);
  await browser.close();
  process.exit(broken.length || errors.length ? 1 : 0);
})();
