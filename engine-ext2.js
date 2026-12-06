/* FINANCIAL INTELLIGENCE 360° — engine extensions 2: projected balance sheet, bank statement, GST, sanctions, security, group */
(function (root) {
'use strict';
const FI = root.FI; const nz = v => (v === null || v === undefined || !isFinite(v)) ? 0 : v;
const div = (a, b) => (a === null || a === undefined || b === null || b === undefined || !isFinite(a) || !isFinite(b) || b === 0) ? null : a / b;

/* ------------------------------------------- projected balance sheet */
FI.projectBS = function (A, a, shock) {
  const d = A.D[A.cur]; const P = FI.project(A, a, shock); const N = P.rows.length;
  const days = { rec: a.recDays !== undefined ? a.recDays : (d.sales ? nz(d.receivables) / d.sales * 365 : 0), inv: a.invDays !== undefined ? a.invDays : (d.cogs ? nz(d.inventory) / d.cogs * 365 : 0), pay: a.payDays !== undefined ? a.payDays : (d.cogs ? nz(d.payables) / d.cogs * 365 : 0) };
  const oCA = d.ca - nz(d.cashEq) - nz(d.receivables) - nz(d.inventory), oCL = d.cl - nz(d.stDebt) - nz(d.payables), oNCA = d.ta - d.ca - nz(d.nfa) - nz(d.intangibles), oNCL = nz(d.ncl) - nz(d.ltDebt);
  let rec = nz(d.receivables), inv = nz(d.inventory), pay = nz(d.payables), cash = nz(d.cashEq), nfa = nz(d.nfa), eq = nz(d.sf); const rows = [];
  P.rows.forEach((r, i) => {
    const cogs = r.sales - r.gp; const nrec = r.sales * days.rec / 365, ninv = cogs * days.inv / 365, npay = cogs * days.pay / 365;
    nfa = nfa + r.capex - r.dep; const drawn = i === 0 ? nz(a.newLoan) : 0;
    cash = cash + r.pat + r.dep - r.capex - (nrec - rec) - (ninv - inv) + (npay - pay) - r.principal + drawn - r.dividend;
    rec = nrec; inv = ninv; pay = npay; eq = eq + r.pat - r.dividend;
    const ca = cash + rec + inv + oCA, cl = nz(a.wcDebt) + pay + oCL, ta = ca + nfa + nz(d.intangibles) + oNCA, tl = eq + r.closeTerm + oNCL + cl;
    const tol = tl - eq; const tnw = eq - nz(d.intangibles);
    rows.push({ t: r.t, rec, inv, pay, cash, nfa, eq, term: r.closeTerm, wc: nz(a.wcDebt), ca, cl, ta, tl, diff: ta - tl, cr: div(ca, cl), tolTnw: tnw > 0 ? tol / tnw : null, de: eq > 0 ? (r.closeTerm + nz(a.wcDebt)) / eq : null, gap: cash < 0, dscr: r.dscr });
  });
  return { rows, days, P };
};

/* ---------------------------------------------------- bank statement */
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
FI.parseDate = function (v) {
  if (v instanceof Date) return v; if (typeof v === 'number') { if (v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)); return null; }
  const s = String(v || '').trim(); if (!s) return null; let m;
  if (/^\d{5}(\.\d+)?$/.test(s)) return FI.parseDate(parseFloat(s));
  if ((m = s.match(/^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{2,4})/))) { let y = +m[3]; if (y < 100) y += 2000; return new Date(Date.UTC(y, +m[2] - 1, +m[1])); }
  if ((m = s.match(/^(\d{1,2})[\/\-. ]([A-Za-z]{3})[A-Za-z]*[\/\-. ,]*(\d{2,4})/))) { let y = +m[3]; if (y < 100) y += 2000; const mo = MON[m[2].toLowerCase()]; if (mo) return new Date(Date.UTC(y, mo - 1, +m[1])); }
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return null;
};
const numCell = c => { if (typeof c === 'number') return c; let s = String(c === null || c === undefined ? '' : c).trim(); if (!s) return null; let neg = false; if (/\bcr\.?$/i.test(s)) s = s.replace(/\s*cr\.?$/i, ''); else if (/\bdr\.?$/i.test(s)) { s = s.replace(/\s*dr\.?$/i, ''); neg = true; } s = s.replace(/[₹,\s]/g, ''); if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); } if (!/^-?\d*\.?\d+$/.test(s)) return null; const v = parseFloat(s); return neg ? -Math.abs(v) : v; };
FI.parseBankRows = function (rows) {
  let hr = -1, cDate = -1, cNar = -1, cDr = -1, cCr = -1, cBal = -1;
  for (let i = 0; i < Math.min(rows.length, 40); i++) { const r = rows[i].map(x => String(x === null || x === undefined ? '' : x).toLowerCase().trim()); const dt = r.findIndex(x => /^(txn |tran |transaction |value |posting )?date/.test(x)); const dr = r.findIndex(x => /(debit|withdrawal|\bdr\b)/.test(x)); const cr = r.findIndex(x => /(credit|deposit|\bcr\b)/.test(x)); if (dt >= 0 && dr >= 0 && cr >= 0 && dr !== cr) { hr = i; cDate = dt; cDr = dr; cCr = cr; cNar = r.findIndex(x => /(narration|description|particulars|remarks|details)/.test(x)); cBal = r.findIndex(x => /balance/.test(x)); break; } }
  if (hr < 0) return { error: 'Could not find a heading row with Date, Debit/Withdrawal and Credit/Deposit columns.' };
  const tx = []; for (let i = hr + 1; i < rows.length; i++) { const r = rows[i]; const dt = FI.parseDate(r[cDate]); if (!dt) continue; const dr = numCell(r[cDr]), cr = numCell(r[cCr]); if ((dr === null || dr === 0) && (cr === null || cr === 0)) continue; tx.push({ d: dt, nar: cNar >= 0 ? String(r[cNar] || '') : '', dr: Math.abs(nz(dr)), cr: Math.abs(nz(cr)), bal: cBal >= 0 ? numCell(r[cBal]) : null }); }
  return tx.length ? { tx, hasBal: cBal >= 0 } : { error: 'No dated transactions were found under the heading.' };
};
FI.bankAnalyse = function (tx, opt) {
  opt = opt || {}; const od = opt.od === 'pos' ? 1 : -1; const mo = {}; const key = d => d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
  const RET = /(cheque|chq|check|ecs|nach|ach|emi|ddr|mandate|inward|i\/w|o\/w).{0,30}(return|bounce|dishon|unpaid|reject|insufficient|fund)|(return|bounce|dishon|unpaid|reject|insufficient fund).{0,30}(cheque|chq|ecs|nach|ach|emi|mandate)|\bchq\s*ret/i; const CASH = /(cash\s*dep|by\s*cash|cdm|cash\s*deposit|cash\s*cr)/i;
  let cr = 0, dr = 0, ret = 0, cashCr = 0; const byDay = {};
  tx.forEach(t => { const k = key(t.d); const m = mo[k] = mo[k] || { k, cr: 0, dr: 0, n: 0, bals: [], min: null, end: null }; m.cr += t.cr; m.dr += t.dr; m.n++; if (t.bal !== null && t.bal !== undefined) { m.bals.push(t.bal); m.min = m.min === null ? t.bal : Math.min(m.min, t.bal); m.end = t.bal; } cr += t.cr; dr += t.dr; if (RET.test(t.nar)) ret++; if (t.cr > 0 && CASH.test(t.nar)) cashCr += t.cr; const dk = t.d.toISOString().slice(0, 10); const b = byDay[dk] = byDay[dk] || { cr: 0, dr: 0 }; b.cr += t.cr; b.dr += t.dr; });
  const months = Object.keys(mo).sort().map(k => mo[k]); months.forEach(m => { m.avg = m.bals.length ? m.bals.reduce((x, y) => x + y, 0) / m.bals.length : null; });
  const thresh = cr * 0.05; let circ = 0; Object.keys(byDay).forEach(k => { const b = byDay[k]; if (b.cr >= thresh && b.cr > 0 && b.dr >= 0.9 * b.cr) circ++; });
  const hasBal = months.some(m => m.avg !== null); let util = null, avgOD = null, daysOver = null;
  if (hasBal && opt.limit > 0) { const dm = months.filter(m => m.avg !== null).map(m => Math.max(0, od === -1 ? -m.avg : m.avg)); avgOD = dm.length ? dm.reduce((x, y) => x + y, 0) / dm.length : 0; util = avgOD / opt.limit * 100; const all = tx.filter(t => t.bal !== null && t.bal !== undefined); daysOver = all.filter(t => (od === -1 ? -t.bal : t.bal) > opt.limit).length; }
  const first = tx.reduce((a, t) => !a || t.d < a ? t.d : a, null), last = tx.reduce((a, t) => !a || t.d > a ? t.d : a, null);
  const lowCreditMonths = months.length > 2 ? months.filter(m => m.cr < 0.5 * (cr / months.length)).length : 0;
  return { n: tx.length, from: first, to: last, months, credits: cr, debits: dr, returns: ret, cashShare: cr ? cashCr / cr * 100 : null, sameDay: circ, util, avgOD, daysOver, hasBal, lowCreditMonths, monthsCount: months.length };
};
FI.bankFlags = function (b, limit) { const f = []; if (b.returns > 0) f.push({ sev: b.returns >= 3 ? 'high' : 'medium', t: b.returns + ' cheque / ECS / NACH return entr' + (b.returns > 1 ? 'ies' : 'y') + ' found in narrations', w: 'Returns for insufficient funds point to liquidity stress.' }); if (b.cashShare !== null && b.cashShare > 40) f.push({ sev: 'medium', t: 'Cash deposits are ' + b.cashShare.toFixed(0) + '% of credits', w: 'High cash dependence needs reconciliation with sales records.' }); if (b.sameDay > 0) f.push({ sev: 'medium', t: b.sameDay + ' day(s) when a large credit was matched by a similar debit the same day', w: 'May indicate pass-through or round-tripping; check counterparties.' }); if (b.util !== null && b.util > 90) f.push({ sev: 'high', t: 'Average limit utilisation is ' + b.util.toFixed(0) + '%', w: 'Account is run close to the limit.' }); if (b.daysOver > 0) f.push({ sev: 'high', t: b.daysOver + ' entries with balance beyond the limit entered', w: 'Possible overdrawing / irregularity.' }); if (b.lowCreditMonths > 0) f.push({ sev: 'info', t: b.lowCreditMonths + ' month(s) with credits below half the monthly average', w: 'Uneven turnover — check seasonality.' }); return f; };

