const { chromium } = require('playwright'); const fs = require('fs'); let fails = 0; const T = (n, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (d !== undefined && d !== '' ? ' — ' + String(d).slice(0, 220) : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1300, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto('file://' + process.cwd() + '/index.html'); await p.waitForTimeout(400); await p.evaluate(() => APP.acts.loadSamples()); await p.waitForTimeout(300);
  const views = ['bank', 'gst', 'sanctions', 'portfolio', 'group', 'project'];
  T('New screens in menu', await p.evaluate(v => v.every(x => APP.NAV.some(n => n[0] === x) && !!APP.views[x]), views));
  for (const id of ['smp_mfg', 'smp_weak', 'smp_lev']) for (const v of views) { const r = await p.evaluate(([id, v]) => { APP.cid = id; APP.year = null; APP.sub = {}; APP.go(v); const t = document.querySelector('#view').innerText; return { len: t.length, bad: /Something went wrong|NaN|Infinity|undefined/.test(t), acts: Array.from(document.querySelectorAll('[data-act]')).map(e => e.dataset.act).filter(a => !APP.acts[a]) }; }, [id, v]); if (r.len < 40 || r.bad || r.acts.length) T(id + ' ' + v, false, JSON.stringify(r)); }
  T('Screens render cleanly for 3 companies', errs.length === 0, errs.join('|'));
  // Projected balance sheet card
  await p.evaluate(() => { APP.cid = 'smp_mfg'; APP.sub = {}; APP.go('project'); });
  const pj = await p.evaluate(() => { const t = document.querySelector('#view').innerText; return { has: /Projected balance sheet and cash/.test(t), check: Array.from(document.querySelectorAll('#view tr')).filter(r => /Check: assets/.test(r.innerText)).map(r => r.innerText) }; });
  T('Projected balance sheet shown with check row', pj.has && pj.check.length === 1, pj.check.join());
  await p.fill('input[data-pj="recDays"]', '120'); await p.dispatchEvent('input[data-pj="recDays"]', 'change'); await p.waitForTimeout(300);
  T('Receivable-days change recalculates', await p.evaluate(() => APP.co().proj.recDays === 120));
  // Bank statement
  let csv = 'Account statement\nTxn Date,Narration,Withdrawal Amt.,Deposit Amt.,Closing Balance\n'; const rows = [['01/04/2024', 'NEFT from customer', '', '900000', '-100000'], ['03/04/2024', 'CHQ RETURN INSUFFICIENT FUNDS', '5000', '', '-105000'], ['10/05/2024', 'Cash deposit', '', '300000', '-50000'], ['20/05/2024', 'RTGS supplier', '1200000', '', '-1250000'], ['05/06/2024', 'NEFT customer', '', '800000', '-450000']]; rows.forEach(r => csv += r.join(',') + '\n'); fs.writeFileSync('/tmp/bank.csv', csv);
  await p.evaluate(() => { APP.sub = {}; APP.go('bank'); }); await p.fill('#bkLimit', '1000000'); await p.dispatchEvent('#bkLimit', 'change'); await p.waitForTimeout(200); await p.setInputFiles('#bkFile', '/tmp/bank.csv'); await p.waitForTimeout(500);
  const bk = await p.evaluate(() => document.querySelector('#view').innerText); T('Bank: summary, months and observations shown', /Month-wise/.test(bk) && /Observations/.test(bk) && /return/i.test(bk) && /2024-04/.test(bk), bk.slice(0, 200));
  T('Bank: balance beyond limit detected (1,250,000 vs limit 1,000,000)', /beyond the limit/.test(bk));
  T('Bank: transactions not stored in company', await p.evaluate(() => !JSON.stringify(APP.co()).includes('NEFT customer')));
  await p.click('[data-act="bkSave"]'); await p.waitForTimeout(300); T('Bank summary saved (no transactions)', await p.evaluate(() => APP.co().bankSummary && APP.co().bankSummary.credits === 2000000 && !APP.co().bankSummary.tx));
  const [dl1] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="bkXlsx"]')]); T('Bank month-wise Excel downloads', /\.xlsx$/.test(dl1.suggestedFilename()));
  fs.writeFileSync('/tmp/nobank.csv', 'a,b\n1,2\n'); await p.setInputFiles('#bkFile', '/tmp/nobank.csv'); await p.waitForTimeout(300); T('Bank: unreadable file gives clear message', await p.evaluate(() => /Could not find a heading row/.test(document.querySelector('#view').innerText)));
  // GST
  await p.evaluate(() => { APP.sub = {}; APP.go('gst'); }); await p.fill('input[data-gst="turnover"]', '99999'); await p.dispatchEvent('input[data-gst="turnover"]', 'change'); await p.waitForTimeout(300);
  T('GST: variance flagged', await p.evaluate(() => /examine/.test(document.querySelector('#view').innerText) && /GST outward turnover vs sales/.test(document.querySelector('#view').innerText)));
  // Sanctions
  await p.evaluate(() => { APP.sub = {}; APP.go('sanctions'); }); await p.fill('#snF', 'Cash credit'); await p.fill('#snL', '500'); await p.fill('#snR', '2020-01-01'); await p.click('[data-act="snAdd"]'); await p.waitForTimeout(300);
  T('Sanction added; past renewal date shown overdue', await p.evaluate(() => /overdue/i.test(document.querySelector('#view').innerText) && APP.co().sanctions.length === 1));
  await p.evaluate(() => { APP.sub.snTab = 'sec'; APP.render(); }); await p.fill('#seD', 'Stock and book debts'); await p.fill('#seV', '800'); await p.fill('#seM', '25'); await p.click('[data-act="seAdd"]'); await p.waitForTimeout(300);
  T('Security cover: eligible 600 / exposure 500 = 1.20 times', await p.evaluate(() => /Primary security cover\s*1\.20 times/.test(document.querySelector('#view').innerText.replace(/\n/g, ' ').replace(/\s+/g, ' ')) || /1\.20 times/.test(document.querySelector('#view').innerText)));
  // Portfolio
  await p.evaluate(() => { APP.sub = {}; APP.go('portfolio'); }); T('Portfolio lists all companies, flags overdue first', await p.evaluate(() => { const rows = document.querySelectorAll('#view tbody tr'); return rows.length >= 8 && /Sunrise|sample/i.test(rows[0].innerText); }));
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="pfXlsx"]')]); T('Portfolio Excel downloads', /\.xlsx$/.test(dl2.suggestedFilename()));
  // Group
  await p.evaluate(() => { APP.sub = {}; APP.go('group'); }); await p.check('input[data-grp="smp_mfg"]'); await p.check('input[data-grp="smp_trd"]'); await p.waitForTimeout(300);
  T('Group aggregate shown with no-elimination caveat', await p.evaluate(() => /Aggregate position/.test(document.querySelector('#view').innerText) && /not eliminated/.test(document.querySelector('#view').innerText)));
  const gtot = await p.evaluate(() => { const a = FI.analyse(APP.cos.find(c => c.id === 'smp_mfg'), '2025', APP.S).D['2025'].sales * FI.UNIT_MULT[APP.cos.find(c => c.id === 'smp_mfg').unit], b = FI.analyse(APP.cos.find(c => c.id === 'smp_trd'), '2025', APP.S).D['2025'].sales * FI.UNIT_MULT[APP.cos.find(c => c.id === 'smp_trd').unit]; const g = FI.consolidate([APP.cos.find(c => c.id === 'smp_mfg'), APP.cos.find(c => c.id === 'smp_trd')]); const A = FI.analyse(g.co, '2025', APP.S); return [A.D['2025'].sales * FI.UNIT_MULT[g.co.unit], a + b]; });
  T('Group sales equals sum of members (unit-converted)', Math.abs(gtot[0] - gtot[1]) < 1, gtot.join(' vs '));
  // Word export
  await p.evaluate(() => { APP.sub = { repKind: 'appraisal' }; APP.go('reports'); }); await p.waitForTimeout(300); const [dl3] = await Promise.all([p.waitForEvent('download'), p.click('#wordBtn')]); const wp = await dl3.path(); const wt = fs.readFileSync(wp, 'utf8');
  T('Word (.doc) export of appraisal note', /\.doc$/.test(dl3.suggestedFilename()) && /Credit Appraisal Note/.test(wt) && /urn:schemas-microsoft-com:office:word/.test(wt), dl3.suggestedFilename());
  // Hindi
  await p.evaluate(() => { APP.S.lang = 'hi'; APP.sub = {}; APP.go('bank'); }); T('Hindi: headings translated on new screens', await p.evaluate(() => /बैंक विवरण विश्लेषण|सारांश/.test(document.querySelector('#view').innerText) || /बैंक/.test(document.querySelector('#side').innerText)));
  await p.evaluate(() => { APP.S.lang = 'en'; APP.render(); });
  // Tour
  await p.evaluate(() => APP.tour(0)); await p.click('#tourN'); await p.click('#tourN'); T('Tour steps through and closes', await p.evaluate(() => /Enter or import/.test(document.querySelector('#tourBox').innerText))); await p.click('#tourX'); T('Tour closes', await p.evaluate(() => !document.querySelector('#tourBox')));
  // Mobile
  await p.setViewportSize({ width: 390, height: 800 }); for (const v of views) { const o = await p.evaluate(v => { APP.cid = 'smp_mfg'; APP.sub = {}; APP.go(v); return document.documentElement.scrollWidth - innerWidth; }, v); if (o > 4) T('Mobile overflow ' + v, false, o); } T('Mobile 390px: no page overflow on new screens', true);
  T('No page errors in whole run', errs.length === 0, errs.join('|')); await b.close();
  // PWA over http
  const http = require('http'); const path = require('path'); const srv = http.createServer((q, r) => { let f = path.join(process.cwd(), q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; } const ext = path.extname(f); r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' }[ext] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8123);
  const b2 = await chromium.launch(); const p2 = await b2.newPage(); await p2.goto('http://localhost:8123/'); await p2.waitForTimeout(1500); const sw = await p2.evaluate(async () => { const r = await navigator.serviceWorker.ready; const m = await fetch('manifest.webmanifest').then(x => x.json()); const keys = await caches.keys(); return { scope: r.scope, name: m.short_name, keys }; });
  T('PWA: service worker registered over http, manifest readable, cache created', !!sw.scope && sw.name === 'FI 360°' && sw.keys.length === 1, JSON.stringify(sw)); await b2.close(); srv.close();
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
