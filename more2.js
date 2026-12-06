const FI = require('../src/engine.js'); require('../src/engine-ext.js'); require('../src/engine-ext2.js'); require('../src/rules.js'); require('../src/samples.js');
const S = JSON.parse(JSON.stringify(FI.DEFAULT_SETTINGS)); let fails = 0; const T = (n, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (d !== undefined && d !== '' ? ' — ' + String(d).slice(0, 200) : '')); };
const near = (a, b, t) => a !== null && a !== undefined && Math.abs(a - b) <= (t || 0.01) * Math.max(1, Math.abs(b));
const y25 = { bs: { shareCapital: 100, reserves: 260, ltBorrowings: 120, stBorrowings: 70, tradePayables: 90, otherCL: 12, otherTangible: 320, inventoryTotal: 140, tradeReceivables: 100, bankBalances: 92 }, pl: { revenue: 1000, openingInv: 120, purchases: 560, closingInv: 140, employee: 100, admin: 50, selling: 30, depreciation: 40, financeCosts: 20, otherIncome: 10, tax: 57.5 }, cf: {}, sup: {} };
const co = { id: 't', name: 'Hand Co', industry: 'Manufacturing', unit: 'lakhs', basis: 'Standalone', years: { 2025: y25 }, customHeads: [], cfCustom: [], plCustom: [] };
const A = FI.analyse(co, '2025', S); const D = A.D['2025']; console.log('TA', D.ta, 'TL', D.tl);
const a = { years: 2, growth: 10, gpm: 30, opexPct: 20, depRate: 10, capex: 0, taxRate: 25, rateTerm: 10, wcDebt: 70, existBal: 120, existRepay: 30, newLoan: 0, newRate: 10, tenor: 5, moratorium: 1, payout: 0 };
const pb = FI.projectBS(A, a); const r1 = pb.rows[0];
// hand: COGS0 = 1000-?; days from base. y1 sales 1100, gp 330 cogs 770; cogs0 = D.cogs
const c0 = D.cogs, recD = 100 / 1000 * 365, invD = 140 / c0 * 365, payD = 90 / c0 * 365;
const rec1 = 1100 * recD / 365, inv1 = 770 * invD / 365, pay1 = 770 * payD / 365;
T('Projected receivables = sales × days / 365', near(r1.rec, rec1), r1.rec + ' vs ' + rec1);
const cash1 = 92 + 44.25 + 32 - (rec1 - 100) - (inv1 - 140) + (pay1 - 90) - 30;
T('Projected cash from cash-flow identity', near(r1.cash, cash1, 0.001), r1.cash + ' vs ' + cash1);
T('Projected balance sheet balances (opening balances) in every year', pb.rows.every(r => Math.abs(r.diff) < 0.01), pb.rows.map(r => r.diff.toFixed(4)));
T('Equity rolls forward by PAT', near(r1.eq, 360 + 44.25));
const stress = FI.projectBS(A, Object.assign({}, a, { capex: 5000 })); T('Funding gap flagged when capex exceeds cash', stress.rows[0].gap === true);
// Bank statement
const rows = [['Statement'], ['Txn Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.', 'Closing Balance'], ['01/04/2024', 'NEFT from X', '', '500,000.00', '-100000'], ['05/04/2024', 'CHQ RETURN unpaid insufficient funds', '10,000', '', '-110000'], ['2024-05-02', 'Cash deposit CDM', '', 200000, '-90000'], ['03-May-2024', 'RTGS to Y', '700000', '', '-790000'], ['45414', 'NEFT', '', '100000', '-690000']];
const p = FI.parseBankRows(rows); T('Bank: header found, 5 txns, mixed date formats', !p.error && p.tx.length === 5 && p.tx[4].d.getUTCFullYear() === 2024, p.error || p.tx.map(t => t.d.toISOString().slice(0, 10)));
const b = FI.bankAnalyse(p.tx, { limit: 1000000, od: 'neg' }); T('Bank: credits 800,000 and debits 710,000', b.credits === 800000 && b.debits === 710000, b.credits + '/' + b.debits);
T('Bank: 1 cheque return detected', b.returns === 1); T('Bank: cash share = 200000/800000 = 25%', near(b.cashShare, 25));
T('Bank: April avg OD = mean(100000,110000)=105000; utilisation computed', b.util !== null && b.months[0].k === '2024-04' && near(b.months[0].avg, -105000), b.util);
T('Bank: no header -> clear error', !!FI.parseBankRows([['a', 'b']]).error);
// GST
const gr = FI.gstRecon(A, { turnover: 1250, purchases: 700 }, null); T('GST vs books: +25% flagged adverse', near(gr[0].pct, 25) && gr[0].st === 'adverse', gr[0].pct);
const gr2 = FI.gstRecon(A, { turnover: 1050 }, { monthsCount: 12, credits: 80000000 }); T('Bank credits converted to lakhs (8 crore = 800 lakh): -20% vs books', near(gr2[1].a, 800) && near(gr2[1].pct, -20), JSON.stringify(gr2.map(x => x.pct)));
// Sanctions & security
const today = new Date(2026, 11, 6); T('Due status: past date = overdue; 20 days = due30; 60 = due90', FI.dueStatus('2026-12-01', today).st === 'overdue' && FI.dueStatus('2026-12-26', today).st === 'due30' && FI.dueStatus('2027-02-04', today).st === 'due90');
const c2 = { sanctions: [{ limit: 300 }, { limit: 200 }], security: [{ kind: 'primary', value: 400, margin: 25 }, { kind: 'collateral', value: 500, margin: 40 }] }; const sc = FI.security(c2);
T('Security: exposure 500; primary 300 → 0.6x; collateral 300 → 0.6x; total 1.2x', sc.exposure === 500 && near(sc.primaryCover, 0.6) && near(sc.collateralCover, 0.6) && near(sc.totalCover, 1.2), JSON.stringify(sc));
// Group
const g1 = JSON.parse(JSON.stringify(co)), g2 = JSON.parse(JSON.stringify(co)); g2.unit = 'crores'; g2.name = 'B'; Object.keys(g2.years['2025'].bs).forEach(k => g2.years['2025'].bs[k] /= 100); Object.keys(g2.years['2025'].pl).forEach(k => g2.years['2025'].pl[k] /= 100);
const gc = FI.consolidate([g1, g2], 'G'); T('Group: crore company converted to lakhs and added (sales 2000)', near(gc.co.years['2025'].pl.revenue, 2000) && near(gc.co.years['2025'].bs.shareCapital, 200), gc.co.years['2025'].pl.revenue);
const GA = FI.analyse(gc.co, '2025', S); T('Group analysis runs; total assets double', near(GA.D['2025'].ta, 1304), GA.D['2025'].ta);
console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