/* ---------------------------------------------------------- GST recon */
FI.gstRecon = function (A, g, bank) {
  const d = A.D[A.cur], mult = FI.UNIT_MULT[A.co.unit] || 1; const out = [];
  if (g && g.turnover > 0 && d.sales) { const v = (g.turnover - d.sales) / d.sales * 100; out.push({ name: 'GST outward turnover vs sales in books', a: g.turnover, b: d.sales, pct: v, st: Math.abs(v) > 20 ? 'adverse' : Math.abs(v) > 10 ? 'watch' : 'ok' }); }
  if (bank && bank.monthsCount >= 11 && d.sales) { const cr = bank.credits / mult; const v = (cr - d.sales) / d.sales * 100; out.push({ name: 'Bank credits (12 months) vs sales in books', a: cr, b: d.sales, pct: v, st: v < -20 ? 'adverse' : v < -10 ? 'watch' : 'ok', note: 'Credits include loans, capital and other non-sales receipts, and exclude cash sales and receipts in other banks.' }); }
  if (bank && bank.monthsCount >= 11 && g && g.turnover > 0) { const cr = bank.credits / mult; const v = (cr - g.turnover) / g.turnover * 100; out.push({ name: 'Bank credits vs GST turnover', a: cr, b: g.turnover, pct: v, st: v < -20 ? 'adverse' : v < -10 ? 'watch' : 'ok' }); }
  if (g && g.purchases > 0 && d.cogs) { const v = (g.purchases - d.cogs) / d.cogs * 100; out.push({ name: 'GST purchases vs cost of goods sold', a: g.purchases, b: d.cogs, pct: v, st: 'info', note: 'Differences arise from stock movement, services and expenses.' }); }
  return out;
};

