/* FINANCIAL INTELLIGENCE 360° — engine extensions: MPBF/CMA, projections, earnings-quality, covenants, audit notes, peers */
(function (root) {
'use strict';
const FI = root.FI; const num = FI.num, has = FI.has;
const nz = v => (v === null || v === undefined || !isFinite(v)) ? 0 : v;
const div = (a, b) => (a === null || a === undefined || b === null || b === undefined || !isFinite(a) || !isFinite(b) || b === 0) ? null : a / b;

/* ---------------------------------------------------------------- MPBF */
FI.mpbf = function (A, opts) {
  opts = opts || {}; const core = nz(opts.core);
  return A.showKeys.map(k => {
    const d = A.D[k]; if (!d.hasBS) return { k, na: true };
    const ca = d.ca, cl = d.cl, bank = nz(d.stDebt), ocl = cl - bank; const last = k === A.cur;
    const turnover = last && opts.turnover > 0 ? opts.turnover : d.sales;
    const m1 = 0.75 * (ca - ocl), m2 = 0.75 * ca - ocl, m3 = 0.75 * (ca - core) - ocl;
    const nay = turnover === null || turnover === undefined ? null : 0.20 * turnover;
    const pos = x => x === null ? null : Math.max(0, x);
    return { k, ca, cl, bank, ocl, wcg: ca - ocl, nwc: ca - cl, turnover, core, m1: pos(m1), m2: pos(m2), m3: pos(m3), m1raw: m1, m2raw: m2, m3raw: m3, nayakReq: turnover === null || turnover === undefined ? null : 0.25 * turnover, nayakMargin: turnover === null || turnover === undefined ? null : 0.05 * turnover, nayak: nay,
      excess: { m1: bank - pos(m1), m2: bank - pos(m2), m3: bank - pos(m3), nayak: nay === null ? null : bank - nay }, cr: div(ca, cl), crAfter: { m2: div(ca, ocl + pos(m2)), m1: div(ca, ocl + pos(m1)) } };
  });
};

/* ---------------------------------------------------------------- CMA */
FI.cma = function (A) {
  const ys = A.showKeys, B = x => ({ v: x, b: 1 }), u = FI.UNIT_LABEL[A.co.unit] || 'Rs'; const D = k => A.D[k];
  const hdr = t => [[B(t + ' (' + u + ')')].concat(ys.map(k => B(FI.yearLabel(k))))];
  const row = (l, f, bold) => [bold ? B(l) : l].concat(ys.map(k => { const d = D(k); let v; try { v = f(d, k); } catch (e) { v = null; } return v === null || v === undefined || !isFinite(v) ? '' : Math.round(v * 100) / 100; }));
  const prevOf = k => { const i = ys.indexOf(k); return i > 0 ? D(ys[i - 1]) : null; };
  const f2 = [['Net sales', 1, d => d.sales], ['Cost of goods sold', 0, d => d.cogs], ['Gross profit', 1, d => d.gp], ['Selling, general and administrative / operating expenses', 0, d => d.opex], ['Operating profit before depreciation and interest (EBITDA)', 1, d => d.ebitda], ['Depreciation', 0, d => d.dep], ['Interest / finance costs', 0, d => d.finance], ['Other income', 0, d => d.otherIncome], ['Profit before tax', 1, d => d.pbt], ['Tax', 0, d => d.tax], ['Profit after tax', 1, d => d.pat], ['Dividends', 0, d => d.dividends], ['Retained profit', 1, d => d.pat === null || d.pat === undefined ? null : d.pat - nz(d.dividends)]];
  const II = hdr('FORM II — Operating statement').concat(f2.map(r => row(r[0], r[2], r[1])), [row('Sales growth %', (d, k) => { const p = prevOf(k); return p && p.sales ? (d.sales / p.sales - 1) * 100 : null; }), row('Net profit margin %', d => d.sales ? d.pat / d.sales * 100 : null)]);
  const otherCA = d => d.ca - nz(d.cashEq) - nz(d.receivables) - nz(d.inventory), otherCL = d => d.cl - nz(d.stDebt) - nz(d.payables), otherNCA = d => d.ta - d.ca - nz(d.nfa) - nz(d.intangibles);
  const III = hdr('FORM III — Analysis of balance sheet').concat([[B('CURRENT LIABILITIES')], row('Short-term bank borrowings', d => d.stDebt), row('Trade payables', d => d.payables), row('Other current liabilities', otherCL), row('Total current liabilities', d => d.cl, 1), [B('TERM LIABILITIES')], row('Long-term debt', d => d.ltDebt), row('Other non-current liabilities', d => d.ncl - nz(d.ltDebt)), row('Total outside liabilities (TOL)', d => d.tol, 1), [B('NET WORTH')], row('Shareholders’ funds', d => d.sf), row('Total liabilities', d => d.tl, 1), [B('CURRENT ASSETS')], row('Cash and bank', d => d.cashEq), row('Trade receivables', d => d.receivables), row('Inventory', d => d.inventory), row('Other current assets', otherCA), row('Total current assets', d => d.ca, 1), [B('NON-CURRENT ASSETS')], row('Net fixed assets', d => d.nfa), row('Intangible assets', d => d.intangibles), row('Other non-current assets', otherNCA), row('Total assets', d => d.ta, 1), [B('KEY INDICATORS')], row('Net working capital', d => d.ca - d.cl, 1), row('Current ratio', d => d.ca / d.cl), row('TOL / TNW', d => d.tnw > 0 ? d.tol / d.tnw : null), row('Debt / equity', d => d.sf > 0 ? d.debt / d.sf : null)]);
  const months = (v, base) => base ? v / base * 12 : null;
  const IV = hdr('FORM IV — Comparative statement of current assets and current liabilities').concat([row('Inventory', d => d.inventory), row('  holding in months of cost of sales', d => months(d.inventory, d.cogs)), row('Trade receivables', d => d.receivables), row('  holding in months of sales', d => months(d.receivables, d.sales)), row('Cash and bank', d => d.cashEq), row('Other current assets', otherCA), row('Total current assets', d => d.ca, 1), row('Trade payables', d => d.payables), row('  holding in months of cost of sales / purchases', d => months(d.payables, d.cogs)), row('Short-term bank borrowings', d => d.stDebt), row('Other current liabilities', otherCL), row('Total current liabilities', d => d.cl, 1), row('Net working capital', d => d.ca - d.cl, 1)]);
  const mp = FI.mpbf(A, {}); const mrow = (l, f, b) => [b ? B(l) : l].concat(mp.map(r => r.na ? '' : (f(r) === null ? '' : Math.round(f(r) * 100) / 100)));
  const V = hdr('FORM V — Maximum Permissible Bank Finance (Tandon Committee)').concat([mrow('Total current assets (CA)', r => r.ca), mrow('Current liabilities other than bank borrowings (OCL)', r => r.ocl), mrow('Actual bank borrowings (short term)', r => r.bank), [B('METHOD I — borrower contributes 25% of working capital gap')], mrow('Working capital gap = CA − OCL', r => r.wcg), mrow('MPBF = 75% of gap', r => r.m1, 1), mrow('Excess (+) / shortfall (−) of actual bank borrowing', r => r.excess.m1), [B('METHOD II — borrower contributes 25% of current assets')], mrow('MPBF = 75% of CA − OCL', r => r.m2, 1), mrow('Excess (+) / shortfall (−) of actual bank borrowing', r => r.excess.m2), [B('METHOD III — core current assets funded from long-term sources (none assumed)')], mrow('MPBF = 75% of (CA − core CA) − OCL', r => r.m3, 1), [B('TURNOVER METHOD (Nayak) — 25% of turnover requirement, 5% margin')], mrow('Turnover', r => r.turnover), mrow('Bank finance = 20% of turnover', r => r.nayak, 1), [['Negative results are shown as nil in practice; the figures above are the arithmetic. Core current assets are assumed nil unless entered in the app.']]]);
  const VI = hdr('FORM VI — Funds flow statement (derived from balance-sheet movements)'); ys.slice(1).forEach((k, i) => { }); const ff = [['Cash accrual (PAT + depreciation)', (d, p) => nz(d.pat) + nz(d.dep)], ['Increase in share capital', (d, p) => nz((d.b || {}).shareCapital) - nz((p.b || {}).shareCapital)], ['Other changes in net worth (reserves other than retained profit)', (d, p) => (d.sf - p.sf) - (nz((d.b || {}).shareCapital) - nz((p.b || {}).shareCapital)) - (nz(d.pat) - nz(d.dividends))], ['Net increase / (decrease) in long-term debt', (d, p) => nz(d.ltDebt) - nz(p.ltDebt)], ['Net increase / (decrease) in other non-current liabilities', (d, p) => (d.ncl - nz(d.ltDebt)) - (p.ncl - nz(p.ltDebt))], ['Dividends paid (use)', (d, p) => -nz(d.dividends)], ['Increase in fixed assets incl. intangibles, gross of depreciation (use)', (d, p) => -((nz(d.nfa) + nz(d.intangibles)) - (nz(p.nfa) + nz(p.intangibles)) + nz(d.dep))], ['Increase in other non-current assets (use)', (d, p) => -(otherNCA(d) - otherNCA(p))]];
  const flows = (d, p) => ff.map(r => r[1](d, p)); const flowRows = ff.map((r, j) => [r[0]].concat(ys.map((k, i) => i === 0 ? '' : Math.round(flows(D(k), D(ys[i - 1]))[j] * 100) / 100)));
  const VIx = VI.concat(flowRows, [[B('Net surplus / (deficit) = increase / (decrease) in net working capital (derived)')].concat(ys.map((k, i) => i === 0 ? '' : Math.round(flows(D(k), D(ys[i - 1])).reduce((a, b) => a + b, 0) * 100) / 100))], [[B('Actual change in net working capital (check)')].concat(ys.map((k, i) => i === 0 ? '' : Math.round(((D(k).ca - D(k).cl) - (D(ys[i - 1]).ca - D(ys[i - 1]).cl)) * 100) / 100))]);
  const W = [62].concat(ys.map(() => 16)); const note = [[{ v: 'Generated by FINANCIAL INTELLIGENCE 360° from historical statements for ' + A.co.name + '. CMA forms are indicative working papers; projections, limits and security details required by your bank’s CMA format are not included.', b: 0 }]];
  return [{ name: 'Form II Operating', rows: II.concat([[''], note[0]]), widths: W }, { name: 'Form III Balance Sheet', rows: III, widths: W }, { name: 'Form IV Current assets', rows: IV, widths: W }, { name: 'Form V MPBF', rows: V, widths: W }, { name: 'Form VI Funds flow', rows: VIx, widths: W }];
};

/* ---------------------------------------------------------- PROJECTIONS */
FI.projDefaults = function (A) {
  const d = A.D[A.cur], pk = A.prevKey, p = pk ? A.D[pk] : null; const g = p && p.sales ? (d.sales / p.sales - 1) * 100 : 10;
  const sup = (d.s || {}) ; const taxRate = d.pbt > 0 && d.tax > 0 ? Math.min(40, d.tax / d.pbt * 100) : 25;
  return { years: 5, growth: Math.round(Math.max(0, Math.min(25, g)) * 10) / 10, gpm: d.sales ? Math.round(d.gp / d.sales * 1000) / 10 : 0, opexPct: d.sales ? Math.round(d.opex / d.sales * 1000) / 10 : 0, depRate: d.nfa > 0 && d.dep ? Math.round(d.dep / d.nfa * 1000) / 10 : 10, capex: 0, taxRate: Math.round(taxRate * 10) / 10, rateTerm: d.debt > 0 && d.finance ? Math.round(d.finance / d.debt * 1000) / 10 : 10, wcDebt: nz(d.stDebt), existBal: nz(d.ltDebt), existRepay: nz(num(sup.principalRepay)) || (nz(d.ltDebt) / 5), newLoan: 0, newRate: 10, tenor: 5, moratorium: 1, payout: d.pat > 0 ? Math.round(nz(d.dividends) / d.pat * 100) : 0 };
};
FI.project = function (A, a, shock) {
  shock = shock || {}; const d = A.D[A.cur]; const N = Math.max(1, Math.min(10, Math.round(a.years || 5))); const out = []; let sales = nz(d.sales), nfa = nz(d.nfa), exist = nz(a.existBal), nl = 0;
  for (let t = 1; t <= N; t++) {
    const gr = Array.isArray(a.growthArr) ? nz(a.growthArr[t - 1]) : nz(a.growth); sales = sales * (1 + gr / 100);
    const s = sales * (1 - nz(shock.salesPct) / 100); const gpm = (nz(a.gpm) + nz(shock.gpmPts)) / 100; const gp = s * gpm, opex = s * nz(a.opexPct) / 100, ebitda = gp - opex;
    const dep = nfa * nz(a.depRate) / 100; const capex = Array.isArray(a.capexArr) ? nz(a.capexArr[t - 1]) : (t === 1 ? nz(a.capex) : 0); nfa = nfa + capex - dep;
    const drawn = t === 1 ? nz(a.newLoan) : 0; const newOpen = t === 1 ? drawn : nl; const existOpen = exist;
    const repExist = Math.min(existOpen, nz(a.existRepay)); let repNew = 0; const sched = Math.max(1, nz(a.tenor) - nz(a.moratorium)); if (a.newLoan > 0 && t > nz(a.moratorium) && t <= nz(a.tenor)) repNew = Math.min(newOpen, a.newLoan / sched);
    const intTerm = existOpen * (nz(a.rateTerm) + nz(shock.rateAdd)) / 100 + newOpen * (nz(a.newRate) + nz(shock.rateAdd)) / 100; const intWC = nz(a.wcDebt) * (nz(a.rateTerm) + nz(shock.rateAdd)) / 100;
    const pbt = ebitda - dep - intTerm - intWC; const tax = Math.max(0, pbt * nz(a.taxRate) / 100), pat = pbt - tax; const div_ = Math.max(0, pat) * nz(a.payout) / 100;
    const prin = repExist + repNew, service = intTerm + prin; const dscr = service > 0 ? (pat + dep + intTerm) / service : null; const icr = (intTerm + intWC) > 0 ? (ebitda - dep) / (intTerm + intWC) : null;
    const fixed = opex + dep + intTerm + intWC; const be = gpm > 0 ? fixed / gpm : null;
    exist = existOpen - repExist; nl = newOpen - repNew;
    out.push({ t, sales: s, gp, opex, ebitda, dep, capex, intTerm, intWC, pbt, tax, pat, cashAccrual: pat + dep, principal: prin, service, dscr, icr, closeTerm: exist + nl, beSales: be, mos: be !== null && s > 0 ? (s - be) / s * 100 : null, dividend: div_, retained: pat - div_ });
  }
  const ds = out.map(r => r.dscr).filter(x => x !== null); return { rows: out, avgDscr: ds.length ? ds.reduce((x, y) => x + y, 0) / ds.length : null, minDscr: ds.length ? Math.min.apply(null, ds) : null };
};
FI.stressSet = [['Base case', {}], ['Sales 10% lower', { salesPct: 10 }], ['Gross margin 2 points lower', { gpmPts: -2 }], ['Interest rates 1 point higher', { rateAdd: 1 }], ['Combined: sales −10%, margin −2 pts, rates +1', { salesPct: 10, gpmPts: -2, rateAdd: 1 }]];

/* ------------------------------------------------- EARNINGS QUALITY */
FI.beneish = function (A) {
  if (FI.isFI(A.co)) return { applicable: false, reason: 'Not applied to banks and financial companies.' };
  const c = A.D[A.cur], p = A.prevKey ? A.D[A.prevKey] : null; if (!p || !c.hasBS || !p.hasBS || !c.hasPL || !p.hasPL) return { applicable: false, reason: 'Needs two consecutive years with balance sheet and profit and loss.' };
  const sga = d => nz(d.p && d.p.admin) + nz(d.p && d.p.selling); const notes = [];
  const gm = d => d.sales ? (d.sales - d.cogs) / d.sales : null; const aq = d => d.ta ? 1 - (d.ca + nz(d.nfa)) / d.ta : null; const lv = d => d.ta ? (d.cl + nz(d.ltDebt)) / d.ta : null; const dp = d => (nz(d.dep) + nz(d.nfa)) ? nz(d.dep) / (nz(d.dep) + nz(d.nfa)) : null;
  let tata = null; if (c.cfo !== null && c.cfo !== undefined && c.ta) tata = (nz(c.pat) - c.cfo) / c.ta; else { notes.push('Operating cash flow not entered: total accruals estimated from working-capital movements.'); const dca = c.ca - p.ca, dcash = nz(c.cashEq) - nz(p.cashEq), dcl = c.cl - p.cl, dstd = nz(c.stDebt) - nz(p.stDebt); tata = c.ta ? (dca - dcash - (dcl - dstd) - nz(c.dep)) / c.ta : null; }
  let sgai = (sga(p) && c.sales && p.sales) ? div(sga(c) / c.sales, sga(p) / p.sales) : null; if (sgai === null) { sgai = 1; notes.push('Selling/administrative expenses not available: SGAI taken as neutral (1.0).'); }
  let aqi = div(aq(c), aq(p)); if (aq(c) === 0 && aq(p) === 0) { aqi = 1; notes.push('No assets other than current assets and net fixed assets in either year: AQI taken as neutral (1.0).'); }
  const V = [['DSRI', 'Days sales in receivables index', div(div(c.receivables, c.sales), div(p.receivables, p.sales)), 0.920], ['GMI', 'Gross margin index', div(gm(p), gm(c)), 0.528], ['AQI', 'Asset quality index', aqi, 0.404], ['SGI', 'Sales growth index', div(c.sales, p.sales), 0.892], ['DEPI', 'Depreciation index', div(dp(p), dp(c)), 0.115], ['SGAI', 'SG&A expense index', sgai, -0.172], ['TATA', 'Total accruals to total assets', tata, 4.679], ['LVGI', 'Leverage index', div(lv(c), lv(p)), -0.327]];
  if (V.some(v => v[2] === null)) return { applicable: false, reason: 'Not enough data: ' + V.filter(v => v[2] === null).map(v => v[0]).join(', ') + ' could not be calculated.' };
  const m = -4.84 + V.reduce((s, v) => s + v[2] * v[3], 0); const read = { DSRI: v => v > 1.1 ? 'receivables growing faster than sales' : 'in line', GMI: v => v > 1.05 ? 'gross margin deteriorating' : 'stable', AQI: v => v > 1.1 ? 'rising non-productive assets' : 'stable', SGI: v => v > 1.3 ? 'very rapid growth (pressure to sustain)' : 'moderate', DEPI: v => v > 1.1 ? 'depreciation slowing' : 'stable', SGAI: v => v > 1.1 ? 'overheads rising faster than sales' : 'stable', TATA: v => v > 0.03 ? 'profit not backed by cash' : 'low accruals', LVGI: v => v > 1.1 ? 'leverage increasing' : 'stable' };
  return { applicable: true, m, zone: m > -1.78 ? 'Higher-than-usual manipulation indicators' : 'Lower manipulation indicators', threshold: -1.78, vars: V.map(v => ({ id: v[0], name: v[1], value: v[2], coef: v[3], reading: read[v[0]](v[2]) })), notes, limit: 'The Beneish M-score is a statistical screen developed on listed US manufacturers. A high score is a reason to examine the accounts more closely, not evidence of manipulation; a low score is not assurance.' };
};
FI.eqIndicators = function (A) {
  const out = [], c = A.D[A.cur], p = A.prevKey ? A.D[A.prevKey] : null; const add = (name, value, st, why) => out.push({ name, value, st, why });
  if (p) {
    const sg = div(c.sales, p.sales), rg = div(c.receivables, p.receivables), ig = div(c.inventory, p.inventory), cg = div(c.cogs, p.cogs), pg = div(c.payables, p.payables);
    if (sg !== null && rg !== null) add('Receivables growth vs sales growth', (rg - 1) * 100 + '% vs ' + (sg - 1) * 100 + '%', rg - sg > 0.10 ? 'adverse' : rg - sg > 0.03 ? 'watch' : 'ok', 'Receivables growing much faster than sales can indicate aggressive revenue recognition or weakening collections.');
    if (ig !== null && cg !== null) add('Inventory growth vs cost-of-sales growth', (ig - 1) * 100 + '% vs ' + (cg - 1) * 100 + '%', ig - cg > 0.15 ? 'adverse' : ig - cg > 0.05 ? 'watch' : 'ok', 'Stock building faster than sales may mean slow-moving or overvalued stock.');
    if (pg !== null && cg !== null) add('Payables growth vs cost-of-sales growth', (pg - 1) * 100 + '% vs ' + (cg - 1) * 100 + '%', pg - cg > 0.20 ? 'watch' : 'ok', 'Stretching suppliers can flatter cash flow temporarily.');
    const di = div(nz(p.dep), nz(p.nfa)), dc = div(nz(c.dep), nz(c.nfa)); if (di && dc) add('Depreciation rate on net fixed assets', (di * 100).toFixed(1) + '% → ' + (dc * 100).toFixed(1) + '%', dc < di * 0.8 ? 'watch' : 'ok', 'A falling charge without disposals can inflate profit.');
  }
  if (c.cfo !== null && c.cfo !== undefined && c.pat > 0) { const r = c.cfo / c.pat; add('Operating cash flow ÷ profit after tax', r.toFixed(2) + ' times', r < 0.5 ? 'adverse' : r < 0.8 ? 'watch' : 'ok', 'Persistently low cash conversion means profit is not turning into cash.'); }
  if (c.pbt > 0) { const sh = nz(c.otherIncome) / c.pbt * 100; add('Other income as % of profit before tax', sh.toFixed(1) + '%', sh > 40 ? 'adverse' : sh > 20 ? 'watch' : 'ok', 'Profit depending on non-core income is less repeatable.'); const et = nz(c.tax) / c.pbt * 100; add('Effective tax rate', et.toFixed(1) + '%', et < 5 && c.pbt > 0 ? 'watch' : 'ok', 'Very low effective tax may indicate brought-forward losses or deferred tax effects — check notes.'); }
  if (c.debt > 0 && c.finance !== null && c.finance !== undefined) { const ir = c.finance / c.debt * 100; add('Implied interest rate (finance cost ÷ debt)', ir.toFixed(1) + '%', ir < 4 ? 'watch' : 'ok', 'An implied rate far below market suggests debt is under-reported or interest is capitalised.'); }
  if (c.pat !== null && c.pat !== undefined && c.sales) { const gp = c.gp / c.sales; add('Gross margin', (gp * 100).toFixed(1) + '%', 'ok', 'Shown for reference; compare with trend.'); }
  return out;
};

/* ------------------------------------------------------------ COVENANTS */
FI.covEval = function (A, covs) {
  return (covs || []).map(cv => { const cells = A.showKeys.map(k => { const r = (A.R[k] || {})[cv.ratio]; if (!r || r.st !== 'OK') return { k, st: 'na' }; const v = r.v; const ok = cv.op === '>=' ? v >= cv.value : v <= cv.value; const head = cv.value !== 0 ? (cv.op === '>=' ? (v - cv.value) / Math.abs(cv.value) : (cv.value - v) / Math.abs(cv.value)) * 100 : null; return { k, v, st: ok ? 'met' : 'breach', head }; }); return Object.assign({}, cv, { cells, now: cells[cells.length - 1] }); });
};
/* --------------------------------------------------------------- AUDIT */
FI.AUDIT_ITEMS = [['qualified', 'Auditor’s report is qualified / adverse / disclaimer of opinion', 'critical'], ['going', 'Material uncertainty related to going concern', 'critical'], ['emphasis', 'Emphasis of matter paragraph', 'medium'], ['caro', 'CARO — adverse remark (e.g. default in repayment, diversion of funds, statutory dues overdue)', 'high'], ['statdues', 'Statutory dues (GST, TDS, PF/ESI) delayed or disputed', 'high'], ['related', 'Material related-party transactions / loans to directors', 'medium'], ['policy', 'Change in accounting policy or prior-period adjustment', 'medium'], ['litig', 'Significant litigation or tax disputes', 'medium'], ['intern', 'Weakness in internal financial controls reported', 'high'], ['auditorChg', 'Change of statutory auditor / resignation during the year', 'medium'], ['unaudited', 'Statements are provisional / unaudited', 'medium']];
FI.auditFlags = function (co, A) {
  const k = A.cur, an = (co.auditNotes || {})[k]; if (!an) return []; const f = [];
  FI.AUDIT_ITEMS.forEach(it => { if (an.items && an.items[it[0]]) f.push({ sev: it[2], title: 'Audit/notes: ' + it[1], detail: an.notes && an.notes[it[0]] ? an.notes[it[0]] : 'Recorded by the user from the auditor’s report or notes to accounts.', id: 'AUD_' + it[0] }); });
  const d = A.D[A.cur]; if (an.contingent > 0 && d.tnw > 0) { const r = an.contingent / d.tnw * 100; if (r > 25) f.push({ sev: r > 50 ? 'high' : 'medium', title: 'Contingent liabilities are ' + r.toFixed(0) + '% of tangible net worth', detail: 'Not included in debt ratios; a crystallisation would hit net worth.', id: 'AUD_CONT' }); }
  return f;
};
const _an = FI.analyse; FI.analyse = function (co, key, S) { const A = _an.apply(this, arguments); try { const af = FI.auditFlags(co, A); if (af.length) { A.flags = A.flags.concat(af); const o = { critical: 0, high: 1, medium: 2, info: 3 }; A.flags.sort((x, y) => (o[x.sev] === undefined ? 4 : o[x.sev]) - (o[y.sev] === undefined ? 4 : o[y.sev])); } } catch (e) { } return A; };

/* ---------------------------------------------------------------- PEERS */
FI.peerStats = function (target, peers, S, ids) {
  const all = [target].concat(peers).map(c => { const A = FI.analyse(c, null, S); return { c, A }; }); const out = [];
  (ids || FI.ORDER.filter(id => FI.DEFS[id].cat !== 'I' && FI.DEFS[id].cat !== 'F' && FI.DEFS[id].u !== 'amt')).forEach(id => { const d = FI.DEFS[id]; const vals = all.map(x => { const r = x.A.R[x.A.cur][id]; return r && r.st === 'OK' ? r.v : null; }); const pv = vals.slice(1).filter(v => v !== null).sort((a, b) => a - b); if (!pv.length) return; const med = pv.length % 2 ? pv[(pv.length - 1) / 2] : (pv[pv.length / 2 - 1] + pv[pv.length / 2]) / 2; const tv = vals[0]; let rank = null, n = pv.length + (tv !== null ? 1 : 0); if (tv !== null) { const better = d.dir === 'lo' ? pv.filter(v => v < tv).length : d.dir === 'hi' ? pv.filter(v => v > tv).length : null; rank = better === null ? null : better + 1; } out.push({ id, name: d.n, target: tv, median: med, n: pv.length, rank, of: n, dir: d.dir, vals }); });
  return { rows: out, names: all.map(x => x.c.name) };
};
/* ---------------------------------------------------- LEDGER CLASSIFY */
FI.headNature = function (stmt, key) {
  const sc = FI.SCHEMA[stmt]; for (const g of sc) { if (g[1].some(f => f[0] === key)) { const t = g[0]; if (stmt === 'bs') return /^Assets/.test(t) ? 'asset' : 'liab'; if (key === 'closingInv' || /^Income/.test(t)) return 'income'; return 'expense'; } } return null;
};
})(typeof window !== 'undefined' ? window : globalThis);
