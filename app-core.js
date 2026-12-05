/* FINANCIAL INTELLIGENCE 360° — application core: state, storage, shell, charts, dashboard, profile, input, validation */
(function (root) {
'use strict';
const FI = root.FI; const APP = root.APP = { acts: {}, views: {}, V: {} };
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
APP.$ = $; APP.$$ = $$; APP.esc = esc;
const num = FI.num, z = v => num(v) || 0;
const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ------------------------------------------------------------ settings */
const SK = 'fi360.settings';
APP.loadSettings = function () {
  let s = {}; try { s = JSON.parse(localStorage.getItem(SK) || '{}'); } catch (e) { }
  const d = JSON.parse(JSON.stringify(FI.DEFAULT_SETTINGS));
  const merge = (a, b) => { Object.keys(b || {}).forEach(k => { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; }); return a; };
  return merge(d, s);
};
APP.saveSettings = function () { try { const s = JSON.parse(JSON.stringify(APP.S)); localStorage.setItem(SK, JSON.stringify(s)); } catch (e) { } APP.ver++; };
APP.ver = 0;

/* ------------------------------------------------------------- storage */
const DB = APP.DB = {
  db: null, mem: { companies: {}, reports: {} }, persistent: false,
  open() { return new Promise(res => { try { const rq = indexedDB.open('fi360', 1); rq.onupgradeneeded = e => { const d = e.target.result; d.createObjectStore('companies', { keyPath: 'id' }); d.createObjectStore('reports', { keyPath: 'id' }); }; rq.onsuccess = () => { DB.db = rq.result; DB.persistent = true; res(true); }; rq.onerror = () => res(false); rq.onblocked = () => res(false); } catch (e) { res(false); } }); },
  tx(store, mode, fn) { return new Promise((res, rej) => { const t = DB.db.transaction(store, mode), s = t.objectStore(store); const r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); },
  async all(store) { if (!DB.persistent) return Object.values(DB.mem[store]); return new Promise((res, rej) => { const r = DB.db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async put(store, o) { if (!DB.persistent) { DB.mem[store][o.id] = JSON.parse(JSON.stringify(o)); return; } return DB.tx(store, 'readwrite', s => s.put(JSON.parse(JSON.stringify(o)))); },
  async del(store, id) { if (!DB.persistent) { delete DB.mem[store][id]; return; } return DB.tx(store, 'readwrite', s => s.delete(id)); },
  async clear(store) { if (!DB.persistent) { DB.mem[store] = {}; return; } return DB.tx(store, 'readwrite', s => s.clear()); }
};

/* --------------------------------------------------------------- state */
APP.cos = []; APP.cid = null; APP.year = null; APP.view = 'dashboard'; APP.sub = {};
APP.co = () => APP.cos.find(c => c.id === APP.cid) || null;
let aCache = {};
APP.analysis = function (co, year) { co = co || APP.co(); if (!co) return null; const k = co.id + '|' + (year || '') + '|' + co.updatedAt + '|' + APP.ver; if (!aCache[k]) { aCache = Object.assign({}, aCache); const keys = Object.keys(aCache); if (keys.length > 60) aCache = {}; aCache[k] = FI.analyse(co, year || null, APP.S); } return aCache[k]; };
APP.A = () => { const co = APP.co(); if (!co || !FI.yearKeys(co).length) return null; return APP.analysis(co, APP.year); };
let saveT = null;
APP.save = function (co, quick) { co = co || APP.co(); if (!co) return Promise.resolve(); co.updatedAt = Date.now(); return DB.put('companies', co); };
APP.saveSoon = function (co) { clearTimeout(saveT); co = co || APP.co(); co.updatedAt = Date.now(); saveT = setTimeout(() => DB.put('companies', co), 350); };
APP.toast = function (m, ms) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), ms || 2600); };
APP.confirm = function (msg, okLabel) { return new Promise(res => { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = '<div class="box" style="max-width:460px"><h3>Please confirm</h3><p>' + msg + '</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-r="0">Cancel</button><button class="btn d" data-r="1">' + esc(okLabel || 'Confirm') + '</button></div></div>'; m.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { m.remove(); res(b.dataset.r === '1'); } else if (e.target === m) { m.remove(); res(false); } }); document.body.appendChild(m); }); };
APP.modal = function (html, wide) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = '<div class="box"' + (wide ? ' style="max-width:1100px"' : '') + '>' + html + '</div>'; m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) m.remove(); }); document.body.appendChild(m); return m; };
APP.prompt = function (label, def) { return new Promise(res => { const m = APP.modal('<h3>' + esc(label) + '</h3><input id="pin" value="' + esc(def || '') + '" style="width:100%"><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" data-close>Cancel</button><button class="btn p" id="pok">OK</button></div>'); const i = $('#pin', m); i.focus(); i.select(); const done = v => { m.remove(); res(v); }; $('#pok', m).onclick = () => done(i.value); i.onkeydown = e => { if (e.key === 'Enter') done(i.value); }; m.querySelector('[data-close]').onclick = () => done(null); }); };

/* --------------------------------------------------------- formatting */
const unitLbl = co => (co && FI.UNIT_LABEL[co.unit]) || 'Rs';
APP.amt = (v, co, dp) => v === null || v === undefined || !isFinite(v) ? '—' : FI.fmtAmt(v, dp === undefined ? 2 : dp, APP.S.numFmt);
APP.val = (id, r, co) => FI.fmtVal(id, r, co || APP.co(), APP.S);
APP.pill = (lvl, txt) => '<span class="pill p-' + lvl + '">' + esc(txt || FI.levelText(lvl)) + '</span>';
const COL = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#be185d'];
APP.COL = COL;
APP.series = (A, id) => A.series[id].map(r => r && r.st === 'OK' ? r.v : null);
APP.yl = k => FI.yearLabel(k).replace('FY ', '');