/* ---------------------------------------------------------- sanctions */
FI.dueStatus = function (iso, today) { if (!iso) return { st: 'none', days: null }; const d = new Date(iso + 'T00:00:00Z'), t = today || new Date(); const days = Math.round((d - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000); return { st: days < 0 ? 'overdue' : days <= 30 ? 'due30' : days <= 90 ? 'due90' : 'ok', days }; };
FI.exposure = function (co) { return (co.sanctions || []).reduce((s, x) => s + nz(+x.limit), 0); };
FI.security = function (co, exposureOverride) { const L = co.security || []; const exp = exposureOverride > 0 ? exposureOverride : FI.exposure(co); const el = x => nz(+x.value) * (1 - nz(+x.margin) / 100); const prim = L.filter(x => x.kind === 'primary').reduce((s, x) => s + el(x), 0), coll = L.filter(x => x.kind === 'collateral').reduce((s, x) => s + el(x), 0); return { exposure: exp, primary: prim, collateral: coll, primaryCover: div(prim, exp), totalCover: div(prim + coll, exp), collateralCover: div(coll, exp) }; };

/* -------------------------------------------------------------- group */
FI.consolidate = function (cos, name) {
  if (!cos.length) return null; const base = cos[0], bm = FI.UNIT_MULT[base.unit]; const ys = Object.keys(base.years).filter(y => cos.every(c => c.years[y]));
  const out = { id: 'grp', name: name || 'Group (simple aggregate)', industry: base.industry, unit: base.unit, basis: 'Aggregate', fiMode: base.fiMode, years: {}, customHeads: [], plCustom: [], cfCustom: [], updatedAt: 1 };
  ys.forEach(y => { const yr = { bs: {}, pl: {}, cf: {}, sup: {} }; cos.forEach(c => { const m = FI.UNIT_MULT[c.unit] / bm; ['bs', 'pl', 'cf'].forEach(st => { const o = c.years[y][st] || {}; Object.keys(o).forEach(k => { const v = o[k]; if (typeof v === 'number' && isFinite(v)) yr[st][k] = (yr[st][k] || 0) + v * m; else if (typeof v === 'string' && v !== '' && isFinite(+v)) yr[st][k] = (yr[st][k] || 0) + (+v) * m; }); }); }); out.years[y] = yr; });
  return { co: out, years: ys };
};
})(typeof window !== 'undefined' ? window : globalThis);
