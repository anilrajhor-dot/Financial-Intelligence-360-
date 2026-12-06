const FI = require('../src/engine.js'); require('../src/engine-ext.js'); require('../src/rules.js'); require('../src/samples.js');
const S = JSON.parse(JSON.stringify(FI.DEFAULT_SETTINGS)); let fails = 0; const T = (n, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (d !== undefined ? ' — ' + String(d).slice(0, 200) : '')); };
const near = (a, b, t) => a !== null && a !== undefined && Math.abs(a - b) <= (t || 0.01) * Math.max(1, Math.abs(b));
const mk = (y24, y25) => ({ id: 't', name: 'Hand Co', industry: 'Manufacturing', unit: 'lakhs', basis: 'Standalone', years: { 2024: y24, 2025: y25 }, customHeads: [], cfCustom: [], plCustom: [] });
const y25 = { bs: { shareCapital: 100, reserves: 260, ltBorrowings: 120, stBorrowings: 70, tradePayables: 90, otherCL: 12, otherTangible: 320, inventoryTotal: 140, tradeReceivables: 100, bankBalances: 92 }, pl: { revenue: 1000, openingInv: 120, purchases: 560, closingInv: 140, employee: 100, admin: 50, selling: 30, depreciation: 40, financeCosts: 20, otherIncome: 10, tax: 57.5 }, cf: {}, sup: {} };
const y24 = { bs: { shareCapital: 100, reserves: 200, ltBorrowings: 150, stBorrowings: 60, tradePayables: 80, otherCL: 10, otherTangible: 300, inventoryTotal: 120, tradeReceivables: 90, bankBalances: 90 }, pl: { revenue: 900, openingInv: 100, purchases: 520, closingInv: 120, employee: 90, admin: 45, selling: 28, depreciation: 38, financeCosts: 22, otherIncome: 8, tax: 45 }, cf: {}, sup: {} };
const co = mk(y24, y25); const A = FI.analyse(co, '2025', S); const D = A.D['2025'];
console.log('CA', D.ca, 'CL', D.cl, 'TA', D.ta, 'sales', D.sales);
// MPBF (hand): CA 332, OCL = 172-70 = 102 ; gap 230 ; M1 .75*230 ; M2 .75*332-102 ; Nayak .2*1000
const mp = FI.mpbf(A, {}).slice(-1)[0];
T('MPBF Method I = 172.5', near(mp.m1, 172.5), mp.m1); T('MPBF Method II = 147', near(mp.m2, 147), mp.m2); T('Nayak = 200', near(mp.nayak, 200), mp.nayak);
T('MPBF Method III with core CA 40 = 0.75*(332-40)-102 = 117', near(FI.mpbf(A, { core: 40 }).slice(-1)[0].m3, 117), FI.mpbf(A, { core: 40 }).slice(-1)[0].m3);
T('Nayak uses projected turnover when given (1200 -> 240)', near(FI.mpbf(A, { turnover: 1200 }).slice(-1)[0].nayak, 240));
// Projection hand calc (year 1)
const a = { years: 3, growth: 10, gpm: 30, opexPct: 20, depRate: 10, capex: 0, taxRate: 25, rateTerm: 10, wcDebt: 70, existBal: 120, existRepay: 30, newLoan: 0, newRate: 10, tenor: 5, moratorium: 1, payout: 0 };
const p = FI.project(A, a).rows[0];
T('Projection y1 sales 1100', near(p.sales, 1100)); T('Projection y1 EBITDA 110', near(p.ebitda, 110)); T('Projection y1 dep = 10% x 320 = 32', near(p.dep, 32)); T('Projection y1 PBT = 110-32-12-7 = 59', near(p.pbt, 59), p.pbt); T('Projection y1 PAT 44.25', near(p.pat, 44.25));
T('Projection y1 DSCR = (44.25+32+12)/(12+30) = 2.1012', near(p.dscr, 88.25 / 42, 0.001), p.dscr);
T('Break-even y1 = (220+32+12+7)/0.30 = 903.33', near(p.beSales, 271 / 0.3, 0.001), p.beSales);
const pr = FI.project(A, Object.assign({}, a, { newLoan: 100, tenor: 3, moratorium: 1 })); T('New loan 100, tenor 3, moratorium 1: repays 50 in years 2 and 3', near(pr.rows[1].principal, 30 + 50) && near(pr.rows[2].principal, 30 + 50), pr.rows.map(r => r.principal));
const st = FI.project(A, a, { salesPct: 10 }).rows[0]; T('Stress sales -10%: y1 sales 990, EBITDA 99', near(st.sales, 990) && near(st.ebitda, 99));
const sr = FI.project(A, a, { rateAdd: 1 }).rows[0]; T('Stress rate +1: term interest 13.2', near(sr.intTerm, 13.2), sr.intTerm);
// Beneish: recompute independent pieces
const b = FI.beneish(A); T('Beneish applicable', b.applicable, b.reason);
const v = {}; b.vars.forEach(x => v[x.id] = x.value); const c = A.D['2025'], q = A.D['2024'];
T('DSRI = (100/1000)/(90/900) = 1.0', near(v.DSRI, 1.0), v.DSRI); T('SGI = 1000/900', near(v.SGI, 1000 / 900)); T('LVGI formula', near(v.LVGI, ((c.cl + c.ltDebt) / c.ta) / ((q.cl + q.ltDebt) / q.ta)));
T('M-score equals −4.84 + Σ coef × value', near(b.m, -4.84 + b.vars.reduce((s, x) => s + x.coef * x.value, 0), 0.0001), b.m);
T('Beneish not applied to bank mode', (() => { const c2 = JSON.parse(JSON.stringify(co)); c2.fiMode = 'nbfc'; c2.industry = 'Financial Services'; const A2 = FI.analyse(c2, '2025', S); return FI.isFI(c2) ? !FI.beneish(A2).applicable : true; })());
// Covenants
const ev = FI.covEval(A, [{ ratio: 'CR', op: '>=', value: 1.33 }, { ratio: 'CR', op: '<=', value: 1.5 }]); T('Covenant CR>=1.33 met, CR<=1.5 breached', ev[0].now.st === 'met' && ev[1].now.st === 'breach', ev.map(e => e.now.st));
// Audit flags
const co2 = JSON.parse(JSON.stringify(co)); co2.auditNotes = { 2025: { items: { going: true }, notes: {}, contingent: 400 } }; const A2 = FI.analyse(co2, '2025', S);
T('Audit going-concern note adds a critical flag', A2.flags.some(f => f.id === 'AUD_going' && f.sev === 'critical')); T('Contingent liabilities > 50% of TNW flagged', A2.flags.some(f => f.id === 'AUD_CONT'), c.tnw);
T('No audit flags when nothing recorded', !A.flags.some(f => /^AUD/.test(f.id || '')));
// CMA workbook structure + funds-flow check
const cma = FI.cma(A); T('CMA has 5 sheets', cma.length === 5, cma.map(s => s.name));
const ff = cma[4].rows; const net = ff[ff.length - 2], chk = ff[ff.length - 1]; const last = net.length - 1; T('Funds-flow derived surplus equals actual change in NWC (check row)', near(+net[last], +chk[last], 0.01), net[last] + ' vs ' + chk[last]);
// Peers
const smp = FI.makeSamples(); const ps = FI.peerStats(smp[0], smp.slice(1, 4), S); T('Peer stats produced with median', ps.rows.length > 20 && ps.rows.every(r => r.median !== null));
const r0 = ps.rows.find(r => r.id === 'CR'); const vals = r0.vals.slice(1).filter(x => x !== null).sort((x, y) => x - y); T('Peer median CR matches manual median', near(r0.median, vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2));
console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
