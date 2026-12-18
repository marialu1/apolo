// Search quality: a list of phrases (as an agent would say them) with the cards that are a right answer.
// usage: node tests/search_eval.js <guide.html> <eval.json> [--min 0.8] [--show]
// eval.json: [{"q": "customer very angry, 20 days in customs", "expect": [165, 159]}, ...]   a hit = any expected card in the top results
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const [html, evalFile] = process.argv.slice(2, 4);
  if (!html || !evalFile) { console.log('usage: node tests/search_eval.js <guide.html> <eval.json> [--min 0.8] [--show]'); process.exit(2); }
  const min = process.argv.includes('--min') ? parseFloat(process.argv[process.argv.indexOf('--min') + 1]) : 0;
  const show = process.argv.includes('--show');
  const cases = JSON.parse(fs.readFileSync(evalFile, 'utf8'));
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}); const p = await b.newPage();
  await p.goto('file://' + path.resolve(html) + '?skip');
  const res = await p.evaluate(cases => cases.map(c => {
    const r = SEARCH.query(c.q, { limit: 10 });
    const ids = []; for (const x of r) if (x.cardId != null && !ids.includes(x.cardId)) ids.push(x.cardId);
    const titles = ids.slice(0, 3).map(i => i + ' ' + (cardById[i] ? cardById[i].title.slice(0, 40) : ''));
    return { q: c.q, expect: c.expect, ids, titles };
  }), cases);
  let t1 = 0, t3 = 0, t5 = 0; const misses = [];
  for (const r of res) {
    const at = k => r.ids.slice(0, k).some(i => r.expect.includes(i));
    if (at(1)) t1++; if (at(3)) t3++; else misses.push(r); if (at(5)) t5++;
  }
  const n = res.length, f = x => (100 * x / n).toFixed(0) + '%';
  console.log(`phrases ${n} | first result ${f(t1)} | in the top 3 ${f(t3)} | in the top 5 ${f(t5)}`);
  if (show || misses.length) for (const m of misses) console.log('  MISS', JSON.stringify(m.q), 'expected', m.expect, 'got', m.titles.length ? m.titles : 'nothing');
  await b.close(); process.exit(t3 / n < min ? 1 : 0);
})();
