const { chromium } = require('playwright'); let fails = 0; const T = (n, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (d !== undefined && d !== '' ? ' — ' + String(d).slice(0, 220) : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1300, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto('file://' + process.cwd() + '/index.html'); await p.waitForTimeout(400); await p.evaluate(() => APP.acts.loadSamples()); await p.waitForTimeout(300);
  const views = ['cma', 'project', 'covenants', 'quality', 'playbook', 'peers', 'appraisal'];
  T('New screens are in the menu', await p.evaluate(v => v.every(x => APP.NAV.some(n => n[0] === x) && !!APP.views[x]), views));
  for (const id of ['smp_mfg', 'smp_weak', 'smp_trd', 'smp_lev']) for (const v of views) { const r = await p.evaluate(([id, v]) => { APP.cid = id; APP.year = null; APP.sub = {}; APP.go(v); const t = document.querySelector('#view').innerText; return { len: t.length, bad: /Something went wrong|NaN|Infinity|undefined/.test(t), acts: Array.from(document.querySelectorAll('[data-act]')).map(e => e.dataset.act).filter(a => !APP.acts[a]) }; }, [id, v]); if (r.len < 60 || r.bad || r.acts.length) T(id + ' ' + v, false, JSON.stringify(r)); }
  T('Screens render without errors for 4 companies × 7 screens', errs.length === 0, errs.join(' | '));
  // CMA: set inputs, download workbook
  await p.evaluate(() => { APP.cid = 'smp_mfg'; APP.year = null; APP.sub = {}; APP.go('cma'); });
  await p.fill('input[data-mp="core"]', '10'); await p.dispatchEvent('input[data-mp="core"]', 'change'); await p.waitForTimeout(300);
  T('Core current assets saved and used', await p.evaluate(() => APP.co().mpbf.core === 10 && /Method III/.test(document.querySelector('#view').innerText)));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="cmaXlsx"]')]); const path = await dl.path(); const sz = require('fs').statSync(path).size; T('CMA workbook downloads (.xlsx)', /\.xlsx$/.test(dl.suggestedFilename()) && sz > 3000, dl.suggestedFilename() + ' ' + sz);
  const rd = await p.evaluate(async () => { const A = APP.A(); const x = FI.IO.writeXLSX(FI.cma(A)); const sh = await FI.IO.readXLSX(await (x.arrayBuffer ? x.arrayBuffer() : new Blob([x]).arrayBuffer())); return sh.map(s => s.name + ':' + s.rows.length); }); T('CMA workbook reads back with 5 sheets', rd.length === 5, rd.join(' '));
  // Projections
  await p.evaluate(() => APP.go('project')); await p.fill('input[data-pj="newLoan"]', '500'); await p.dispatchEvent('input[data-pj="newLoan"]', 'change'); await p.waitForTimeout(300);
  T('Projection recalculates with a new loan; stress table shown', await p.evaluate(() => APP.co().proj.newLoan === 500 && /Stress test/.test(document.querySelector('#view').innerText) && /Combined/.test(document.querySelector('#view').innerText)));
  // Covenants
  await p.evaluate(() => { APP.sub = {}; APP.go('covenants'); }); await p.selectOption('#cvR', 'CR'); await p.selectOption('#cvO', '>='); await p.fill('#cvV', '99'); await p.click('[data-act="cvAdd"]'); await p.waitForTimeout(300);
  T('Covenant added and flagged as breached', await p.evaluate(() => APP.co().covenants.length === 1 && /✖/.test(document.querySelector('#view').innerText)));
  await p.click('[data-act="cvDel"]'); await p.waitForTimeout(200); T('Covenant removed', await p.evaluate(() => APP.co().covenants.length === 0));
  await p.evaluate(() => { APP.sub.covTab = 'audit'; APP.render(); }); await p.check('input[data-au="going"]'); await p.waitForTimeout(300);
  T('Audit item ticked becomes an early-warning flag', await p.evaluate(() => APP.A().flags.some(f => f.id === 'AUD_going')));
  await p.evaluate(() => { APP.go('dashboard'); }); T('Flag visible on dashboard text', await p.evaluate(() => /going concern/i.test(document.querySelector('#view').innerText)));
  await p.evaluate(() => { APP.co().auditNotes = {}; APP.ver++; });
  // Peers
  await p.evaluate(() => { APP.sub = {}; APP.go('peers'); }); await p.check('input[data-peer="smp_trd"]'); await p.check('input[data-peer="smp_svc"]'); await p.waitForTimeout(300);
  const pt = await p.evaluate(() => document.querySelector('#view').innerText); T('Peer table with median', /peer median/i.test(pt) && /of 3/.test(pt), pt.slice(300, 700));
  // Appraisal + Hindi
  await p.evaluate(() => { APP.sub = {}; APP.go('appraisal'); }); await p.click('[data-act="apOpen"]'); await p.waitForTimeout(400);
  T('Appraisal note renders in Reports with no sanction recommendation', await p.evaluate(() => { const t = document.querySelector('#view').innerText; return /Credit Appraisal Note/.test(t) && /no recommendation to sanction or decline/i.test(t); }));
  await p.selectOption('#repLang', 'hi'); await p.waitForTimeout(300);
  T('Hindi report: headings, cover and disclaimer translated', await p.evaluate(() => { const t = document.querySelector('#view').innerText; return /ऋण मूल्यांकन नोट/.test(t) && /अस्वीकरण/.test(t) && /अंकेक्षण/.test(t); }));
  await p.evaluate(() => { APP.S.reportLang = 'en'; APP.sub.repKind = 'complete'; APP.render(); }); T('English complete report unchanged', await p.evaluate(() => /Executive summary/.test(document.querySelector('#view').innerText)));
  // Earnings quality + playbook
  await p.evaluate(() => { APP.sub = {}; APP.go('quality'); }); T('Quality screen shows Beneish or reason', await p.evaluate(() => /Beneish/.test(document.querySelector('#view').innerText)));
  await p.evaluate(() => { APP.sub = {}; APP.go('playbook'); }); await p.selectOption('#pbSel', 'DAY-NRLM / SHG enterprise'); await p.waitForTimeout(200); T('Playbook switches to DAY-NRLM / SHG', await p.evaluate(() => /Questions to ask/.test(document.querySelector('#view').innerText) && /SHG/.test(document.querySelector('#view').innerText)));
  // Imports: trial balance via real file chooser
  const fs = require('fs'); fs.writeFileSync('/tmp/tb.csv', 'Trial Balance,,\nParticulars,Debit,Credit\nShare Capital,,100\nReserves and Surplus,,260\nSundry Creditors,,90\nSundry Debtors,100,\nSales Accounts,,1000\nSalary and wages,100,\nPurchase Accounts,700,\nCash in hand,40,\nTerm loan from bank,,150\nGrand Total,940,1600\n');
  await p.evaluate(() => { const c = APP.newCompany('TB Co'); APP.cos.push(c); APP.cid = c.id; APP.year = null; APP.sub = { inputTab: 'import' }; APP.go('input'); });
  await p.selectOption('#tbYear', '2025'); await p.setInputFiles('#tbFile', '/tmp/tb.csv'); await p.waitForTimeout(500);
  const tb = await p.evaluate(() => ({ items: APP.imp && APP.imp.items && APP.imp.items.map(i => i.stmt + ':' + i.key + ':' + i.vals['2025']), msg: APP.imp && APP.imp.msg }));
  console.log(JSON.stringify(tb));
  T('Trial balance: preview shows ledgers and Dr/Cr totals', tb.items && tb.items.length >= 8 && /total debit 940/.test(tb.msg) && /differ/.test(tb.msg), tb.msg);
  T('Trial balance: capital/creditors/sales/expenses mapped with correct sign', ['bs:shareCapital:100', 'bs:tradePayables:90', 'pl:revenue:1000', 'pl:purchases:700', 'pl:employee:100', 'bs:ltBorrowings:150'].every(x => tb.items.indexOf(x) >= 0), tb.items.join());
  await p.evaluate(() => { APP.imp.items.forEach(i => { i.include = !!i.key; }); }); await p.click('[data-act="impConfirm"]'); await p.waitForTimeout(500);
  T('Trial balance import confirms into the chosen year', await p.evaluate(() => { const y = APP.co().years['2025']; return y && y.bs.shareCapital === 100 && y.pl.revenue === 1000; }));
  // paste
  await p.evaluate(() => { APP.sub = { inputTab: 'import' }; APP.imp = null; APP.render(); }); await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true)); await p.fill('#pasteBox', '\t2025\t2024\nShare capital\t100\t90\nReserves and surplus\t260\t200\nTrade payables\t90\t80'); await p.selectOption('#pasteStmt', 'bs'); await p.click('[data-act="pasteGo"]'); await p.waitForTimeout(300);
  const pa = await p.evaluate(() => APP.imp && APP.imp.items && APP.imp.items.map(i => i.key + ':' + JSON.stringify(i.vals)));
  T('Paste: year headings and two columns read', pa && pa.some(x => /^shareCapital:/.test(x) && JSON.parse(x.slice(13))['2025'] === 100 && JSON.parse(x.slice(13))['2024'] === 90), JSON.stringify(pa));
  // XBRL
  const xml = '<?xml version="1.0"?><xbrli:xbrl xmlns:xbrli="http://www.xbrl.org/2003/instance" xmlns:in="http://x/in" xmlns:xbrldi="http://xbrl.org/2006/xbrldi"><xbrli:context id="c1"><xbrli:entity><xbrli:identifier scheme="s">1</xbrli:identifier></xbrli:entity><xbrli:period><xbrli:instant>2025-03-31</xbrli:instant></xbrli:period></xbrli:context><xbrli:context id="d1"><xbrli:entity><xbrli:identifier scheme="s">1</xbrli:identifier><xbrli:segment><xbrldi:explicitMember dimension="a">b</xbrldi:explicitMember></xbrli:segment></xbrli:entity><xbrli:period><xbrli:instant>2025-03-31</xbrli:instant></xbrli:period></xbrli:context><in:ShareCapital contextRef="c1" unitRef="INR">100</in:ShareCapital><in:TradeReceivables contextRef="d1" unitRef="INR">999</in:TradeReceivables><in:TradePayables contextRef="c1" unitRef="INR">90</in:TradePayables></xbrli:xbrl>';
  fs.writeFileSync('/tmp/f.xml', xml); await p.evaluate(() => { APP.imp = null; APP.render(); }); await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true)); await p.setInputFiles('#xbFile', '/tmp/f.xml'); await p.waitForTimeout(400);
  const xb = await p.evaluate(() => APP.imp && APP.imp.items && APP.imp.items.map(i => i.key + ':' + JSON.stringify(i.vals)));
  T('XBRL: dimensioned fact skipped, year from period end date', xb && xb.length === 2 && xb.some(x => x.indexOf('shareCapital:{"2025":100}') === 0), JSON.stringify(xb));
  // URL import off until consent
  await p.evaluate(() => { APP.imp = null; APP.render(); }); let reqs = 0; p.on('request', r => { if (/example\.invalid/.test(r.url())) reqs++; });
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true)); await p.fill('#urlBox', 'https://example.invalid/x.csv'); await p.click('[data-act="urlGo"]'); await p.waitForTimeout(300); T('URL import: no request without consent', reqs === 0);
  await p.check('#urlOk'); await p.click('[data-act="urlGo"]'); await p.waitForTimeout(1500); T('URL import: failure explained (CORS/offline), nothing stored', await p.evaluate(() => APP.imp && APP.imp.err && /Could not fetch/.test(APP.imp.msg)));
  // Voice mic presence only when supported
  const mic = await p.evaluate(() => { window.SpeechRecognition = window.webkitSpeechRecognition = function () { this.start = function () { setTimeout(() => this.onresult({ results: [[{ transcript: 'how do I import excel' }]] }), 10); }; }; APP.openAsk(); return !!document.querySelector('#askMic'); }); T('Voice: mic appears when speech recognition exists', mic);
  if (mic) { await p.click('#askMic'); await p.waitForTimeout(500); T('Voice: spoken question answered from built-in help', await p.evaluate(() => /import/i.test(document.querySelector('#askLog').innerText))); }
  await p.setViewportSize({ width: 390, height: 800 }); for (const v of views) { const o = await p.evaluate(v => { APP.cid = 'smp_mfg'; APP.sub = {}; APP.go(v); return document.documentElement.scrollWidth - innerWidth; }, v); if (o > 4) T('Mobile overflow ' + v, false, o); }
  T('Mobile 390px: no page-level overflow on new screens', true);
  T('No page errors during whole run', errs.length === 0, errs.join(' | ')); await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