/* -------------------------------------------------------------- charts */
APP.lineChart = function (labels, series, o) {
  o = o || {}; const W = 560, H = o.h || 220, pl = 46, pr = 12, pt = 12, pb = 28; const all = []; series.forEach(s => s.vals.forEach(v => { if (v !== null && v !== undefined) all.push(v); }));
  if (!all.length) return '<div class="empty sm">No data to chart.</div>'; let mn = Math.min(...all), mx = Math.max(...all); if (o.zero !== false && mn > 0) mn = 0; if (mn === mx) { mx += 1; mn -= 1; } const pad = (mx - mn) * .08; if (mx > 0) mx += pad; if (mn < 0) mn -= pad;
  const X = i => pl + (labels.length === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (labels.length - 1)), Y = v => pt + (mx - v) / (mx - mn) * (H - pt - pb);
  let s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title || 'chart') + '">';
  for (let i = 0; i <= 4; i++) { const v = mn + (mx - mn) * i / 4, y = Y(v); s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (pl - 5) + '" y="' + (y + 4) + '" text-anchor="end">' + (o.fmt ? o.fmt(v) : FI.fmtN(v, Math.abs(mx - mn) < 10 ? 1 : 0)) + '</text>'; }
  if (mn < 0 && mx > 0) s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="var(--mute)" stroke-dasharray="3 3"/>';
  labels.forEach((l, i) => { s += '<text x="' + X(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(l) + '</text>'; });
  series.forEach((sr, si) => { const c = sr.color || COL[si % COL.length]; let d = '', pen = false; sr.vals.forEach((v, i) => { if (v === null || v === undefined) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i) + ' ' + Y(v); pen = true; }); s += '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2.2"/>'; sr.vals.forEach((v, i) => { if (v !== null && v !== undefined) s += '<circle cx="' + X(i) + '" cy="' + Y(v) + '" r="3.4" fill="' + c + '"><title>' + esc(sr.name + ' — ' + labels[i] + ': ' + (o.fmt ? o.fmt(v) : FI.fmtN(v, 2))) + '</title></circle>'; }); });
  s += '</svg>'; if (series.length > 0 && (series.length > 1 || o.legend)) s += '<div class="legend">' + series.map((sr, i) => '<span><i style="background:' + (sr.color || COL[i % COL.length]) + '"></i>' + esc(sr.name) + '</span>').join('') + '</div>'; return s;
};
APP.barChart = function (labels, series, o) {
  o = o || {}; const W = 560, H = o.h || 220, pl = 52, pr = 10, pt = 12, pb = 28; const all = []; series.forEach(s => s.vals.forEach(v => { if (v !== null && v !== undefined) all.push(v); }));
  if (!all.length) return '<div class="empty sm">No data to chart.</div>'; let mn = Math.min(0, ...all), mx = Math.max(0, ...all); if (mn === mx) mx = 1;
  const Y = v => pt + (mx - v) / (mx - mn) * (H - pt - pb); const gw = (W - pl - pr) / labels.length, bw = Math.min(34, gw * .8 / series.length);
  let s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title || 'chart') + '">';
  for (let i = 0; i <= 4; i++) { const v = mn + (mx - mn) * i / 4, y = Y(v); s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (pl - 5) + '" y="' + (y + 4) + '" text-anchor="end">' + (o.fmt ? o.fmt(v) : FI.fmtN(v, 0)) + '</text>'; }
  labels.forEach((l, i) => { const cx = pl + gw * i + gw / 2; s += '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(l) + '</text>'; series.forEach((sr, si) => { const v = sr.vals[i]; if (v === null || v === undefined) return; const x = cx - (bw * series.length) / 2 + si * bw, y0 = Y(0), y1 = Y(v); s += '<rect x="' + x + '" y="' + Math.min(y0, y1) + '" width="' + (bw - 2) + '" height="' + Math.max(1, Math.abs(y1 - y0)) + '" rx="2" fill="' + (sr.color || COL[si % COL.length]) + '"><title>' + esc(sr.name + ' — ' + l + ': ' + FI.fmtN(v, 2)) + '</title></rect>'; }); });
  s += '</svg>'; if (series.length > 1) s += '<div class="legend">' + series.map((sr, i) => '<span><i style="background:' + (sr.color || COL[i % COL.length]) + '"></i>' + esc(sr.name) + '</span>').join('') + '</div>'; return s;
};
APP.ring = function (score, label) {
  const v = score === null || score === undefined ? null : Math.max(0, Math.min(100, score)); const col = v === null ? 'var(--nd)' : v >= 70 ? 'var(--good)' : v >= 50 ? 'var(--warn)' : 'var(--bad)'; const C = 2 * Math.PI * 38, off = v === null ? C : C * (1 - v / 100);
  return '<svg class="ring" viewBox="0 0 92 92" role="img" aria-label="' + esc(label || 'score') + '"><circle cx="46" cy="46" r="38" fill="none" stroke="var(--line)" stroke-width="9"/><circle cx="46" cy="46" r="38" fill="none" stroke="' + col + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + off + '" transform="rotate(-90 46 46)"/><text x="46" y="52" text-anchor="middle" style="font-size:20px;font-weight:700;fill:var(--ink)">' + (v === null ? 'n/a' : Math.round(v)) + '</text></svg>';
};

/* --------------------------------------------------------------- shell */
const NAV = [['dashboard', 'Dashboard', 'डैशबोर्ड'], ['profile', 'Company Profile', 'कंपनी प्रोफ़ाइल'], ['input', 'Financial Statement Input', 'वित्तीय विवरण इनपुट'], ['validation', 'Statement Validation', 'विवरण सत्यापन'], ['ratios', 'Financial Ratios', 'वित्तीय अनुपात'], ['comparative', 'Comparative Analysis', 'तुलनात्मक विश्लेषण'], ['benchmark', 'Industry Benchmarking', 'उद्योग बेंचमार्क'], ['banker', 'Banker Analysis', 'बैंकर विश्लेषण'], ['business', 'Business Analysis', 'व्यवसाय विश्लेषण'], ['investor', 'Investor Analysis', 'निवेशक विश्लेषण'], ['diagnosis', 'Financial Diagnosis', 'वित्तीय निदान'], ['actions', 'Corrective Action Plan', 'सुधारात्मक कार्य योजना'], ['whatif', 'What-if Analysis', 'क्या-अगर विश्लेषण'], ['reports', 'Final Reports', 'अंतिम रिपोर्ट'], ['settings', 'Settings and Help', 'सेटिंग्स और सहायता']];
APP.NAV = NAV;
APP.shell = function () {
  const hi = APP.S.lang === 'hi';
  $('#app').innerHTML = '<aside id="side"><div class="brand"><b>FINANCIAL INTELLIGENCE 360°</b><small>Comprehensive Financial Statement Analysis &amp; Decision Support System</small><em>Analyse • Interpret • Compare • Diagnose • Improve</em></div><nav>' + NAV.map((n, i) => '<button data-nav="' + n[0] + '" title="' + esc(n[1]) + '"><span class="n">' + (i + 1) + '</span><span>' + esc(hi ? n[2] : n[1]) + '</span></button>').join('') + '</nav><div class="foot">Offline-first. Your data stays on this device.<br>v' + FI.version + '</div></aside><section id="main"><div id="top"><button class="btn ham" data-act="menu" aria-label="Menu">☰</button><label class="mut sm">Company</label><select id="selCo" aria-label="Company"></select><label class="mut sm">Year</label><select id="selYr" aria-label="Financial year"></select><span class="sp"></span><span id="unitTag" class="pill p-info"></span><button class="btn s" data-act="theme" title="Toggle light / dark">◐ Theme</button></div><div id="view"></div></section>';
  APP.refreshTop();
};
APP.refreshTop = function () {
  const sc = $('#selCo'); if (!sc) return; sc.innerHTML = '<option value="">— select company —</option>' + APP.cos.map(c => '<option value="' + c.id + '"' + (c.id === APP.cid ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
  const co = APP.co(); const ys = co ? FI.yearKeys(co) : []; if (co && (!APP.year || ys.indexOf(String(APP.year)) < 0)) APP.year = ys[ys.length - 1] || null;
  $('#selYr').innerHTML = ys.length ? ys.slice().reverse().map(y => '<option value="' + y + '"' + (String(y) === String(APP.year) ? ' selected' : '') + '>' + FI.yearLabel(y) + '</option>').join('') : '<option>—</option>';
  $('#unitTag').textContent = co ? 'Figures in ' + unitLbl(co) : 'No company';
  $$('#side nav button').forEach(b => b.classList.toggle('on', b.dataset.nav === APP.view));
};
APP.go = function (v, sub) { APP.view = v; if (sub) APP.sub[v] = sub; $('#side').classList.remove('open'); APP.render(); window.scrollTo(0, 0); };
APP.render = function () {
  APP.refreshTop(); const v = $('#view'); const fn = APP.views[APP.view]; if (!fn) { v.innerHTML = '<div class="empty">View not found.</div>'; return; }
  const needCo = ['validation', 'ratios', 'comparative', 'benchmark', 'banker', 'business', 'investor', 'diagnosis', 'actions', 'whatif', 'reports'];
  const co = APP.co();
  if (needCo.indexOf(APP.view) >= 0 && (!co || !FI.yearKeys(co).length)) { v.innerHTML = APP.noData(co); return; }
  try { v.innerHTML = fn(); const after = APP.after[APP.view]; if (after) after(); } catch (e) { console.error(e); v.innerHTML = '<div class="card"><h3>Something went wrong displaying this screen</h3><p class="note e">' + esc(e.message) + '</p></div>'; }
};
APP.after = {};
APP.noData = co => '<div class="card empty"><h3>' + (co ? 'No financial statements entered yet' : 'No company selected') + '</h3><p>' + (co ? 'Enter at least one year of statements to see this analysis.' : 'Create a company profile or load the sample companies to begin.') + '</p><button class="btn p" data-nav="' + (co ? 'input' : 'profile') + '">' + (co ? 'Go to Financial Statement Input' : 'Go to Company Profile') + '</button> <button class="btn" data-act="loadSamples">Load sample companies</button></div>';
APP.actsDef = function () {
  const A = APP.acts;
  A.menu = () => $('#side').classList.toggle('open');
  A.theme = () => { APP.S.theme = APP.S.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = APP.S.theme; APP.saveSettings(); APP.render(); };
  A.loadSamples = async () => { const ex = new Set(APP.cos.map(c => c.id)); const add = FI.makeSamples().filter(c => !ex.has(c.id)); for (const c of add) { await DB.put('companies', c); APP.cos.push(c); } if (!APP.cid && APP.cos.length) APP.cid = APP.cos[0].id; APP.year = null; APP.ver++; APP.toast(add.length ? add.length + ' sample companies loaded (fictional data).' : 'Sample companies are already loaded.'); APP.render(); };
};

/* ---------------------------------------------------------- DASHBOARD */
APP.views.dashboard = function () {
  const tab = APP.sub.dashboard || 'portfolio'; const tabs = [['portfolio', 'Portfolio'], ['overall', 'Overall'], ['liq', 'Liquidity'], ['prof', 'Profitability'], ['sol', 'Solvency'], ['eff', 'Efficiency'], ['cash', 'Cash flow']];
  let h = '<h2>Dashboard</h2><div class="tabs">' + tabs.map(t => '<button data-sub="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>';
  if (tab === 'portfolio') return h + dashPortfolio();
  const co = APP.co(); if (!co || !FI.yearKeys(co).length) return h + APP.noData(co);
  return h + dashCompany(tab);
};
APP.after.dashboard = () => { };
function dashPortfolio() {
  if (!APP.cos.length) return '<div class="card empty"><h3>Welcome to FINANCIAL INTELLIGENCE 360°</h3><p>Analyse financial statements from banker, business-owner and investor perspectives — entirely offline.</p><button class="btn p" data-nav="profile">Create a company profile</button> <button class="btn" data-act="loadSamples">Load 8 sample companies</button></div>';
  const rows = APP.cos.map(c => { const ys = FI.yearKeys(c); const A = ys.length ? APP.analysis(c, null) : null; return { c, ys, A }; }).sort((a, b) => b.c.updatedAt - a.c.updatedAt);
  const withA = rows.filter(r => r.A); const attn = withA.filter(r => r.A.scores.overall !== null && r.A.scores.overall < 55 || r.A.flags.some(f => f.sev === 'critical'));
  const scored = withA.filter(r => r.A.scores.overall !== null); const avg = scored.length ? scored.reduce((a, r) => a + r.A.scores.overall, 0) / scored.length : null;
  let h = '<div class="grid g4"><div class="kpi"><div class="l">Companies analysed</div><div class="v">' + withA.length + '</div><div class="s">of ' + APP.cos.length + ' registered</div></div><div class="kpi"><div class="l">Financial years available</div><div class="v">' + rows.reduce((a, r) => a + r.ys.length, 0) + '</div><div class="s">across all companies</div></div><div class="kpi"><div class="l">Average health score</div><div class="v">' + (avg === null ? '—' : Math.round(avg)) + '</div><div class="s">indicative, 0–100</div></div><div class="kpi"><div class="l">Requiring attention</div><div class="v" style="color:' + (attn.length ? 'var(--bad)' : 'var(--good)') + '">' + attn.length + '</div><div class="s">score &lt; 55 or critical warning</div></div></div><div style="height:14px"></div>';
  h += '<div class="card"><h3>Recently analysed companies</h3><div class="tw"><table><thead><tr><th>Company</th><th>Industry</th><th>Years</th><th>Latest year</th><th class="r">Health score</th><th>Risk level</th><th class="r">Data coverage</th><th></th></tr></thead><tbody>' + rows.map(r => '<tr class="clk" data-open="' + r.c.id + '"><td><b>' + esc(r.c.name) + '</b></td><td>' + esc(r.c.industry || '—') + '</td><td>' + r.ys.map(y => APP.yl(y)).join(', ') + '</td><td>' + (r.ys.length ? FI.yearLabel(r.ys[r.ys.length - 1]) : '—') + '</td><td class="r">' + (r.A && r.A.scores.overall !== null ? Math.round(r.A.scores.overall) : '—') + '</td><td>' + (r.A ? esc(r.A.scores.risk) : '—') + '</td><td class="r">' + (r.A ? Math.round(r.A.scores.coverage * 100) + '%' : '—') + '</td><td><button class="btn s" data-open="' + r.c.id + '">Open</button></td></tr>').join('') + '</tbody></table></div></div>';
  h += '<div class="grid g2"><div class="card"><h3>Companies requiring attention</h3>' + (attn.length ? attn.map(r => '<div style="margin:6px 0"><b>' + esc(r.c.name) + '</b> — score ' + (r.A.scores.overall === null ? 'n/a' : Math.round(r.A.scores.overall)) + ' · ' + r.A.flags.filter(f => f.sev === 'critical').length + ' critical, ' + r.A.flags.filter(f => f.sev === 'high').length + ' high warnings <button class="btn s" data-open="' + r.c.id + '">Open</button></div>').join('') : '<p class="mut">No company currently needs urgent attention.</p>') + '</div>';
  const fl = []; withA.forEach(r => r.A.flags.filter(f => f.sev === 'critical' || f.sev === 'high').slice(0, 3).forEach(f => fl.push({ n: r.c.name, f }))); fl.sort((a, b) => (a.f.sev === 'critical' ? 0 : 1) - (b.f.sev === 'critical' ? 0 : 1));
  h += '<div class="card"><h3>Important financial warning signals</h3>' + (fl.length ? fl.slice(0, 10).map(x => '<div style="margin:6px 0"><span class="pill sev-' + x.f.sev + '">' + x.f.sev + '</span> <b>' + esc(x.n.replace(/ \(sample.*$/, '')) + ':</b> ' + esc(x.f.title) + '</div>').join('') : '<p class="mut">No critical or high-severity signals.</p>') + '</div></div>';
  h += '<div class="card"><h3>Recent analysis reports</h3><div id="recentReports" class="mut">Loading…</div></div>';
  setTimeout(async () => { const el = $('#recentReports'); if (!el) return; const rp = (await DB.all('reports')).sort((a, b) => b.at - a.at).slice(0, 8); el.innerHTML = rp.length ? '<table><thead><tr><th>Report</th><th>Company</th><th>Year</th><th>Generated</th></tr></thead><tbody>' + rp.map(r => '<tr><td>' + esc(r.kind) + '</td><td>' + esc(r.company) + '</td><td>' + esc(r.year) + '</td><td>' + new Date(r.at).toLocaleString() + '</td></tr>').join('') + '</tbody></table>' : 'No reports generated yet. Use “Final Reports” to create one.'; }, 0);
  return h;
}
function dashCompany(tab) {
  const A = APP.A(), co = APP.co(); const L = A.showKeys.map(APP.yl); const d = A.D[A.cur], pk = A.prevKey, pd = pk ? A.D[pk] : null; const u = unitLbl(co); const fa = v => FI.fmtN(v, 0);
  const sv = id => APP.series(A, id); const D = f => A.showKeys.map(k => { const v = f(A.D[k]); return v === undefined ? null : v; });
  const kp = (l, v, pv) => { const ch = pv !== null && pv !== undefined && pv !== 0 && v !== null && v !== undefined ? (v - pv) / Math.abs(pv) * 100 : null; return '<div class="kpi"><div class="l">' + l + '</div><div class="v">' + (v === null || v === undefined ? '—' : APP.amt(v, co, 0)) + '</div><div class="s">' + (ch === null ? u : '<span class="' + (ch >= 0 ? 'diff-up' : 'diff-dn') + '">' + (ch >= 0 ? '▲ ' : '▼ ') + FI.fmtN(Math.abs(ch), 1) + '%</span> vs previous · ' + u) + '</div></div>'; };
  let h = '<p class="mut sm">' + esc(co.name) + ' · ' + FI.yearLabel(A.cur) + ' · all figures are calculated from the entered statements.</p>';
  const rows = (ids) => '<div class="card"><h3>Ratio snapshot</h3><div class="tw"><table><thead><tr><th>Ratio</th>' + A.showKeys.map(k => '<th class="r">' + APP.yl(k) + '</th>').join('') + '<th>Status</th></tr></thead><tbody>' + ids.map(id => '<tr><td>' + esc(FI.DEFS[id].n) + '</td>' + A.showKeys.map((k, i) => '<td class="r">' + (A.series[id][i] && A.series[id][i].st === 'OK' ? APP.val(id, A.series[id][i], co).replace(/ \(Rs.*\)/, '') : '<span class="mut">' + (A.series[id][i] ? (A.series[id][i].st === 'NM' ? 'NM' : A.series[id][i].st === 'NA' ? 'N/A' : 'ID') : '') + '</span>') + '</td>').join('') + '<td>' + APP.pill(A.cls[id].level) + '</td></tr>').join('') + '</tbody></table></div><p class="mut sm">NM = Not Meaningful, ID = Insufficient Data, N/A = Not applicable.</p></div>';
  if (tab === 'overall') {
    h += '<div class="grid g4">' + kp('Revenue', d.sales, pd && pd.sales) + kp('EBITDA', d.ebitda, pd && pd.ebitda) + kp('Net profit', d.pat, pd && pd.pat) + kp('Total assets', d.ta, pd && pd.ta) + kp('Net worth', d.sf, pd && pd.sf) + kp('Total debt', d.debt, pd && pd.debt) + kp('Working capital', d.wc, pd && pd.wc) + kp('Operating cash flow', d.cfo, pd && pd.cfo) + '</div><div style="height:14px"></div>';
    const S = A.scores; h += '<div class="grid g2"><div class="card"><h3>Financial health (indicative)</h3><div class="score">' + APP.ring(S.overall, 'overall score') + '<div><div class="b">' + esc(S.risk) + '</div><div class="mut sm">Data coverage ' + Math.round(S.coverage * 100) + '% · confidence ' + S.confidence + (S.indicative ? ' · indicative only' : '') + '</div><div class="mut sm">Internally generated indicator — not a credit or investment rating.</div></div></div><div style="margin-top:10px">' + Object.keys(S.cat).map(k => '<div style="display:grid;grid-template-columns:150px 1fr 44px;gap:8px;align-items:center;margin:4px 0"><span class="sm">' + S.cat[k].name + '</span><div class="bar"><i style="width:' + (S.cat[k].score === null ? 0 : S.cat[k].score) + '%"></i></div><span class="sm r">' + (S.cat[k].score === null ? 'n/a' : Math.round(S.cat[k].score)) + '</span></div>').join('') + '</div></div>';
    h += '<div class="card"><h3>Risk alerts</h3>' + (A.flags.length ? A.flags.slice(0, 8).map(f => '<div style="margin:6px 0"><span class="pill sev-' + f.sev + '">' + f.sev + '</span> <b>' + esc(f.title) + '</b><div class="mut sm">' + esc(f.detail) + '</div></div>').join('') : '<p class="mut">No warning signals triggered.</p>') + '</div></div>';
    h += '<div class="grid g2"><div class="card"><h3>Revenue, EBITDA and net profit (' + u + ')</h3>' + APP.barChart(L, [{ name: 'Revenue', vals: D(x => x.sales) }, { name: 'EBITDA', vals: D(x => x.ebitda) }, { name: 'Net profit', vals: D(x => x.pat) }], { fmt: fa }) + '</div><div class="card"><h3>Assets, net worth and debt (' + u + ')</h3>' + APP.lineChart(L, [{ name: 'Total assets', vals: D(x => x.ta) }, { name: 'Net worth', vals: D(x => x.sf) }, { name: 'Total debt', vals: D(x => x.debt) }], { fmt: fa }) + '</div></div>';
  } else if (tab === 'liq') {
    h += '<div class="grid g2"><div class="card"><h3>Liquidity ratios</h3>' + APP.lineChart(L, ['CR', 'QR', 'ALR', 'CASHR'].map(id => ({ name: FI.DEFS[id].n, vals: sv(id) })), { fmt: v => FI.fmtN(v, 2) }) + '</div><div class="card"><h3>Working capital (' + u + ')</h3>' + APP.barChart(L, [{ name: 'Working capital', vals: D(x => x.wc) }, { name: 'Current assets', vals: D(x => x.ca) }, { name: 'Current liabilities', vals: D(x => x.cl) }], { fmt: fa }) + '</div></div>' + rows(['CR', 'QR', 'ALR', 'CASHR', 'WC', 'WC_TA', 'CASH_CA']);
  } else if (tab === 'prof') {
    h += '<div class="grid g2"><div class="card"><h3>Margins (%)</h3>' + APP.lineChart(L, ['GPM', 'EBITDAM', 'EBITM', 'NPM'].map(id => ({ name: FI.DEFS[id].n, vals: sv(id) })), { fmt: v => FI.fmtN(v, 1) }) + '</div><div class="card"><h3>Returns (%)</h3>' + APP.lineChart(L, ['ROE', 'ROCE', 'ROA'].map(id => ({ name: FI.DEFS[id].n, vals: sv(id) })), { fmt: v => FI.fmtN(v, 1) }) + '</div></div><div class="card"><h3>Gross profit, EBITDA, EBIT and net profit (' + u + ')</h3>' + APP.barChart(L, [{ name: 'Gross profit', vals: D(x => x.gp) }, { name: 'EBITDA', vals: D(x => x.ebitda) }, { name: 'EBIT', vals: D(x => x.ebit) }, { name: 'Net profit', vals: D(x => x.pat) }], { fmt: fa }) + '</div>' + rows(['GPM', 'EBITDAM', 'EBITM', 'NPM', 'ROE', 'ROCE', 'ROA']);
  } else if (tab === 'sol') {
    h += '<div class="grid g2"><div class="card"><h3>Debt and equity (' + u + ')</h3>' + APP.barChart(L, [{ name: 'Interest-bearing debt', vals: D(x => x.debt) }, { name: 'Shareholders’ funds', vals: D(x => x.sf) }], { fmt: fa }) + '</div><div class="card"><h3>Leverage ratios</h3>' + APP.lineChart(L, ['DE', 'TOL_TNW', 'FINLEV'].map(id => ({ name: FI.DEFS[id].n, vals: sv(id) })), { fmt: v => FI.fmtN(v, 2) }) + '</div></div><div class="card"><h3>Interest coverage</h3>' + APP.lineChart(L, ['ICR', 'EBITDAICR'].map(id => ({ name: FI.DEFS[id].n, vals: sv(id) })), { fmt: v => FI.fmtN(v, 1) }) + '</div>' + rows(['DE', 'TOL_TNW', 'PROP', 'DEBT_EBITDA', 'ICR', 'DSCR']);
  } else if (tab === 'eff') {
    h += '<div class="card"><h3>Working-capital days</h3>' + APP.lineChart(L, ['INVD', 'DSO', 'DPO', 'CCC'].map(id => ({ name: FI.DEFS[id].n, vals: sv(id) })), { fmt: v => FI.fmtN(v, 0) }) + '</div>' + rows(['INVD', 'DSO', 'DPO', 'OC', 'CCC', 'FAT', 'TAT']);
  } else if (tab === 'cash') {
    h += '<div class="grid g2"><div class="card"><h3>Operating, investing and financing cash flow (' + u + ')</h3>' + APP.barChart(L, [{ name: 'Operating', vals: D(x => x.cfo) }, { name: 'Investing', vals: D(x => x.cfi) }, { name: 'Financing', vals: D(x => x.cff) }], { fmt: fa }) + '</div><div class="card"><h3>Profit vs operating cash flow (' + u + ')</h3>' + APP.lineChart(L, [{ name: 'Profit after tax', vals: D(x => x.pat) }, { name: 'Operating cash flow', vals: D(x => x.cfo) }, { name: 'Free cash flow', vals: sv('FCF') }], { fmt: fa }) + '</div></div>' + rows(['CFNP', 'OCFR', 'CFTD', 'CFADEQ', 'CFM', 'FCF']);
  }
  return h;
}

/* ------------------------------------------------------ COMPANY PROFILE */
const CONSTS = ['Proprietorship', 'Partnership', 'LLP', 'Private Limited', 'Public Limited', 'Other'];
APP.views.profile = function () {
  const co = APP.co(); const sel = APP.sub.profileNew ? null : co;
  let h = '<h2>Company Profile</h2><div class="grid" style="grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:14px;align-items:start" id="profGrid"><div class="card"><h3>Companies</h3><button class="btn p" data-act="newCo" style="width:100%;margin-bottom:10px">+ New company</button>' + (APP.cos.length ? APP.cos.map(c => '<div style="display:flex;gap:6px;align-items:center;margin:4px 0;padding:6px;border-radius:8px;' + (c.id === APP.cid ? 'background:var(--infobg)' : '') + '"><a href="#" data-open="' + c.id + '" style="flex:1;text-decoration:none;color:inherit"><b class="sm">' + esc(c.name) + '</b><div class="mut sm">' + esc(c.industry || '') + ' · ' + FI.yearKeys(c).length + ' yr</div></a><button class="btn s" data-act="dupCo" data-id="' + c.id + '" title="Duplicate">⧉</button><button class="btn s d" data-act="delCo" data-id="' + c.id + '" title="Delete">✕</button></div>').join('') : '<p class="mut">No companies yet.</p>') + '<div style="margin-top:10px"><button class="btn s" data-act="loadSamples">Load sample companies</button></div></div>';
  if (!co) return h + '<div class="card empty">Select or create a company.</div></div>';
  const o = (arr, v) => arr.map(x => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
  const inp = (k, l, t, ph) => '<label>' + l + '<input data-f="' + k + '" type="' + (t || 'text') + '" value="' + esc(co[k] || '') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></label>';
  h += '<div class="card"><h3>Profile — ' + esc(co.name) + '</h3>' + (co.sample ? '<div class="note">Fictional sample company supplied for demonstration and testing.</div>' : '') + '<div class="form">' + inp('name', 'Company name') + inp('address', 'Registered address') + inp('country', 'Country') +
    '<label>Industry<select data-f="industry">' + o(FI.INDUSTRIES, co.industry) + '</select></label>' + inp('subIndustry', 'Sub-industry') + inp('nature', 'Nature of business') +
    '<label>Business type<select data-f="type">' + o(['Manufacturing', 'Trading', 'Services', 'Other'], co.type) + '</select></label><label>Constitution<select data-f="constitution">' + o(CONSTS, co.constitution) + '</select></label>' + inp('doi', 'Date of incorporation', 'date') + inp('cin', 'CIN (if applicable)') + inp('gstin', 'GSTIN (if applicable)') + inp('pan', 'PAN (if applicable)') +
    '<label>Financial year end<select data-f="fyEnd">' + o(['March', 'June', 'September', 'December', 'Other'], co.fyEnd) + '</select></label><label>Accounting currency<select data-f="currency">' + o(['INR', 'USD', 'EUR', 'GBP', 'AED', 'Other'], co.currency) + '</select></label>' +
    '<label>Unit in which figures are entered<select data-f="unit">' + ['rupees', 'thousands', 'lakhs', 'crores'].map(x => '<option value="' + x + '"' + (co.unit === x ? ' selected' : '') + '>' + ({ rupees: 'Rupees', thousands: 'Thousands', lakhs: 'Lakhs', crores: 'Crores' })[x] + '</option>').join('') + '</select></label>' +
    '<label>Statements are<select data-f="basis">' + o(['Standalone', 'Consolidated'], co.basis) + '</select></label><label>Audit status<select data-f="audit">' + o(['Audited', 'Reviewed', 'Unaudited'], co.audit) + '</select></label>' + inp('auditor', 'Auditor details') +
    '<label>Reporting framework<select data-f="framework">' + o(['Ind AS', 'Indian AS', 'IFRS', 'Other'], co.framework) + '</select></label>' +
    (co.industry === 'Financial Services' ? '<label>Specialised analysis mode<select data-f="fiMode">' + [['bank', 'Bank'], ['nbfc', 'NBFC / financial institution'], ['none', 'Treat as ordinary company']].map(x => '<option value="' + x[0] + '"' + ((co.fiMode || 'bank') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label>' : '') + '</div>' +
    '<div class="note" style="margin-top:12px">Changing the unit does <b>not</b> convert stored figures. Use the converter on the input screen if you entered figures in a different unit. Currently: <b>' + unitLbl(co) + '</b>. Financial years entered: <b>' + (FI.yearKeys(co).map(APP.yl).join(', ') || 'none') + '</b>.</div>' +
    (co.industry === 'Financial Services' && co.fiMode !== 'none' ? '<div class="note w">Specialised mode: banks and NBFCs have different balance-sheet structures. Conventional industrial ratios (current ratio, inventory days, DSCR on term debt, Altman Z-Score, etc.) are shown as “Not applicable”; bank/NBFC ratios are driven by the supplementary inputs.</div>' : '') + '</div></div>';
  return h;
};
APP.after.profile = () => { const g = $('#profGrid'); if (g && innerWidth < 900) g.style.gridTemplateColumns = '1fr'; };
APP.newCompany = function (name) {
  return { id: uid(), name: name || 'New company', address: '', country: 'India', industry: 'Manufacturing', subIndustry: '', nature: '', type: 'Manufacturing', constitution: 'Private Limited', doi: '', cin: '', gstin: '', pan: '', fyEnd: 'March', currency: 'INR', unit: 'lakhs', basis: 'Standalone', audit: 'Audited', auditor: '', framework: 'Indian AS', targets: {}, customHeads: [], cfCustom: [], years: {}, createdAt: Date.now(), updatedAt: Date.now() };
};
APP.acts.newCo = async () => { const n = await APP.prompt('Company name'); if (!n) return; const c = APP.newCompany(n.trim()); APP.cos.push(c); APP.cid = c.id; APP.year = null; await APP.save(c); APP.toast('Company created. Complete the profile, then enter statements.'); APP.render(); };
APP.acts.dupCo = async el => { const c = APP.cos.find(x => x.id === el.dataset.id); const n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.name += ' (copy)'; n.sample = false; n.createdAt = Date.now(); APP.cos.push(n); await APP.save(n); APP.render(); };
APP.acts.delCo = async el => { const c = APP.cos.find(x => x.id === el.dataset.id); if (!await APP.confirm('Permanently delete <b>' + esc(c.name) + '</b> and all of its financial statements from this device? This cannot be undone. (Take a backup first if unsure.)', 'Delete company')) return; await DB.del('companies', c.id); APP.cos = APP.cos.filter(x => x.id !== c.id); if (APP.cid === c.id) { APP.cid = APP.cos[0] ? APP.cos[0].id : null; APP.year = null; } APP.ver++; APP.toast('Company deleted.'); APP.render(); };

/* ------------------------------------------------ FINANCIAL STATEMENT INPUT */
const STM = [['bs', 'Balance Sheet'], ['pl', 'Profit and Loss'], ['cf', 'Cash Flow'], ['sup', 'Additional information'], ['import', 'Import (Excel / CSV / PDF)']];
APP.views.input = function () {
  const co = APP.co(); if (!co) return '<h2>Financial Statement Input</h2>' + APP.noData(null); const tab = APP.sub.inputTab || 'bs'; const ys = FI.yearKeys(co);
  let h = '<h2>Financial Statement Input</h2><div class="tabs">' + STM.map(t => '<button data-sub="' + t[0] + '" data-subkey="inputTab" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>';
  if (tab === 'import') return h + APP.importView(co);
  h += '<div class="card noprint" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b>' + esc(co.name) + '</b><span class="mut sm">Figures in ' + unitLbl(co) + '</span><span class="sp" style="flex:1"></span><button class="btn s" data-act="addYear">+ Add financial year</button>' + (ys.length ? '<button class="btn s" data-act="copyYear">Copy a year as template</button><button class="btn s d" data-act="delYear">Remove a year</button><button class="btn s" data-act="convUnit">Convert units…</button>' : '') + '</div>';
  if (!ys.length) return h + '<div class="card empty"><p>No financial year yet. Add the first one to start entering figures. (At least five years give the best trend analysis.)</p><button class="btn p" data-act="addYear">+ Add financial year</button></div>';
  if (tab === 'sup') h += '<div class="note w"><b>User-provided supplementary information.</b> These figures are NOT part of the reported statements. They refine ratios (for example credit sales, principal repayments, market price). Each ratio shows whether an input was Reported, Supplementary, Derived or an Approximation.</div>';
  if (tab === 'bs') h += '<div class="note">Enter each head once. Subtotals (current assets, total assets, shareholders’ funds, etc.) are calculated automatically — do <b>not</b> enter subtotals. “Shareholders’ funds as reported” is only used to cross-check. Use inventory components, or the inventory total if components are unavailable — not both.</div>';
  if (tab === 'pl') h += '<div class="note">Enter expense heads as positive numbers. Depreciation is shown separately — do not include it in manufacturing or administrative expenses. Reported PBT/PAT are used for cross-checks and, when present, for profit ratios.</div>';
  h += '<div class="card"><div class="tw" style="max-height:72vh"><table id="grid" data-st="' + tab + '"><thead><tr><th class="sticky1" style="min-width:320px">Head</th>' + ys.map(y => '<th class="r">' + FI.yearLabel(y) + '</th>').join('') + '</tr></thead><tbody>';
  FI.SCHEMA[tab].forEach(g => { h += '<tr class="grp"><td colspan="' + (ys.length + 1) + '">' + esc(g[0]) + '</td></tr>'; g[1].forEach(f => { h += '<tr><td class="sticky1">' + esc(f[1]) + (f[2] ? '<span class="memo">memo</span>' : '') + (tab === 'sup' ? '<span class="sup-tag">supplementary</span>' : '') + '</td>' + ys.map(y => { const v = (co.years[y][tab] || {})[f[0]]; return '<td class="r"><input class="c" inputmode="decimal" data-y="' + y + '" data-k="' + f[0] + '" value="' + (v === null || v === undefined ? '' : esc(v)) + '" aria-label="' + esc(f[1] + ' ' + FI.yearLabel(y)) + '"></td>'; }).join('') + '</tr>'; }); });
  if (tab === 'bs') { h += '<tr class="grp"><td colspan="' + (ys.length + 1) + '">User-defined heads <button class="btn s" data-act="addCustom">+ Add head</button></td></tr>'; (co.customHeads || []).forEach((hd, i) => { h += '<tr><td class="sticky1">' + esc(hd.name) + ' <span class="memo">' + (hd.side === 'A' ? 'asset' : 'liability') + ' · ' + (hd.cls === 'C' ? 'current' : 'non-current') + '</span> <button class="btn s d" data-act="delCustom" data-i="' + i + '">✕</button></td>' + ys.map(y => { const r = ((co.years[y].bs || {}).custom || []).find(x => x.name === hd.name); return '<td class="r"><input class="c" inputmode="decimal" data-y="' + y + '" data-custom="' + esc(hd.name) + '" value="' + (r && r.v !== undefined && r.v !== null ? esc(r.v) : '') + '"></td>'; }).join('') + '</tr>'; }); }
  if (tab === 'cf') { h += '<tr class="grp"><td colspan="' + (ys.length + 1) + '">Detailed cash-flow lines (used only if the summary total above is blank) <button class="btn s" data-act="addCfLine">+ Add line</button></td></tr>'; (co.cfCustom || []).forEach((hd, i) => { h += '<tr><td class="sticky1">' + esc(hd.name) + ' <span class="memo">' + ({ O: 'operating', I: 'investing', F: 'financing' })[hd.sec] + '</span> <button class="btn s d" data-act="delCfLine" data-i="' + i + '">✕</button></td>' + ys.map(y => { const r = ((co.years[y].cf || {}).custom || []).find(x => x.name === hd.name && x.sec === hd.sec); return '<td class="r"><input class="c" inputmode="decimal" data-y="' + y + '" data-cfcustom="' + i + '" value="' + (r && r.v !== undefined && r.v !== null ? esc(r.v) : '') + '"></td>'; }).join('') + '</tr>'; }); }
  h += '</tbody><tfoot id="liveFoot"></tfoot></table></div></div>'; return h;
};
APP.after.input = () => { APP.updateLive(); };
APP.updateLive = function () {
  const co = APP.co(), g = $('#grid'); if (!g) return; const st = g.dataset.st, ys = FI.yearKeys(co); const f = $('#liveFoot'); if (!f) return;
  const rows = []; const D = {}; ys.forEach(y => D[y] = FI.derive(co.years[y], co, APP.S)); const row = (l, fn, cls) => rows.push('<tr class="live"><td class="sticky1">' + l + '</td>' + ys.map(y => { const r = fn(D[y]); return '<td class="r ' + (cls ? (cls(D[y]) || '') : '') + '">' + (r === null || r === undefined ? '—' : r) + '</td>'; }).join('') + '</tr>');
  const A = v => v === null || v === undefined ? null : APP.amt(v, co, 2);
  rows.push('<tr class="grp"><td colspan="' + (ys.length + 1) + '">Automatic calculations (not entered)</td></tr>');
  if (st === 'bs') { row('Net fixed assets (tangible + intangible + CWIP)', d => d.hasBS ? A(d.nfaCalc) : null); row('Inventories used in analysis', d => d.hasBS ? A(d.inventory) : null); row('Total current assets', d => d.hasBS ? A(d.ca) : null); row('Total assets', d => d.hasBS ? A(d.ta) : null); row('Shareholders’ funds (calculated)', d => d.hasBS ? A(d.sf) : null); row('Total current liabilities', d => d.hasBS ? A(d.cl) : null); row('Total equity and liabilities', d => d.hasBS ? A(d.tl) : null); row('Difference (assets − equity & liabilities)', d => d.hasBS ? A(d.ta - d.tl) : null, d => d.hasBS ? (Math.abs(d.ta - d.tl) <= Math.max(1, Math.abs(d.ta) * (APP.S.tolerancePct || .5) / 100) ? 'diff-up' : 'diff-dn') : ''); row('Tangible net worth', d => d.hasBS ? A(d.tnw) : null); row('Interest-bearing debt', d => d.hasBS ? A(d.debt) : null); }
  if (st === 'pl') { row('Cost of goods sold', d => d.hasPL ? A(d.cogs) : null); row('Gross profit', d => d.hasPL ? A(d.gp) : null); row('EBITDA', d => d.hasPL ? A(d.ebitda) : null); row('Operating profit (EBIT before other income)', d => d.hasPL ? A(d.opProfit) : null); row('Profit before tax (calculated)', d => d.hasPL ? A(d.pbtCalc) : null); row('Profit after tax (calculated)', d => d.hasPL ? A(d.patCalc) : null); row('Difference: calculated PAT − reported PAT', d => d.hasPL && FI.has(d.p.patReported) ? A(d.patCalc - FI.num(d.p.patReported)) : null, d => d.hasPL && FI.has(d.p.patReported) ? (Math.abs(d.patCalc - d.p.patReported) <= Math.max(1, Math.abs(d.patCalc) * .005) ? 'diff-up' : 'diff-dn') : ''); }
  if (st === 'cf') { row('Net change in cash (CFO + CFI + CFF)', d => d.netCash !== null && d.netCash !== undefined ? A(d.netCash) : null); row('Opening + net change − closing', d => d.netCash !== null && d.netCash !== undefined && d.openCash !== null && d.closeCash !== null ? A(d.openCash + d.netCash - d.closeCash) : null, d => d.netCash !== null && d.openCash !== null && d.closeCash !== null ? (Math.abs(d.openCash + d.netCash - d.closeCash) <= Math.max(1, Math.abs(d.closeCash) * .005) ? 'diff-up' : 'diff-dn') : ''); }
  f.innerHTML = rows.join('');
};
APP.setCell = function (inp) {
  const co = APP.co(); const y = inp.dataset.y; const yr = co.years[y]; const raw = inp.value.trim(); let v = null;
  if (raw !== '') { v = APP.parseNum(raw); if (v === null) { inp.style.outline = '2px solid var(--bad)'; inp.title = 'Not a valid number'; return; } }
  inp.style.outline = ''; inp.title = '';
  const st = $('#grid').dataset.st; yr[st] = yr[st] || {};
  if (inp.dataset.k) { if (v === null) delete yr[st][inp.dataset.k]; else yr[st][inp.dataset.k] = v; }
  else if (inp.dataset.custom) { const arr = yr.bs.custom = yr.bs.custom || []; const hd = co.customHeads.find(h => h.name === inp.dataset.custom); let r = arr.find(x => x.name === hd.name); if (v === null) { if (r) arr.splice(arr.indexOf(r), 1); } else { if (!r) { r = { name: hd.name, side: hd.side, cls: hd.cls }; arr.push(r); } r.v = v; r.side = hd.side; r.cls = hd.cls; } }
  else if (inp.dataset.cfcustom !== undefined) { const hd = co.cfCustom[+inp.dataset.cfcustom]; const arr = yr.cf.custom = yr.cf.custom || []; let r = arr.find(x => x.name === hd.name && x.sec === hd.sec); if (v === null) { if (r) arr.splice(arr.indexOf(r), 1); } else { if (!r) { r = { name: hd.name, sec: hd.sec }; arr.push(r); } r.v = v; } }
  APP.ver++; APP.saveSoon(co); APP.updateLive();
};
APP.parseNum = s => { s = String(s).trim(); let neg = false; if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); } s = s.replace(/[,\s₹]/g, ''); if (s === '' || !/^-?\d*\.?\d+(e[+-]?\d+)?$/i.test(s)) return null; const v = parseFloat(s); return neg ? -v : v; };
APP.acts.addYear = async () => { const co = APP.co(); const ys = FI.yearKeys(co); const def = ys.length ? String(+ys[ys.length - 1] + 1) : String(new Date().getFullYear() + (new Date().getMonth() > 2 ? 1 : 0)); const v = await APP.prompt('Financial year ENDING in (e.g. 2025 for FY 2024-25)', def); if (!v) return; const y = String(parseInt(v, 10)); if (!/^(19|20)\d\d$/.test(y)) { APP.toast('Enter a four-digit year such as 2025.'); return; } if (co.years[y]) { APP.toast(FI.yearLabel(y) + ' already exists.'); return; } co.years[y] = { bs: {}, pl: {}, cf: {}, sup: {} }; APP.year = y; APP.ver++; await APP.save(co); APP.render(); };
APP.acts.copyYear = async () => { const co = APP.co(); const ys = FI.yearKeys(co); const s = await APP.prompt('Copy figures FROM which year (ending year)?', ys[ys.length - 1]); if (!s || !co.years[s]) return; const t = await APP.prompt('Copy TO which new year (ending year)?', String(+s + 1)); if (!t || co.years[t]) { APP.toast('Target year is empty or already exists.'); return; } co.years[t] = JSON.parse(JSON.stringify(co.years[s])); delete co.years[t].explanations; APP.ver++; await APP.save(co); APP.render(); APP.toast('Copied. Overwrite the figures with the new year’s data.'); };
APP.acts.delYear = async () => { const co = APP.co(); const y = await APP.prompt('Remove which financial year? (ending year, e.g. 2023)'); if (!y || !co.years[y]) return; if (!await APP.confirm('Delete all statements for <b>' + FI.yearLabel(y) + '</b>?', 'Delete year')) return; delete co.years[y]; APP.year = null; APP.ver++; await APP.save(co); APP.render(); };
APP.acts.convUnit = async () => { const co = APP.co(); const m = FI.UNIT_MULT; const to = await APP.prompt('Convert ALL stored figures from ' + co.unit + ' to which unit? (rupees / thousands / lakhs / crores)', co.unit === 'lakhs' ? 'crores' : 'lakhs'); if (!to || !m[to] || to === co.unit) return; const f = m[co.unit] / m[to]; if (!await APP.confirm('Multiply every stored monetary figure by ' + f + ' and change the company unit to <b>' + to + '</b>? Share counts, share prices, per-share values and percentages are not changed.', 'Convert')) return; const skip = new Set(['shares', 'wShares', 'marketPrice', 'dps', 'taxRate', 'fi_crar']); Object.keys(co.years).forEach(y => { ['bs', 'pl', 'cf', 'sup'].forEach(st => { const o = co.years[y][st]; if (!o) return; Object.keys(o).forEach(k => { if (k === 'custom') o[k].forEach(r => { if (FI.has(r.v)) r.v *= f; }); else if (!skip.has(k) && FI.has(o[k])) o[k] = FI.num(o[k]) * f; }); }); }); co.unit = to; APP.ver++; await APP.save(co); APP.toast('Converted to ' + to + '.'); APP.render(); };
APP.acts.addCustom = async () => { const co = APP.co(); const n = await APP.prompt('Name of the new balance-sheet head'); if (!n) return; const side = await APP.confirm('Is “' + esc(n) + '” an <b>asset</b>? (OK = asset, Cancel = liability)', 'Asset') ? 'A' : 'L'; const cls = await APP.confirm('Is it <b>current</b>? (OK = current, Cancel = non-current)', 'Current') ? 'C' : 'NC'; (co.customHeads = co.customHeads || []).push({ name: n, side, cls }); await APP.save(co); APP.render(); };
APP.acts.delCustom = async el => { const co = APP.co(); const hd = co.customHeads[+el.dataset.i]; co.customHeads.splice(+el.dataset.i, 1); Object.keys(co.years).forEach(y => { const a = (co.years[y].bs || {}).custom; if (a) co.years[y].bs.custom = a.filter(r => r.name !== hd.name); }); APP.ver++; await APP.save(co); APP.render(); };
APP.acts.addCfLine = async () => { const co = APP.co(); const n = await APP.prompt('Name of the cash-flow line (e.g. “Increase in debtors”)'); if (!n) return; const s = (await APP.prompt('Section: O = operating, I = investing, F = financing', 'O') || 'O').toUpperCase().charAt(0); if (['O', 'I', 'F'].indexOf(s) < 0) return; (co.cfCustom = co.cfCustom || []).push({ name: n, sec: s }); await APP.save(co); APP.render(); };
APP.acts.delCfLine = async el => { const co = APP.co(); const hd = co.cfCustom[+el.dataset.i]; co.cfCustom.splice(+el.dataset.i, 1); Object.keys(co.years).forEach(y => { const a = (co.years[y].cf || {}).custom; if (a) co.years[y].cf.custom = a.filter(r => !(r.name === hd.name && r.sec === hd.sec)); }); APP.ver++; await APP.save(co); APP.render(); };

/* ------------------------------------------------------------ VALIDATION */
APP.views.validation = function () {
  const co = APP.co(), A = APP.A(); const ys = FI.yearKeys(co); const vals = A.validation; const cnt = s => vals.filter(v => v.st === s).length;
  let h = '<h2>Statement Validation</h2><p class="mut">Validation never adjusts your figures. Review each warning or error, correct the entry, or record an explanation.</p><div class="grid g4"><div class="kpi"><div class="l">Passed</div><div class="v" style="color:var(--good)">' + cnt('pass') + '</div></div><div class="kpi"><div class="l">Warnings</div><div class="v" style="color:var(--warn)">' + cnt('warn') + '</div></div><div class="kpi"><div class="l">Errors</div><div class="v" style="color:var(--bad)">' + cnt('error') + '</div></div><div class="kpi"><div class="l">Information unavailable</div><div class="v">' + cnt('na') + '</div></div></div><div style="height:14px"></div>';
  const nm = { pass: 'Passed', warn: 'Warning', error: 'Error', na: 'Information unavailable' };
  const groups = {}; vals.forEach(v => (groups[v.group] = groups[v.group] || []).push(v));
  Object.keys(groups).forEach(g => { h += '<div class="card"><h3>' + esc(g) + '</h3><div class="tw"><table><thead><tr><th style="width:150px">Result</th><th>Check</th><th>Detail</th></tr></thead><tbody>' + groups[g].map(v => '<tr><td>' + APP.pill(v.st, nm[v.st]) + '</td><td><b>' + esc(v.title) + '</b></td><td>' + esc(v.msg) + ((v.st === 'warn' || v.st === 'error') ? '<div style="margin-top:6px"><textarea data-expl="' + v.id + '" rows="2" style="width:100%" placeholder="Record your explanation for this item (stored with the statements; figures are NOT changed)">' + esc(v.explained || '') + '</textarea></div>' : '') + '</td></tr>').join('') + '</tbody></table></div></div>'; });
  const e = cnt('error'); h += '<div class="note ' + (e ? 'w' : 'g') + '">' + (e ? 'Errors are present. Ratios are still calculated from the figures as entered, but results should be treated with caution until the errors are corrected or explained.' : 'No blocking errors. Proceed to Financial Ratios.') + '</div>';
  return h;
};
APP.after.validation = () => { };

/* ------------------------------------------------------- global events */
APP.bindEvents = function () {
  document.addEventListener('click', e => {
    const t = e.target;
    const nav = t.closest('[data-nav]'); if (nav) { APP.go(nav.dataset.nav); return; }
    const sub = t.closest('[data-sub]'); if (sub) { const k = sub.dataset.subkey || APP.view; APP.sub[k] = sub.dataset.sub; APP.render(); return; }
    const op = t.closest('[data-open]'); if (op) { e.preventDefault(); APP.cid = op.dataset.open; APP.year = null; APP.sub.dashboard = 'overall'; APP.go('dashboard'); return; }
    const a = t.closest('[data-act]'); if (a && APP.acts[a.dataset.act]) { e.preventDefault(); APP.acts[a.dataset.act](a, e); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'selCo') { APP.cid = t.value || null; APP.year = null; APP.render(); return; }
    if (t.id === 'selYr') { APP.year = t.value; APP.render(); return; }
    if (t.dataset.f && APP.view === 'profile') { const co = APP.co(); co[t.dataset.f] = t.value; APP.ver++; APP.save(co).then(() => { if (['name', 'industry', 'unit', 'fiMode'].indexOf(t.dataset.f) >= 0) APP.render(); }); return; }
    if (t.matches('#grid input')) { APP.setCell(t); return; }
    if (t.dataset.expl) { const co = APP.co(), y = co.years[APP.year]; y.explanations = y.explanations || {}; if (t.value.trim()) y.explanations[t.dataset.expl] = t.value.trim(); else delete y.explanations[t.dataset.expl]; APP.ver++; APP.save(co); APP.toast('Explanation saved.'); return; }
    if (APP.onChange) APP.onChange(t, e);
  });
  document.addEventListener('input', e => { if (e.target.matches('#grid input')) { clearTimeout(APP._it); APP._it = setTimeout(() => APP.setCell(e.target), 500); } });
};
})(typeof window !== 'undefined' ? window : globalThis);
