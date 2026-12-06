/* FINANCIAL INTELLIGENCE 360° — central calculation engine
 * One data model, one calculation path. Pure functions, no DOM. Works in browser and Node.
 * Year keys are the ENDING calendar year of the financial year (e.g. "2025" = FY 2024-25).
 */
(function (root) {
'use strict';
const FI = {};
FI.version = '1.2.0';

/* ------------------------------------------------------------------ helpers */
const num = v => (v === null || v === undefined || v === '' || typeof v === 'boolean') ? null : (isFinite(+v) ? +v : null);
const z = v => num(v) || 0;
const has = v => num(v) !== null;
FI.num = num; FI.has = has;
FI.UNIT_MULT = { rupees: 1, thousands: 1e3, lakhs: 1e5, crores: 1e7 };
FI.UNIT_LABEL = { rupees: 'Rs', thousands: 'Rs thousand', lakhs: 'Rs lakh', crores: 'Rs crore' };

FI.fmtN = function (v, dp) {
  if (v === null || v === undefined || !isFinite(v)) return '—';
  dp = dp === undefined ? 2 : dp;
  return (Math.round(v * Math.pow(10, dp)) / Math.pow(10, dp)).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
};
/* Indian digit grouping (12,34,567.89) or international */
FI.fmtAmt = function (v, dp, style) {
  if (v === null || v === undefined || !isFinite(v)) return '—';
  dp = dp === undefined ? 2 : dp;
  const neg = v < 0; let s = Math.abs(v).toFixed(dp); let [i, f] = s.split('.');
  if (style === 'intl') i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  else { const last = i.slice(-3), rest = i.slice(0, -3); i = (rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' : '') + last; }
  return (neg ? '-' : '') + i + (f ? '.' + f : '');
};

/* ------------------------------------------------------------ field schema */
FI.SCHEMA = {
  bs: [
    ['Assets — Non-current', [
      ['landBuildings', 'Land and buildings'], ['plantMachinery', 'Plant and machinery'], ['furnitureFixtures', 'Furniture and fixtures'],
      ['vehicles', 'Vehicles'], ['otherTangible', 'Other tangible assets'], ['intangibles', 'Intangible assets'],
      ['cwip', 'Capital work in progress'], ['investmentsNC', 'Investments (non-current)'], ['ltLoansAdv', 'Long-term loans and advances'],
      ['dta', 'Deferred tax assets'], ['otherNCA', 'Other non-current assets']]],
    ['Assets — Current', [
      ['rawMaterials', 'Raw materials'], ['wip', 'Work in progress'], ['finishedGoods', 'Finished goods'], ['stockInTrade', 'Stock-in-trade'],
      ['inventoryTotal', 'Inventories — total (use ONLY if components above are not available)'],
      ['tradeReceivables', 'Trade receivables'], ['cashInHand', 'Cash in hand'], ['bankBalances', 'Bank balances'],
      ['stInvestments', 'Short-term investments'], ['stLoansAdv', 'Short-term loans and advances'], ['prepaid', 'Prepaid expenses'], ['otherCA', 'Other current assets']]],
    ['Equity', [
      ['shareCapital', 'Share capital'], ['reserves', 'Reserves and surplus'], ['retainedEarnings', 'Retained earnings (P&L balance, if shown separately)'],
      ['sfReported', 'Shareholders’ funds — as reported (cross-check only, NOT added)', true]]],
    ['Liabilities — Non-current', [
      ['ltBorrowings', 'Long-term borrowings'], ['dtl', 'Deferred tax liabilities'], ['ltProvisions', 'Long-term provisions'], ['otherNCL', 'Other non-current liabilities']]],
    ['Liabilities — Current', [
      ['stBorrowings', 'Short-term borrowings'], ['currMatLTD', 'Current maturities of long-term debt'], ['tradePayables', 'Trade payables'],
      ['otherCL', 'Other current liabilities'], ['provisionsST', 'Provisions (short-term)']]]
  ],
  pl: [
    ['Income', [['revenue', 'Revenue from operations (Net Sales)'], ['otherOpIncome', 'Other operating income'], ['otherIncome', 'Other income (non-operating)']]],
    ['Cost of goods sold', [['openingInv', 'Opening inventory'], ['purchases', 'Purchases'], ['directExp', 'Direct expenses'], ['mfgExp', 'Manufacturing expenses'], ['closingInv', 'Closing inventory']]],
    ['Operating expenses', [['employee', 'Employee expenses'], ['admin', 'Administrative expenses'], ['selling', 'Selling and distribution expenses'], ['repairs', 'Repairs and maintenance'], ['powerFuel', 'Power and fuel']]],
    ['Non-cash and finance', [['depreciation', 'Depreciation'], ['amortisation', 'Amortisation'], ['financeCosts', 'Finance costs (total, includes interest)'],
      ['interestExpenses', 'of which: Interest expenses (memo, NOT added)', true], ['exceptional', 'Exceptional items — expense (+) / income (−)'], ['tax', 'Tax expense']]],
    ['Reported results & distribution', [['pbtReported', 'Profit before tax — as reported (cross-check)', true], ['patReported', 'Profit after tax — as reported (cross-check)', true], ['dividends', 'Dividends (equity, declared/paid for the year)']]]
  ],
  cf: [
    ['Summary', [['cfo', 'Cash flow from operating activities'], ['cfi', 'Cash flow from investing activities'], ['cff', 'Cash flow from financing activities'],
      ['openingCash', 'Opening cash balance'], ['closingCash', 'Closing cash balance']]],
    ['Components (analysis inputs)', [['wcChange', 'Changes in working capital (memo; increase in WC = negative)', true], ['interestPaid', 'Interest paid (memo)', true], ['taxPaid', 'Tax paid (memo)', true],
      ['capex', 'Capital expenditure (enter as positive outflow)'], ['loanProceeds', 'Loan proceeds'], ['loanRepayments', 'Loan repayments (positive outflow)'], ['dividendsPaid', 'Dividends paid (positive outflow)']]]
  ],
  sup: [
    ['Sales, purchases and balances (user-provided)', [
      ['creditSales', 'Credit sales'], ['cashSales', 'Cash sales'], ['creditPurchases', 'Credit purchases'], ['avgInventory', 'Average inventory'],
      ['avgReceivables', 'Average receivables'], ['avgPayables', 'Average payables'], ['grossBlock', 'Gross block'], ['netFixedAssets', 'Net fixed assets (override)'], ['capitalEmployed', 'Capital employed (override)']]],
    ['Debt and servicing (user-provided)', [
      ['totalDebt', 'Total debt (override of interest-bearing debt)'], ['stDebt', 'Short-term debt'], ['ltDebt', 'Long-term debt'],
      ['interestBearingOther', 'Other interest-bearing liabilities shown elsewhere (e.g. director loans in other liabilities)'],
      ['principalRepay', 'Annual principal repayments (term debt)'], ['interestTermDebt', 'Interest on term debt'], ['interestObligations', 'Annual interest obligations'],
      ['otherFixedCharges', 'Other fixed charges (lease rentals etc.)'], ['dscrAdjust', 'DSCR adjustments (net, +/−)'], ['prefCapital', 'Preference share capital (included in share capital)'], ['prefDividend', 'Preference dividend']]],
    ['Tax, market and equity (user-provided)', [
      ['taxRate', 'Tax rate (%)'], ['shares', 'Number of outstanding equity shares (actual number)'], ['wShares', 'Weighted average number of shares (actual number)'],
      ['marketPrice', 'Market share price (Rs)'], ['marketCap', 'Market capitalisation (in company unit)'], ['dps', 'Dividend per share (Rs)'],
      ['eligibleMarketable', 'Eligible marketable securities (for absolute liquid ratio)'], ['investmentIncome', 'Investment income (for ROI)']]],
    ['Cost behaviour (user-provided)', [['variableCosts', 'Variable costs (total)'], ['fixedCosts', 'Fixed costs (total)']]],
    ['Disclosures (user-provided, informational)', [
      ['contingent', 'Contingent liabilities'], ['relatedParty', 'Related-party balances (net receivable + / payable −)'], ['nonRecurringIncome', 'Non-recurring income (included in profit)'],
      ['nonRecurringExpense', 'Non-recurring expense (included in profit)'], ['msmePayables', 'Payables to MSME suppliers'], ['gstDue', 'GST / statutory dues outstanding']]],
    ['Banks / NBFC specialised inputs', [
      ['fi_advances', 'Gross advances / loan book'], ['fi_deposits', 'Total deposits'], ['fi_gnpa', 'Gross NPA'], ['fi_nnpa', 'Net NPA'], ['fi_nii', 'Net interest income'],
      ['fi_earningAssets', 'Average interest-earning assets'], ['fi_opex', 'Operating expenses (staff + other)'], ['fi_totalIncome', 'Total income'],
      ['fi_crar', 'Capital adequacy ratio (CRAR %) — as reported'], ['fi_provNPA', 'Provisions held against NPAs']]]
  ]
};
FI.fieldList = function (st) { const out = []; FI.SCHEMA[st].forEach(g => g[1].forEach(f => out.push({ k: f[0], l: f[1], memo: !!f[2], g: g[0], st }))); return out; };
FI.labelOf = function (k) { for (const st of ['bs', 'pl', 'cf', 'sup']) for (const g of FI.SCHEMA[st]) for (const f of g[1]) if (f[0] === k) return f[1]; return k; };

FI.INDUSTRIES = ['Manufacturing', 'Trading', 'Services', 'Infrastructure', 'Construction', 'Real Estate', 'Pharmaceuticals', 'Information Technology', 'Hospitality', 'Agriculture and Allied Activities', 'Financial Services', 'Other Industries'];

FI.DEFAULT_SETTINGS = {
  theme: 'light', numFmt: 'indian', lang: 'en', dscrMethod: 'standard', ebitIncludesOtherIncome: false, daysInYear: 365, tolerancePct: 0.5,
  preparedBy: '', designation: '', organisation: '',
  weights: {
    overall: { liq: 15, sol: 20, prof: 20, eff: 15, debt: 15, cash: 15 },
    banker: { liq: 20, sol: 25, prof: 10, eff: 5, debt: 25, cash: 15 },
    business: { liq: 15, sol: 10, prof: 25, eff: 30, debt: 0, cash: 20 },
    investor: { liq: 5, sol: 15, prof: 35, eff: 15, debt: 5, cash: 25 }
  },
  /* User-defined thresholds. Seeded with widely used rules of thumb; EDIT to suit. dir: hi = higher is better, lo = lower is better, range = hi with an upper "unusually high" alert */
  thresholds: {
    CR: { bad: 1.0, good: 1.33, high: 3.0 }, QR: { bad: 0.7, good: 1.0 }, ALR: { bad: 0.2, good: 0.5 }, CASHR: { bad: 0.1, good: 0.3 },
    DE: { bad: 3, good: 1.5 }, TD_TA: { bad: 0.6, good: 0.4 }, TOL_TNW: { bad: 4, good: 3 }, LTD_E: { bad: 2, good: 1 }, PROP: { bad: 0.25, good: 0.4 },
    GEAR: { bad: 2, good: 1 }, DEBT_CAP: { bad: 0.65, good: 0.5 }, DEBT_EBITDA: { bad: 5, good: 3 }, FINLEV: { bad: 5, good: 3 },
    NPM: { bad: 0 }, GPM: { bad: 0 }, OPM: { bad: 0 }, EBITDAM: { bad: 0 }, EBITM: { bad: 0 }, ROCE: { bad: 8, good: 12 }, ROE: { bad: 8, good: 12 }, ROA: { bad: 2, good: 5 }, RONW: { bad: 8, good: 12 },
    ICR: { bad: 1.5, good: 3 }, EBITDAICR: { bad: 2, good: 4 }, DSCR: { bad: 1.0, good: 1.5 }, FCCR: { bad: 1.0, good: 1.5 }, DEBT_OCF: { bad: 6, good: 3 },
    CFNP: { bad: 0.5, good: 1.0 }, CFADEQ: { bad: 0.8, good: 1.0 }, OCFR: { bad: 0.2, good: 0.4 }, OCFTA: { bad: 0, good: 0.08 }, CFM: { bad: 0 },
    GNPA: { bad: 5, good: 2 }, NNPA: { bad: 2, good: 1 }, CRAR: { bad: 12, good: 15 }, COST_INC: { bad: 65, good: 50 }
  },
  /* Banking reference standards — conventional lending norms, EDIT to your bank's policy. */
  banking: { CR: { min: 1.33 }, QR: { min: 1.0 }, TOL_TNW: { max: 3 }, DSCR: { min: 1.5 }, ICR: { min: 2 }, DE: { max: 2 } },
  /* industry[industryName][ratioId] = {value, source, period}  — EMPTY by default: no invented benchmarks */
  industry: {},
  ai: { enabled: false, provider: 'anthropic', endpoint: 'https://api.anthropic.com/v1/messages', model: '' }
};

/* ---------------------------------------------------------------- derive() */
/* Turns one year's entered figures into totals + derived figures. Never mutates input. */
FI.derive = function (y, co, S) {
  S = S || FI.DEFAULT_SETTINGS;
  const b = (y && y.bs) || {}, p = (y && y.pl) || {}, c = (y && y.cf) || {}, s = (y && y.sup) || {};
  const anyIn = o => Object.keys(o).some(k => k !== 'custom' && has(o[k])) || (o.custom && o.custom.length > 0);
  const d = { hasBS: anyIn(b), hasPL: anyIn(p), hasCF: anyIn(c), notes: [], prov: {} };
  const cust = (side, cls) => (b.custom || []).filter(r => r.side === side && r.cls === cls).reduce((a, r) => a + z(r.v), 0);

  if (d.hasBS) {
    d.tangible = z(b.landBuildings) + z(b.plantMachinery) + z(b.furnitureFixtures) + z(b.vehicles) + z(b.otherTangible);
    d.nfaCalc = d.tangible + z(b.intangibles) + z(b.cwip);
    d.nfa = has(s.netFixedAssets) ? num(s.netFixedAssets) : d.nfaCalc;
    d.nca = d.nfaCalc + z(b.investmentsNC) + z(b.ltLoansAdv) + z(b.dta) + z(b.otherNCA) + cust('A', 'NC');
    const invComp = z(b.rawMaterials) + z(b.wip) + z(b.finishedGoods) + z(b.stockInTrade);
    d.inventory = invComp !== 0 ? invComp : z(b.inventoryTotal);
    if (invComp !== 0 && has(b.inventoryTotal) && Math.abs(invComp - num(b.inventoryTotal)) > 1) d.notes.push('Inventory components used; the separately entered inventory total was ignored to avoid double counting.');
    d.cashEq = z(b.cashInHand) + z(b.bankBalances);
    d.ca = d.inventory + z(b.tradeReceivables) + d.cashEq + z(b.stInvestments) + z(b.stLoansAdv) + z(b.prepaid) + z(b.otherCA) + cust('A', 'C');
    d.ta = d.nca + d.ca;
    const sfCalc = z(b.shareCapital) + z(b.reserves) + z(b.retainedEarnings);
    d.sfCalc = sfCalc;
    d.sf = (sfCalc === 0 && has(b.sfReported)) ? num(b.sfReported) : sfCalc;
    d.cl = z(b.stBorrowings) + z(b.currMatLTD) + z(b.tradePayables) + z(b.otherCL) + z(b.provisionsST) + cust('L', 'C');
    d.ncl = z(b.ltBorrowings) + z(b.dtl) + z(b.ltProvisions) + z(b.otherNCL) + cust('L', 'NC');
    d.tl = d.sf + d.cl + d.ncl;               // total equity and liabilities
    d.tol = d.cl + d.ncl;                      // total OUTSIDE liabilities (all non-equity)
    d.intangibles = z(b.intangibles);
    d.tnw = d.sf - d.intangibles;              // tangible net worth
    d.pref = z(s.prefCapital);
    d.equityFunds = d.sf - d.pref;
    d.ltDebt = has(s.ltDebt) ? num(s.ltDebt) : z(b.ltBorrowings) + z(b.currMatLTD);
    d.stDebt = has(s.stDebt) ? num(s.stDebt) : z(b.stBorrowings);
    d.debtCalc = z(b.ltBorrowings) + z(b.currMatLTD) + z(b.stBorrowings) + z(s.interestBearingOther);
    d.debt = has(s.totalDebt) ? num(s.totalDebt) : d.debtCalc;           // interest-bearing debt
    d.prov.debt = has(s.totalDebt) ? 'Supplementary (user-provided total debt)' : 'Reported (LT + ST borrowings + current maturities' + (has(s.interestBearingOther) ? ' + other interest-bearing' : '') + ')';
    d.wc = d.ca - d.cl;
    d.ce = has(s.capitalEmployed) ? num(s.capitalEmployed) : d.ta - d.cl;  // capital employed = total assets − current liabilities
    d.receivables = z(b.tradeReceivables); d.payables = z(b.tradePayables);
    d.prepaid = z(b.prepaid);
    d.invest = z(b.investmentsNC) + z(b.stInvestments);
    d.marketable = has(s.eligibleMarketable) ? num(s.eligibleMarketable) : z(b.stInvestments);
    d.prov.marketable = has(s.eligibleMarketable) ? 'Supplementary' : 'Assumption: short-term investments treated as eligible marketable securities';
    d.otherLiabNonDebt = d.tol - d.debtCalc;
  }
  if (d.hasPL) {
    d.sales = has(p.revenue) ? num(p.revenue) : null;
    d.cogs = z(p.openingInv) + z(p.purchases) + z(p.directExp) + z(p.mfgExp) - z(p.closingInv);
    const pc = k => (p.custom || []).filter(r => r.kind === k).reduce((a, r) => a + z(r.v), 0);
    const cOpex = pc('opex'), cInc = pc('income'), cExp = pc('exp');
    if (cOpex || cInc || cExp) d.notes.push('User-defined P&L heads included: operating expenses ' + cOpex + ', other income ' + cInc + ', other expenses/exceptional ' + cExp + '.');
    d.opex = z(p.employee) + z(p.admin) + z(p.selling) + z(p.repairs) + z(p.powerFuel) + cOpex;
    d.dep = z(p.depreciation) + z(p.amortisation);
    d.finance = z(p.financeCosts) !== 0 ? z(p.financeCosts) : z(p.interestExpenses);
    if (z(p.financeCosts) === 0 && z(p.interestExpenses) !== 0) d.notes.push('Finance costs blank — interest expense memo figure used as finance cost.');
    d.gp = d.sales === null ? null : d.sales - d.cogs;
    d.ebitda = d.sales === null ? null : d.sales + z(p.otherOpIncome) - d.cogs - d.opex;
    d.opProfit = d.ebitda === null ? null : d.ebitda - d.dep;                    // operating profit (before other income)
    d.ebit = d.opProfit === null ? null : d.opProfit + (S.ebitIncludesOtherIncome ? z(p.otherIncome) + cInc : 0);
    d.pbtCalc = d.opProfit === null ? null : d.opProfit + z(p.otherIncome) + cInc - d.finance - z(p.exceptional) - cExp;
    d.patCalc = d.pbtCalc === null ? null : d.pbtCalc - z(p.tax);
    d.pbt = has(p.pbtReported) ? num(p.pbtReported) : d.pbtCalc;
    d.pat = has(p.patReported) ? num(p.patReported) : (d.pbt === null ? null : d.pbt - z(p.tax));
    d.tax = z(p.tax); d.otherIncome = z(p.otherIncome) + cInc; d.exceptional = z(p.exceptional) + cExp;
    d.dividends = z(p.dividends);
    d.cashProfit = d.pat === null ? null : d.pat + d.dep;
    d.cogsBasisNote = (z(p.openingInv) === 0 && z(p.purchases) === 0 && z(p.closingInv) === 0) ? 'COGS = direct + manufacturing expenses only (no purchases/stock movement entered)' : '';
  }
  if (d.hasCF) {
    const det = (sec) => (c.custom || []).filter(r => r.sec === sec);
    d.cfo = has(c.cfo) ? num(c.cfo) : (det('O').length ? det('O').reduce((a, r) => a + z(r.v), 0) : null);
    d.cfi = has(c.cfi) ? num(c.cfi) : (det('I').length ? det('I').reduce((a, r) => a + z(r.v), 0) : null);
    d.cff = has(c.cff) ? num(c.cff) : (det('F').length ? det('F').reduce((a, r) => a + z(r.v), 0) : null);
    d.capex = has(c.capex) ? Math.abs(num(c.capex)) : null;
    d.loanRepay = has(c.loanRepayments) ? Math.abs(num(c.loanRepayments)) : null;
    d.divPaid = has(c.dividendsPaid) ? Math.abs(num(c.dividendsPaid)) : null;
    d.netCash = (d.cfo !== null && d.cfi !== null && d.cff !== null) ? d.cfo + d.cfi + d.cff : null;
    d.openCash = num(c.openingCash); d.closeCash = num(c.closingCash);
  }
  d.s = s; d.p = p; d.b = b; d.c = c;
  return d;
};

/* -------------------------------------------------------------- ctx + calc */
const PCT = 'pct', X = 'x';
function makeCtx(d, pd, co, S) {
  const cache = {}; const notes = []; const s = d.s || {};
  const ctx = { d, pd, co, S, notes, cache };
  const A = (l, v, src) => ({ l, v: num(v), s: src || 'Reported' });
  ctx.A = A;
  ctx.hasPrev = !!(pd && (pd.hasBS || pd.hasPL));
  /* average of opening & closing; falls back to closing balance with disclosure */
  ctx.avg = (label, key, supKey) => {
    if (supKey && has(s[supKey])) return A('Average ' + label, s[supKey], 'Supplementary (user-provided average)');
    const cv = d[key]; if (cv === null || cv === undefined) return A(label, null);
    const pv = pd ? pd[key] : null;
    if (pv === null || pv === undefined) { notes.push('Closing ' + label + ' used (no opening balance available) — result is an approximation.'); return A(label + ' (closing only)', cv, 'Closing balance — opening not available'); }
    return A('Average ' + label, (cv + pv) / 2, 'Derived: average of opening (' + FI.fmtN(pv, 2) + ') and closing (' + FI.fmtN(cv, 2) + ')');
  };
  ctx.ratio = (nu, de, o) => {
    o = o || {}; const inputs = [nu, de];
    const miss = inputs.filter(x => x.v === null);
    if (miss.length) return { st: 'ID', msg: 'Insufficient Data — ' + miss.map(m => m.l).join(', ') + ' not available.', inputs };
    if (de.v === 0) return { st: 'NM', msg: 'Not Meaningful — ' + de.l + ' is zero.' + (o.zeroOk ? ' ' + o.zeroOk : ''), inputs, nmPositive: !!o.zeroOk };
    if (de.v < 0 && o.denPos !== false) return { st: 'NM', adverse: o.negAdverse !== false && !!o.negAdverse, msg: 'Not Meaningful — ' + de.l + ' is negative (' + FI.fmtN(de.v) + ').' + (o.negMsg ? ' ' + o.negMsg : ''), inputs };
    if (o.numPos && nu.v < 0) return { st: 'NM', msg: 'Not Meaningful — ' + nu.l + ' is negative.', inputs, adverse: true };
    const v = nu.v / de.v * (o.mult || 1);
    return { st: 'OK', v, inputs, steps: FI.fmtN(nu.v) + ' ÷ ' + FI.fmtN(de.v) + (o.mult ? ' × ' + o.mult : '') + ' = ' + FI.fmtN(v, 4) };
  };
  ctx.days = (id, label) => {  // 365 / turnover
    const t = ctx.get(id);
    if (t.st !== 'OK') return Object.assign({}, t, { v: undefined });
    if (t.v <= 0) return { st: 'NM', msg: 'Not Meaningful — turnover is zero or negative.', inputs: t.inputs };
    const dy = S.daysInYear || 365; const v = dy / t.v;
    return { st: 'OK', v, inputs: t.inputs.concat([A('Days in year', dy, 'Setting')]), steps: dy + ' ÷ ' + FI.fmtN(t.v, 4) + ' = ' + FI.fmtN(v, 2) + ' days', note: t.note, approx: t.approx };
  };
  ctx.get = id => {
    if (cache[id]) return cache[id];
    const def = FI.DEFS[id]; if (!def) return { st: 'ID', msg: 'Unknown ratio' };
    cache[id] = { st: 'ID', msg: 'calculating' };
    let r;
    if (def.fi === 'only' && !FI.isFI(co)) r = { st: 'NA', msg: 'Not applicable — applies to Banks / NBFCs only.', inputs: [] };
    else if (FI.isFI(co) && def.fi !== 'only' && !FI.fiAllowed(def, co)) r = { st: 'NA', msg: 'Not applicable — conventional industrial-company ratio; not meaningful for ' + (FI.fiType(co) === 'bank' ? 'banks' : 'NBFCs / financial institutions') + '. See the Bank / NBFC specialised ratios.', inputs: [] };
    else if (def.need && !d['has' + def.need]) r = { st: 'ID', msg: 'Insufficient Data — ' + { BS: 'Balance Sheet', PL: 'Profit and Loss Account', CF: 'Cash Flow Statement' }[def.need] + ' not entered for this year.', inputs: [] };
    else { try { r = def.calc(ctx); } catch (e) { r = { st: 'ID', msg: 'Insufficient Data — ' + e.message, inputs: [] }; } }
    r.id = id; r.notes = notes.slice(); cache[id] = r; return r;
  };
  return ctx;
}

FI.isFI = co => !!co && co.industry === 'Financial Services' && (co.fiMode !== 'none');
FI.fiType = co => (co && co.fiMode === 'nbfc') ? 'nbfc' : 'bank';
FI.fiAllowed = (def, co) => def.fiAp === 'all' || (def.fiAp === 'nbfc' && FI.fiType(co) === 'nbfc');

/* ------------------------------------------------------------- ratio defs */
FI.DEFS = {}; FI.ORDER = [];
FI.CATS = { A: 'Liquidity Ratios', B: 'Solvency and Leverage Ratios', C: 'Profitability Ratios', D: 'Activity and Efficiency Ratios', E: 'Debt Servicing and Coverage Ratios', F: 'Investor and Market Ratios', G: 'Cash Flow Ratios', H: 'Specialised and Analytical Indicators', I: 'Banks / NBFC Specialised Ratios' };
FI.CAT_KIND = { A: 'Standard accounting ratio', B: 'Standard accounting ratio', C: 'Standard accounting ratio', D: 'Standard accounting ratio', E: 'Standard accounting ratio', F: 'Standard accounting ratio (needs market data)', G: 'Standard cash-flow ratio', H: 'Analytical indicator / model-based estimate', I: 'Sector-specific ratio' };
function def(o) { FI.DEFS[o.id] = o; FI.ORDER.push(o.id); }

/* ---- A. LIQUIDITY ---- */
def({ id: 'CR', n: 'Current Ratio', cat: 'A', f: 'Current Assets ÷ Current Liabilities', u: X, dir: 'range', need: 'BS',
  calc: c => c.ratio(c.A('Current assets', c.d.ca), c.A('Current liabilities', c.d.cl)),
  m: 'How many rupees of current assets are available for every rupee of current liabilities due within a year.', lim: 'Quality of current assets matters (slow stock and old debtors inflate it). Seasonal businesses and cash-rich service firms differ widely.' });
def({ id: 'QR', n: 'Quick Ratio (Acid Test)', cat: 'A', f: '(Current Assets − Inventory − Prepaid Expenses) ÷ Current Liabilities', u: X, dir: 'hi', need: 'BS',
  calc: c => c.ratio(c.A('Current assets − inventory − prepaid', c.d.ca - c.d.inventory - c.d.prepaid), c.A('Current liabilities', c.d.cl)),
  m: 'Ability to meet near-term obligations without selling inventory.', lim: 'Treats all receivables as fully liquid; ignores their age.' });
def({ id: 'ALR', n: 'Absolute Liquid Ratio', cat: 'A', f: '(Cash + Bank Balances + Eligible Marketable Securities) ÷ Current Liabilities', u: X, dir: 'hi', need: 'BS',
  calc: c => { const r = c.ratio(c.A('Cash + bank + marketable securities', c.d.cashEq + c.d.marketable, c.d.prov.marketable), c.A('Current liabilities', c.d.cl)); return r; },
  m: 'Immediate liquidity: the portion of current liabilities that could be paid from cash and near-cash today.', lim: 'Very conservative; many sound businesses run low absolute liquidity by using overdraft limits.' });
def({ id: 'CASHR', n: 'Cash Ratio', cat: 'A', f: 'Cash and Cash Equivalents ÷ Current Liabilities', u: X, dir: 'hi', need: 'BS',
  calc: c => c.ratio(c.A('Cash and bank balances', c.d.cashEq), c.A('Current liabilities', c.d.cl)),
  m: 'Strictest liquidity test — cash and bank only against current liabilities.', lim: 'Undrawn working-capital limits are not captured.' });
def({ id: 'WC', n: 'Working Capital', cat: 'A', f: 'Current Assets − Current Liabilities', u: 'amt', dir: 'hi', need: 'BS', anyNeg: true,
  calc: c => { const a = c.A('Current assets', c.d.ca), l = c.A('Current liabilities', c.d.cl); return { st: 'OK', v: a.v - l.v, inputs: [a, l], steps: FI.fmtN(a.v) + ' − ' + FI.fmtN(l.v) + ' = ' + FI.fmtN(a.v - l.v) }; },
  m: 'Funds available (or lacking) to run day-to-day operations after meeting short-term obligations.', lim: 'An absolute amount; size-dependent. Negative working capital can be normal in some cash businesses.' });
def({ id: 'WC_TA', n: 'Working Capital to Total Assets', cat: 'A', f: 'Working Capital ÷ Total Assets', u: X, dir: 'hi', need: 'BS',
  calc: c => c.ratio(c.A('Working capital', c.d.wc, 'Derived'), c.A('Total assets', c.d.ta), { denPos: true }), m: 'Share of total assets that is liquid net of short-term claims.', lim: 'Asset-heavy businesses naturally show low values.' });
def({ id: 'NWC_S', n: 'Net Working Capital to Sales', cat: 'A', f: 'Net Working Capital ÷ Net Sales × 100', u: PCT, dir: 'na', need: 'BS',
  calc: c => c.ratio(c.A('Net working capital', c.d.wc, 'Derived'), c.A('Net sales', c.d.sales), { mult: 100 }), m: 'Working capital tied up per rupee of sales.', lim: 'Industry-specific; read with turnover ratios.' });
def({ id: 'CA_TA', n: 'Current Assets to Total Assets', cat: 'A', f: 'Current Assets ÷ Total Assets × 100', u: PCT, dir: 'na', need: 'BS',
  calc: c => c.ratio(c.A('Current assets', c.d.ca), c.A('Total assets', c.d.ta), { mult: 100 }), m: 'Asset mix — how much of the balance sheet is short-term.', lim: 'Descriptive only.' });
def({ id: 'INV_CA', n: 'Inventory to Current Assets', cat: 'A', f: 'Inventory ÷ Current Assets × 100', u: PCT, dir: 'na', need: 'BS',
  calc: c => c.ratio(c.A('Inventory', c.d.inventory), c.A('Current assets', c.d.ca), { mult: 100 }), m: 'How dependent liquidity is on stock being sold.', lim: 'Not applicable to pure service businesses.' });
def({ id: 'REC_CA', n: 'Receivables to Current Assets', cat: 'A', f: 'Trade Receivables ÷ Current Assets × 100', u: PCT, dir: 'na', need: 'BS',
  calc: c => c.ratio(c.A('Trade receivables', c.d.receivables), c.A('Current assets', c.d.ca), { mult: 100 }), m: 'How much of current assets is locked in customer credit.', lim: 'Read with collection period.' });
def({ id: 'CASH_CA', n: 'Cash to Current Assets', cat: 'A', f: 'Cash and Cash Equivalents ÷ Current Assets × 100', u: PCT, dir: 'na', need: 'BS',
  calc: c => c.ratio(c.A('Cash and bank', c.d.cashEq), c.A('Current assets', c.d.ca), { mult: 100 }), m: 'Share of current assets held as cash.', lim: 'Very high values may indicate idle funds; very low may indicate overdraft reliance.' });

/* ---- B. SOLVENCY ---- */
const NEGNW = { negAdverse: true, negMsg: 'A negative net worth means accumulated losses have eroded all owners’ capital — a severe solvency signal.' };
def({ id: 'DE', n: 'Debt-Equity Ratio', cat: 'B', f: 'Total Interest-Bearing Debt ÷ Tangible Net Worth', u: X, dir: 'lo', need: 'BS', fiAp: 'nbfc',
  calc: c => c.ratio(c.A('Interest-bearing debt', c.d.debt, c.d.prov.debt), c.A('Tangible net worth', c.d.tnw, 'Derived: shareholders’ funds − intangible assets'), NEGNW),
  m: 'How much interest-bearing debt the business carries per rupee of owners’ tangible capital. Excludes trade payables and provisions.', lim: 'Differs from TOL/TNW, which counts ALL outside liabilities. Uses tangible net worth (after deducting intangibles).' });
def({ id: 'TD_TA', n: 'Total Debt to Total Assets', cat: 'B', f: 'Total Interest-Bearing Debt ÷ Total Assets', u: X, dir: 'lo', need: 'BS', fiAp: 'nbfc',
  calc: c => c.ratio(c.A('Interest-bearing debt', c.d.debt, c.d.prov.debt), c.A('Total assets', c.d.ta)), m: 'Proportion of assets financed by borrowings.', lim: 'Book values of assets may differ from market values.' });
def({ id: 'TOL_TNW', n: 'Total Outside Liabilities to Tangible Net Worth', cat: 'B', f: 'Total Outside Liabilities ÷ Tangible Net Worth', u: X, dir: 'lo', need: 'BS', fiAp: 'nbfc',
  calc: c => c.ratio(c.A('Total outside liabilities', c.d.tol, 'Derived: all current + non-current liabilities'), c.A('Tangible net worth', c.d.tnw, 'Derived: shareholders’ funds − intangible assets'), NEGNW),
  m: 'The classic lending gearing test: every rupee owed to anyone outside (banks, suppliers, provisions, others) for each rupee of tangible owners’ funds.', lim: 'Includes non-interest-bearing items like trade payables; compare with Debt-Equity to see how much is borrowing.' });
def({ id: 'LTD_E', n: 'Long-Term Debt to Equity', cat: 'B', f: 'Long-Term Debt ÷ Shareholders’ Equity', u: X, dir: 'lo', need: 'BS', fiAp: 'nbfc',
  calc: c => c.ratio(c.A('Long-term debt (incl. current maturities)', c.d.ltDebt), c.A('Shareholders’ equity', c.d.sf), NEGNW), m: 'Long-term capital structure: term borrowings per rupee of equity.', lim: 'Current maturities are included so repayments due within a year are not hidden.' });
def({ id: 'PROP', n: 'Proprietary Ratio', cat: 'B', f: 'Shareholders’ Funds ÷ Total Assets', u: X, dir: 'hi', need: 'BS', fiAp: 'all',
  calc: c => c.ratio(c.A('Shareholders’ funds', c.d.sf), c.A('Total assets', c.d.ta), { denPos: true }), m: 'Share of assets funded by owners; higher means a bigger cushion for creditors.', lim: 'Reserves may include revaluation surplus.' });
def({ id: 'GEAR', n: 'Capital Gearing Ratio', cat: 'B', f: 'Fixed Interest-Bearing Capital ÷ Equity Shareholders’ Funds', u: X, dir: 'lo', need: 'BS', fiAp: 'nbfc',
  calc: c => c.ratio(c.A('Fixed-interest capital (long-term debt + preference capital)', c.d.ltDebt + c.d.pref, 'Derived'), c.A('Equity shareholders’ funds (excl. preference)', c.d.equityFunds, 'Derived'), NEGNW),
  m: 'How much fixed-return capital sits ahead of equity holders.', lim: 'Preference capital must be entered in Supplementary info to be recognised.' });
def({ id: 'DEBT_CAP', n: 'Debt to Capitalisation', cat: 'B', f: 'Total Debt ÷ (Total Debt + Equity)', u: X, dir: 'lo', need: 'BS', fiAp: 'nbfc',
  calc: c => c.ratio(c.A('Interest-bearing debt', c.d.debt, c.d.prov.debt), c.A('Debt + equity', c.d.debt + c.d.sf, 'Derived'), { denPos: true }), m: 'Debt as a share of the total long-term financing pool.', lim: 'Uses book equity.' });
def({ id: 'DEBT_EBITDA', n: 'Debt to EBITDA', cat: 'B', f: 'Total Interest-Bearing Debt ÷ EBITDA', u: X, dir: 'lo', need: 'PL',
  calc: c => { if (c.d.debt === null || c.d.debt === undefined) return { st: 'ID', msg: 'Insufficient Data — Balance Sheet not entered.', inputs: [] }; const r = c.ratio(c.A('Interest-bearing debt', c.d.debt, c.d.prov.debt), c.A('EBITDA', c.d.ebitda, 'Derived from P&L'), { negAdverse: true, negMsg: 'Negative EBITDA means operations do not generate cash profit to service debt.' }); if (r.st === 'NM' && c.d.debt === 0) { r.nmPositive = true; } return r; },
  m: 'Approximate number of years of operating earnings needed to repay all borrowings.', lim: 'EBITDA is not cash flow; ignores capex and working-capital needs.' });
def({ id: 'FINLEV', n: 'Financial Leverage', cat: 'B', f: 'Total Assets ÷ Shareholders’ Equity', u: X, dir: 'lo', need: 'BS', fiAp: 'all',
  calc: c => c.ratio(c.A('Total assets', c.d.ta), c.A('Shareholders’ equity', c.d.sf), NEGNW), m: 'How many rupees of assets each rupee of equity supports.', lim: 'For banks/NBFCs high leverage is structural.' });
def({ id: 'EQMULT', n: 'Equity Multiplier', cat: 'B', f: 'Average Total Assets ÷ Average Shareholders’ Equity', u: X, dir: 'lo', need: 'BS', fiAp: 'all',
  calc: c => c.ratio(c.avg('total assets', 'ta'), c.avg('shareholders’ funds', 'sf'), NEGNW),
  m: 'DuPont leverage component. Uses AVERAGE balances for both terms so that Net Margin × Asset Turnover × Equity Multiplier equals ROE exactly.', lim: 'Methodology note: average assets are used (instead of closing) for DuPont consistency.' });

/* ---- C. PROFITABILITY ---- */
const PM = (id, n, f, numL, numK, o) => def(Object.assign({ id, n, cat: 'C', f, u: PCT, dir: 'hi', need: 'PL',
  calc: c => c.ratio(c.A(numL, c.d[numK], 'Derived from P&L'), c.A('Net sales', c.d.sales), { mult: 100 }) }, o));
PM('GPM', 'Gross Profit Margin', 'Gross Profit ÷ Net Sales × 100', 'Gross profit', 'gp', { m: 'Margin left after direct cost of goods/services — reflects pricing power and input-cost control.', lim: 'Classification of costs between COGS and overheads differs between firms.' });
PM('NPM', 'Net Profit Margin', 'Net Profit After Tax ÷ Net Sales × 100', 'Profit after tax', 'pat', { fiAp: 'all', m: 'Final profit earned per Rs 100 of sales, after all costs, interest and tax.', lim: 'Includes other income and exceptional items; compare with operating margin.' });
PM('OPM', 'Operating Profit Margin', '(EBITDA − Depreciation − Amortisation) ÷ Net Sales × 100', 'Operating profit', 'opProfit', { m: 'Profit from core operations after depreciation, before finance cost, other income, exceptional items and tax.', lim: 'Excludes other income by definition.' });
PM('EBITDAM', 'EBITDA Margin', 'EBITDA ÷ Net Sales × 100', 'EBITDA', 'ebitda', { m: 'Cash operating margin before depreciation, finance cost and tax. EBITDA = Net Sales + Other operating income − COGS − Operating expenses (other income and exceptional items excluded).', lim: 'Ignores capex intensity.' });
PM('EBITM', 'EBIT Margin', 'EBIT ÷ Net Sales × 100', 'EBIT', 'ebit', { m: 'Operating profit margin after depreciation. Treatment of other income follows Settings (default: excluded).', lim: 'Result depends on the other-income setting.' });
def({ id: 'ROCE', n: 'Return on Capital Employed', cat: 'C', f: 'EBIT ÷ Average Capital Employed × 100  (Capital Employed = Total Assets − Current Liabilities)', u: PCT, dir: 'hi', need: 'PL',
  calc: c => c.ratio(c.A('EBIT', c.d.ebit, 'Derived from P&L'), c.avg('capital employed', 'ce'), { mult: 100 }), m: 'Pre-tax, pre-interest return generated on all long-term capital.', lim: 'Revalued or old assets distort it; cash-heavy balance sheets dilute it.' });
def({ id: 'ROE', n: 'Return on Equity', cat: 'C', f: '(Profit After Tax − Preference Dividend) ÷ Average Equity Shareholders’ Funds × 100', u: PCT, dir: 'hi', need: 'PL', fiAp: 'all',
  calc: c => c.ratio(c.A('PAT available to equity', c.d.pat === null ? null : c.d.pat - z(c.d.s.prefDividend), 'Derived'), c.avg('equity shareholders’ funds', 'equityFunds'), { mult: 100, negAdverse: true, negMsg: 'Negative equity makes ROE meaningless.' }),
  m: 'Profit earned for each Rs 100 of owners’ capital.', lim: 'High ROE can result from high debt, not just good performance.' });
def({ id: 'ROA', n: 'Return on Assets', cat: 'C', f: 'Profit After Tax ÷ Average Total Assets × 100', u: PCT, dir: 'hi', need: 'PL', fiAp: 'all',
  calc: c => c.ratio(c.A('Profit after tax', c.d.pat, 'Derived from P&L'), c.avg('total assets', 'ta'), { mult: 100 }), m: 'Profit generated per Rs 100 of total assets.', lim: 'Interest cost is already deducted, so debt-funded assets look worse than equity-funded ones.' });
def({ id: 'ROI', n: 'Return on Investment', cat: 'C', f: 'Investment Return ÷ Average Investments × 100  (Investment return = user-provided investment income, else Other Income)', u: PCT, dir: 'na', need: 'PL',
  calc: c => { const inc = has(c.d.s.investmentIncome) ? c.A('Investment income', c.d.s.investmentIncome, 'Supplementary (user-provided)') : c.A('Other income (proxy for investment return)', c.d.otherIncome, 'Approximation: other income used as investment return'); const r = c.ratio(inc, c.avg('investments (non-current + short-term)', 'invest'), { mult: 100 }); r.approx = !has(c.d.s.investmentIncome); return r; },
  m: 'Return earned on funds placed in investments outside core operations.', lim: 'Approximation unless investment income is entered separately.' });
def({ id: 'RONW', n: 'Return on Net Worth', cat: 'C', f: 'Profit After Tax ÷ Average Net Worth (Shareholders’ Funds) × 100', u: PCT, dir: 'hi', need: 'PL', fiAp: 'all',
  calc: c => c.ratio(c.A('Profit after tax', c.d.pat, 'Derived from P&L'), c.avg('net worth', 'sf'), { mult: 100, negAdverse: true, negMsg: 'Negative net worth.' }), m: 'Return to all owners’ funds including preference capital.', lim: 'Equals ROE when there is no preference capital.' });
def({ id: 'OPEXR', n: 'Operating Expense Ratio', cat: 'C', f: '(Employee + Admin + Selling + Repairs + Power & Fuel + Depreciation/Amortisation) ÷ Net Sales × 100  (excludes COGS and finance cost)', u: PCT, dir: 'lo', need: 'PL',
  calc: c => c.ratio(c.A('Operating expenses (excl. COGS, finance cost)', c.d.opex + c.d.dep, 'Derived from P&L'), c.A('Net sales', c.d.sales), { mult: 100 }), m: 'Overhead burden per Rs 100 of sales.', lim: 'Definition varies across institutions; this one excludes cost of goods sold.' });
def({ id: 'INTCOST', n: 'Interest Cost Ratio', cat: 'C', f: 'Finance Cost ÷ Net Sales × 100', u: PCT, dir: 'lo', need: 'PL',
  calc: c => c.ratio(c.A('Finance costs', c.d.finance), c.A('Net sales', c.d.sales), { mult: 100 }), m: 'Share of sales consumed by interest and finance charges.', lim: 'Capital-intensive sectors naturally show higher values.' });
def({ id: 'ETR', n: 'Effective Tax Rate', cat: 'C', f: 'Tax Expense ÷ Profit Before Tax × 100', u: PCT, dir: 'na', need: 'PL', fiAp: 'all',
  calc: c => c.ratio(c.A('Tax expense', c.d.tax), c.A('Profit before tax', c.d.pbt, 'Reported / derived'), { mult: 100, denPos: true }), m: 'Tax actually charged as a percentage of pre-tax profit.', lim: 'Not meaningful when pre-tax profit is zero or negative. Deferred tax can distort single years.' });
def({ id: 'CASHPM', n: 'Cash Profit Margin', cat: 'C', f: '(PAT + Depreciation + Amortisation) ÷ Net Sales × 100', u: PCT, dir: 'hi', need: 'PL',
  calc: c => c.ratio(c.A('Cash profit (PAT + dep. + amort.)', c.d.cashProfit, 'Derived'), c.A('Net sales', c.d.sales), { mult: 100 }), m: 'Profit before non-cash depreciation per Rs 100 of sales.', lim: 'Ignores other non-cash items and working-capital movements.' });

/* ---- D. ACTIVITY ---- */
def({ id: 'INVT', n: 'Inventory Turnover Ratio', cat: 'D', f: 'Cost of Goods Sold ÷ Average Inventory', u: X, dir: 'hi', need: 'PL',
  calc: c => { const r = c.ratio(c.A('Cost of goods sold', c.d.cogs, 'Derived from P&L'), c.avg('inventory', 'inventory', 'avgInventory'), { zeroOk: 'No inventory is held — typical of service businesses.', numPos: true }); if (c.d.cogsBasisNote) r.note = c.d.cogsBasisNote; return r; },
  m: 'How many times stock is sold and replaced in a year.', lim: 'Year-end stocking before a season distorts the average.' });
def({ id: 'INVD', n: 'Inventory Holding Period', cat: 'D', f: '365 ÷ Inventory Turnover Ratio', u: 'days', dir: 'lo', need: 'PL', calc: c => c.days('INVT'), m: 'Average days stock sits before being sold.', lim: 'Same as inventory turnover.' });
def({ id: 'DEBT', n: 'Debtors Turnover Ratio', cat: 'D', f: 'Net Credit Sales ÷ Average Trade Receivables', u: X, dir: 'hi', need: 'PL',
  calc: c => {
    let cs, approx = false;
    if (has(c.d.s.creditSales)) cs = c.A('Net credit sales', c.d.s.creditSales, 'Supplementary (user-provided)');
    else if (has(c.d.s.cashSales) && c.d.sales !== null) cs = c.A('Net credit sales (= net sales − cash sales)', c.d.sales - c.d.s.cashSales, 'Derived from cash sales');
    else { cs = c.A('Net sales (used as proxy for credit sales)', c.d.sales, 'APPROXIMATION: total sales used because credit sales not provided'); approx = true; }
    const r = c.ratio(cs, c.avg('trade receivables', 'receivables', 'avgReceivables'), { zeroOk: 'No receivables outstanding.', numPos: true }); r.approx = approx; if (approx) r.note = 'Approximation: total net sales used as credit sales. Enter credit/cash sales in Supplementary info for an exact figure.'; return r; },
  m: 'How many times customer dues are collected in a year.', lim: 'Uses total sales when credit sales are not entered (disclosed).' });
def({ id: 'DSO', n: 'Average Collection Period (Debtor Days)', cat: 'D', f: '365 ÷ Debtors Turnover Ratio', u: 'days', dir: 'lo', need: 'PL', calc: c => c.days('DEBT'), m: 'Average days taken to collect from customers.', lim: 'Compare with credit terms offered.' });
def({ id: 'CRT', n: 'Creditors Turnover Ratio', cat: 'D', f: 'Net Credit Purchases ÷ Average Trade Payables', u: X, dir: 'na', need: 'PL',
  calc: c => {
    let cp, approx = false;
    if (has(c.d.s.creditPurchases)) cp = c.A('Net credit purchases', c.d.s.creditPurchases, 'Supplementary (user-provided)');
    else if (z(c.d.p.purchases) > 0) { cp = c.A('Purchases (used as proxy for credit purchases)', c.d.p.purchases, 'APPROXIMATION: total purchases used'); approx = true; }
    else return { st: 'ID', msg: 'Insufficient Data — no purchases or credit purchases entered (typical for service businesses).', inputs: [] };
    const r = c.ratio(cp, c.avg('trade payables', 'payables', 'avgPayables'), { zeroOk: 'No payables outstanding.', numPos: true }); r.approx = approx; if (approx) r.note = 'Approximation: total purchases used as credit purchases.'; return r; },
  m: 'How many times suppliers are paid in a year.', lim: 'Higher is not always better: a very fast payment cycle may mean lost credit.' });
def({ id: 'DPO', n: 'Average Payment Period (Creditor Days)', cat: 'D', f: '365 ÷ Creditors Turnover Ratio', u: 'days', dir: 'na', need: 'PL', calc: c => c.days('CRT'), m: 'Average days taken to pay suppliers.', lim: 'Stretching payables improves cash but can strain supplier relations and MSME payment rules.' });
def({ id: 'FAT', n: 'Fixed Asset Turnover Ratio', cat: 'D', f: 'Net Sales ÷ Average Net Fixed Assets', u: X, dir: 'hi', need: 'PL',
  calc: c => c.ratio(c.A('Net sales', c.d.sales), c.avg('net fixed assets', 'nfa', 'netFixedAssets'), { zeroOk: 'No fixed assets.' }), m: 'Sales generated per rupee of fixed assets.', lim: 'Old, depreciated assets flatter the ratio.' });
def({ id: 'TAT', n: 'Total Asset Turnover Ratio', cat: 'D', f: 'Net Sales ÷ Average Total Assets', u: X, dir: 'hi', need: 'PL', fiAp: 'all',
  calc: c => c.ratio(c.A('Net sales', c.d.sales), c.avg('total assets', 'ta')), m: 'Sales generated per rupee of total assets.', lim: 'Asset-heavy industries have low values by nature.' });
def({ id: 'WCT', n: 'Working Capital Turnover Ratio', cat: 'D', f: 'Net Sales ÷ Average Net Working Capital', u: X, dir: 'na', need: 'PL',
  calc: c => c.ratio(c.A('Net sales', c.d.sales), c.avg('net working capital', 'wc')), m: 'Sales supported by each rupee of working capital.', lim: 'Not meaningful when working capital is zero or negative.' });
def({ id: 'CET', n: 'Capital Employed Turnover Ratio', cat: 'D', f: 'Net Sales ÷ Average Capital Employed', u: X, dir: 'hi', need: 'PL',
  calc: c => c.ratio(c.A('Net sales', c.d.sales), c.avg('capital employed', 'ce')), m: 'Sales generated per rupee of long-term capital.', lim: 'Same limits as ROCE.' });
def({ id: 'OC', n: 'Operating Cycle', cat: 'D', f: 'Inventory Holding Period + Receivables Collection Period', u: 'days', dir: 'lo', need: 'PL',
  calc: c => { const a = c.get('INVD'), b = c.get('DSO'); const sec = ['INVD', 'DSO']; for (const [i, r] of [[a, 'Inventory holding period'], [b, 'Collection period']]) { if (i.st === 'NM' && i.msg.indexOf('zero') >= 0 && r === 'Inventory holding period') { /* no inventory → 0 days */ } } const av = a.st === 'OK' ? a.v : (a.st === 'NM' && a.nmPositive ? 0 : null); const bv = b.st === 'OK' ? b.v : null; if (av === null || bv === null) return { st: 'ID', msg: 'Insufficient Data — ' + (av === null ? 'inventory holding period' : 'collection period') + ' could not be calculated.', inputs: [] }; return { st: 'OK', v: av + bv, inputs: [c.A('Inventory holding period (days)', av, 'Derived'), c.A('Collection period (days)', bv, 'Derived')], steps: FI.fmtN(av, 1) + ' + ' + FI.fmtN(bv, 1) + ' = ' + FI.fmtN(av + bv, 1) + ' days', approx: a.approx || b.approx }; },
  m: 'Days from buying stock to collecting cash from the sale.', lim: 'Inherits the approximations of its components.' });
def({ id: 'CCC', n: 'Cash Conversion Cycle', cat: 'D', f: 'Inventory Holding Period + Collection Period − Payment Period', u: 'days', dir: 'lo', need: 'PL',
  calc: c => { const o = c.get('OC'), p = c.get('DPO'); if (o.st !== 'OK') return { st: 'ID', msg: 'Insufficient Data — operating cycle unavailable.', inputs: [] }; if (p.st !== 'OK') return { st: 'ID', msg: 'Insufficient Data — payment period unavailable (' + (p.msg || '') + ')', inputs: [] }; return { st: 'OK', v: o.v - p.v, inputs: [c.A('Operating cycle (days)', o.v, 'Derived'), c.A('Payment period (days)', p.v, 'Derived')], steps: FI.fmtN(o.v, 1) + ' − ' + FI.fmtN(p.v, 1) + ' = ' + FI.fmtN(o.v - p.v, 1) + ' days', approx: o.approx || p.approx }; },
  m: 'Days cash is tied up in the operating cycle after supplier credit is considered. Negative means suppliers fund the cycle.', lim: 'Sensitive to period-end balances.' });

/* ---- E. DEBT SERVICING ---- */
def({ id: 'ICR', n: 'Interest Coverage Ratio', cat: 'E', f: 'EBIT ÷ Finance Costs', u: X, dir: 'hi', need: 'PL',
  calc: c => c.ratio(c.A('EBIT', c.d.ebit, 'Derived from P&L'), c.A('Finance costs', c.d.finance), { zeroOk: 'No finance cost — coverage is not a constraint.' }), m: 'How many times operating profit covers interest and finance charges.', lim: 'Profit is not cash; ignores principal repayments (see DSCR).' });
def({ id: 'EBITDAICR', n: 'EBITDA Interest Coverage', cat: 'E', f: 'EBITDA ÷ Finance Costs', u: X, dir: 'hi', need: 'PL',
  calc: c => c.ratio(c.A('EBITDA', c.d.ebitda, 'Derived from P&L'), c.A('Finance costs', c.d.finance), { zeroOk: 'No finance cost.' }), m: 'Cash-operating-profit cover of finance costs.', lim: 'Ignores capex and tax.' });
def({ id: 'DSCR', n: 'Debt Service Coverage Ratio (DSCR)', cat: 'E', f: 'See method selected in Settings', u: X, dir: 'hi', need: 'PL',
  calc: c => {
    const m = c.S.dscrMethod || 'standard', s = c.d.s, d = c.d;
    const principal = has(s.principalRepay) ? c.A('Principal repayment (term debt)', s.principalRepay, 'Supplementary (user-provided)') : (d.loanRepay !== null && d.loanRepay !== undefined ? c.A('Principal repayment (loan repayments in cash flow)', d.loanRepay, 'Reported (cash flow)') : (d.hasBS ? c.A('Principal repayment (APPROXIMATION: current maturities of LT debt)', z(d.b.currMatLTD), 'APPROXIMATION — enter actual repayments for precision') : c.A('Principal repayment', null)));
    const intT = has(s.interestTermDebt) ? c.A('Interest on term debt', s.interestTermDebt, 'Supplementary (user-provided)') : c.A('Interest (APPROXIMATION: total finance costs)', d.finance, 'APPROXIMATION — enter interest on term debt for precision');
    const adj = c.A('Adjustments (user-provided)', z(s.dscrAdjust), 'Supplementary');
    if (principal.v === null || d.pat === null) return { st: 'ID', msg: 'Insufficient Data — principal repayment and profit are required.', inputs: [principal] };
    let cf, steps, label;
    if (m === 'ebitda') { cf = d.ebitda - d.tax + adj.v; label = 'EBITDA − Tax'; }
    else if (m === 'cfo') { if (d.cfo === null || d.cfo === undefined) return { st: 'ID', msg: 'Insufficient Data — operating cash flow required for the cash-flow DSCR method.', inputs: [] }; cf = d.cfo + intT.v + adj.v; label = 'Operating cash flow + Interest'; }
    else { cf = d.pat + d.dep + intT.v + adj.v; label = 'PAT + Depreciation + Amortisation + Interest on term debt'; }
    const ds = principal.v + intT.v;
    const inputs = [c.A('Cash flow available for debt service (' + label + (adj.v ? ' ± adjustments' : '') + ')', cf, 'Derived'), c.A('Total debt service (principal + interest)', ds, 'Derived'), principal, intT];
    if (adj.v) inputs.push(adj);
    if (ds === 0) return { st: 'NM', msg: 'Not Meaningful — no debt service obligation (principal + interest = 0).', inputs, nmPositive: true };
    const v = cf / ds;
    const approx = /APPROX/.test(principal.s) || /APPROX/.test(intT.s);
    return { st: 'OK', v, inputs, approx, steps: 'Method: ' + { standard: 'Standard (bank) — (PAT + Dep + Amort + Interest) ÷ (Principal + Interest)', ebitda: 'EBITDA-based — (EBITDA − Tax) ÷ (Principal + Interest)', cfo: 'Cash-flow — (CFO + Interest) ÷ (Principal + Interest)' }[m] + '. ' + FI.fmtN(cf) + ' ÷ ' + FI.fmtN(ds) + ' = ' + FI.fmtN(v, 4), note: approx ? 'DSCR uses approximations for principal and/or interest; supply actual figures in Supplementary information.' : '' };
  }, m: 'How many times cash flow available for debt service covers principal plus interest due in the year. The calculation method is configurable in Settings.', lim: 'Institutions use different conventions; the exact formula and adjustments are displayed with every result.' });
def({ id: 'CFTD', n: 'Cash Flow to Total Debt', cat: 'E', f: 'Operating Cash Flow ÷ Total Interest-Bearing Debt', u: X, dir: 'hi', need: 'CF', alsoIn: ['G'],
  calc: c => c.ratio(c.A('Operating cash flow', c.d.cfo), c.A('Interest-bearing debt', c.d.debt, c.d.prov.debt), { zeroOk: 'The business has no interest-bearing debt.' }), m: 'Share of debt that one year of operating cash could repay.', lim: 'Single-year cash flow can be volatile.' });
def({ id: 'OCFACL', n: 'Operating Cash Flow to Average Current Liabilities', cat: 'E', f: 'Operating Cash Flow ÷ Average Current Liabilities', u: X, dir: 'hi', need: 'CF',
  calc: c => c.ratio(c.A('Operating cash flow', c.d.cfo), c.avg('current liabilities', 'cl')), m: 'Cash generated per rupee of average short-term obligations.', lim: 'Needs two balance sheets for a true average.' });
def({ id: 'FCCR', n: 'Fixed Charge Coverage Ratio', cat: 'E', f: '(Profit Before Tax + Finance Costs + Other Fixed Charges) ÷ (Finance Costs + Other Fixed Charges)', u: X, dir: 'hi', need: 'PL',
  calc: c => { const of = c.A('Other fixed charges (lease rentals etc.)', z(c.d.s.otherFixedCharges), has(c.d.s.otherFixedCharges) ? 'Supplementary (user-provided)' : 'Not provided — treated as nil'); const e = c.A('Earnings before fixed charges and tax', c.d.pbt === null ? null : c.d.pbt + c.d.finance + of.v, 'Derived'); return c.ratio(e, c.A('Interest + other fixed charges', c.d.finance + of.v, 'Derived'), { zeroOk: 'No fixed charges.' }); },
  m: 'Earnings cover of all contractual fixed charges.', lim: 'Lease charges must be entered separately to be included.' });
def({ id: 'DEBT_OCF', n: 'Debt to Operating Cash Flow', cat: 'E', f: 'Total Debt ÷ Operating Cash Flow', u: X, dir: 'lo', need: 'CF',
  calc: c => { const r = c.ratio(c.A('Interest-bearing debt', c.d.debt, c.d.prov.debt), c.A('Operating cash flow', c.d.cfo), { negAdverse: true, negMsg: 'Operating cash flow is negative, so debt cannot be repaid from operations.' }); if (r.st === 'NM' && c.d.debt === 0) r.nmPositive = true; return r; }, m: 'Years of operating cash flow needed to retire all borrowings.', lim: 'Ignores capex.' });
def({ id: 'EBITDA_TD', n: 'EBITDA to Total Debt', cat: 'E', f: 'EBITDA ÷ Total Debt', u: X, dir: 'hi', need: 'PL',
  calc: c => c.ratio(c.A('EBITDA', c.d.ebitda, 'Derived from P&L'), c.A('Interest-bearing debt', c.d.debt, c.d.prov.debt), { zeroOk: 'No interest-bearing debt.' }), m: 'Annual operating earnings relative to total borrowings.', lim: 'Inverse view of Debt/EBITDA.' });

/* ---- F. INVESTOR ---- */
const mult = co => FI.UNIT_MULT[(co && co.unit) || 'lakhs'] || 1;
def({ id: 'EPS', n: 'Earnings Per Share (EPS)', cat: 'F', f: 'Profit Available to Equity Shareholders ÷ Weighted Average Number of Equity Shares', u: 'rs', dir: 'hi', need: 'PL', fiAp: 'all', market: true,
  calc: c => { const sh = has(c.d.s.wShares) ? c.A('Weighted average shares', c.d.s.wShares, 'Supplementary') : c.A('Number of shares (year-end used)', c.d.s.shares, 'Supplementary — weighted average not given'); if (sh.v === null) return { st: 'ID', msg: 'Insufficient Data — number of equity shares is required (Supplementary information).', inputs: [] }; const pat = c.d.pat === null ? null : (c.d.pat - z(c.d.s.prefDividend)) * mult(c.co); return c.ratio(c.A('Profit available to equity (Rs)', pat, 'Derived: converted to rupees'), sh, { numPos: false }); },
  m: 'Profit attributable to each equity share, in rupees.', lim: 'Dilution and bonus issues require careful share counts.' });
def({ id: 'PE', n: 'Price Earnings Ratio', cat: 'F', f: 'Market Price Per Share ÷ EPS', u: X, dir: 'na', need: 'PL', fiAp: 'all', market: true,
  calc: c => { const e = c.get('EPS'); if (e.st !== 'OK') return { st: 'ID', msg: 'Insufficient Data — EPS not available.', inputs: [] }; return c.ratio(c.A('Market price per share', c.d.s.marketPrice, 'Supplementary — EXTERNAL market data'), c.A('EPS', e.v, 'Derived'), { negMsg: 'EPS is negative or zero (loss-making).' }); }, m: 'What investors pay for each rupee of earnings.', lim: 'Requires external market price; not meaningful for loss-making firms.' });
def({ id: 'BVPS', n: 'Book Value Per Share', cat: 'F', f: 'Equity Shareholders’ Funds ÷ Number of Equity Shares', u: 'rs', dir: 'hi', need: 'BS', fiAp: 'all', market: true,
  calc: c => c.ratio(c.A('Equity shareholders’ funds (Rs)', c.d.equityFunds === undefined ? null : c.d.equityFunds * mult(c.co), 'Derived: converted to rupees'), c.A('Number of equity shares', c.d.s.shares, 'Supplementary'), { negAdverse: false }), m: 'Accounting net worth per equity share.', lim: 'Book value may differ greatly from market or realisable value.' });
def({ id: 'PB', n: 'Price to Book Value', cat: 'F', f: 'Market Price Per Share ÷ Book Value Per Share', u: X, dir: 'na', need: 'BS', fiAp: 'all', market: true,
  calc: c => { const b = c.get('BVPS'); if (b.st !== 'OK') return { st: 'ID', msg: 'Insufficient Data — book value per share not available.', inputs: [] }; return c.ratio(c.A('Market price per share', c.d.s.marketPrice, 'Supplementary — EXTERNAL market data'), c.A('Book value per share', b.v, 'Derived')); }, m: 'Market premium or discount to accounting value.', lim: 'Needs external price.' });
def({ id: 'DPR', n: 'Dividend Payout Ratio', cat: 'F', f: 'Equity Dividend ÷ Profit Available to Equity Shareholders × 100', u: PCT, dir: 'na', need: 'PL', fiAp: 'all',
  calc: c => c.ratio(c.A('Equity dividend', c.d.dividends), c.A('Profit available to equity', c.d.pat === null ? null : c.d.pat - z(c.d.s.prefDividend), 'Derived'), { mult: 100, denPos: true }), m: 'Share of profit distributed to shareholders.', lim: 'Not meaningful in loss years.' });
def({ id: 'DY', n: 'Dividend Yield', cat: 'F', f: 'Dividend Per Share ÷ Market Price Per Share × 100', u: PCT, dir: 'na', need: 'PL', fiAp: 'all', market: true,
  calc: c => c.ratio(c.A('Dividend per share', c.d.s.dps, 'Supplementary'), c.A('Market price per share', c.d.s.marketPrice, 'Supplementary — EXTERNAL market data'), { mult: 100 }), m: 'Annual cash return from dividends relative to share price.', lim: 'Needs external price.' });
def({ id: 'EY', n: 'Earnings Yield', cat: 'F', f: 'EPS ÷ Market Price Per Share × 100', u: PCT, dir: 'na', need: 'PL', fiAp: 'all', market: true,
  calc: c => { const e = c.get('EPS'); if (e.st !== 'OK') return { st: 'ID', msg: 'Insufficient Data — EPS not available.', inputs: [] }; return c.ratio(c.A('EPS', e.v, 'Derived'), c.A('Market price per share', c.d.s.marketPrice, 'Supplementary — EXTERNAL market data'), { mult: 100 }); }, m: 'Earnings per rupee invested at the market price (inverse of P/E).', lim: 'Needs external price.' });
def({ id: 'EV_EBITDA', n: 'Enterprise Value to EBITDA', cat: 'F', f: '(Market Capitalisation + Debt − Cash) ÷ EBITDA', u: X, dir: 'na', need: 'PL', market: true,
  calc: c => { let mc = has(c.d.s.marketCap) ? c.A('Market capitalisation', c.d.s.marketCap, 'Supplementary — EXTERNAL market data') : ((has(c.d.s.marketPrice) && has(c.d.s.shares)) ? c.A('Market capitalisation (price × shares)', c.d.s.marketPrice * c.d.s.shares / mult(c.co), 'Derived from supplementary data') : null); if (!mc || c.d.debt === undefined) return { st: 'ID', msg: 'Insufficient Data — market capitalisation (or price and share count) and a balance sheet are required.', inputs: [] }; const ev = c.A('Enterprise value (market cap + debt − cash)', mc.v + c.d.debt - c.d.cashEq, 'Derived'); const r = c.ratio(ev, c.A('EBITDA', c.d.ebitda, 'Derived from P&L'), { negMsg: 'EBITDA is negative.' }); r.inputs.push(mc); return r; }, m: 'Total value of the business relative to cash operating profit.', lim: 'Needs external market data.' });

/* ---- G. CASH FLOW ---- */
def({ id: 'OCFR', n: 'Operating Cash Flow Ratio', cat: 'G', f: 'Operating Cash Flow ÷ Current Liabilities', u: X, dir: 'hi', need: 'CF',
  calc: c => c.ratio(c.A('Operating cash flow', c.d.cfo), c.A('Current liabilities', c.d.cl)), m: 'Cash from operations relative to year-end short-term obligations.', lim: 'Year-end liabilities may be unrepresentative.' });
def({ id: 'CFD', n: 'Cash Flow to Debt Ratio', cat: 'G', f: 'Operating Cash Flow ÷ Total Debt', u: X, dir: 'hi', need: 'CF', alias: 'CFTD', m: 'Same measure as “Cash Flow to Total Debt” (single calculation, shown in both categories).', lim: 'See Cash Flow to Total Debt.', calc: c => c.get('CFTD') });
def({ id: 'CFNP', n: 'Cash Flow to Net Profit', cat: 'G', f: 'Operating Cash Flow ÷ Profit After Tax', u: X, dir: 'hi', need: 'CF',
  calc: c => c.ratio(c.A('Operating cash flow', c.d.cfo), c.A('Profit after tax', c.d.pat, 'Derived from P&L'), { negMsg: 'Profit after tax is negative; cash-conversion ratio is not meaningful (see operating cash flow in absolute terms).' }), m: 'How much of reported profit is backed by cash. Persistently below 1 may signal receivables or inventory build-up.', lim: 'Not meaningful when profit is zero or negative.' });
def({ id: 'FCF', n: 'Free Cash Flow', cat: 'G', f: 'Operating Cash Flow − Capital Expenditure', u: 'amt', dir: 'hi', need: 'CF', anyNeg: true,
  calc: c => { const o = c.A('Operating cash flow', c.d.cfo), x = c.A('Capital expenditure', c.d.capex); if (o.v === null || x.v === null) return { st: 'ID', msg: 'Insufficient Data — ' + (o.v === null ? 'operating cash flow' : 'capital expenditure') + ' not available.', inputs: [o, x] }; return { st: 'OK', v: o.v - x.v, inputs: [o, x], steps: FI.fmtN(o.v) + ' − ' + FI.fmtN(x.v) + ' = ' + FI.fmtN(o.v - x.v) }; }, m: 'Cash left after maintaining and expanding the asset base — the funds truly available for debt repayment, dividends or growth.', lim: 'Growth capex makes FCF temporarily negative in healthy expanding firms.' });
def({ id: 'CFM', n: 'Cash Flow Margin', cat: 'G', f: 'Operating Cash Flow ÷ Net Sales × 100', u: PCT, dir: 'hi', need: 'CF',
  calc: c => c.ratio(c.A('Operating cash flow', c.d.cfo), c.A('Net sales', c.d.sales), { mult: 100 }), m: 'Cash generated per Rs 100 of sales.', lim: 'Industry-specific.' });
def({ id: 'CFADEQ', n: 'Cash Flow Adequacy Ratio', cat: 'G', f: 'Operating Cash Flow ÷ (Capital Expenditure + Debt Repayment + Dividends)', u: X, dir: 'hi', need: 'CF',
  calc: c => { const o = c.A('Operating cash flow', c.d.cfo); const parts = [c.d.capex, c.d.loanRepay, c.d.divPaid]; if (o.v === null || parts.every(p => p === null || p === undefined)) return { st: 'ID', msg: 'Insufficient Data — operating cash flow and at least one of capex, loan repayments, dividends paid required.', inputs: [o] }; const tot = parts.reduce((a, p) => a + z(p), 0); return c.ratio(o, c.A('Capex + debt repayment + dividends paid', tot, 'Derived'), { zeroOk: 'No capex, repayment or dividend outflows.' }); },
  m: 'Whether operations fund investment, repayments and dividends without new external money. Below 1 means external funding was needed.', lim: 'Missing components are treated as nil.' });
def({ id: 'OCFTA', n: 'Operating Cash Flow to Total Assets', cat: 'G', f: 'Operating Cash Flow ÷ Average Total Assets', u: X, dir: 'hi', need: 'CF',
  calc: c => c.ratio(c.A('Operating cash flow', c.d.cfo), c.avg('total assets', 'ta')), m: 'Cash return on the asset base.', lim: 'Compare across years rather than across industries.' });

/* ---- H. SPECIALISED ---- */
def({ id: 'DUP_NPM', n: 'DuPont: Net Profit Margin', cat: 'H', f: 'PAT ÷ Net Sales × 100', u: PCT, dir: 'hi', need: 'PL', fiAp: 'all', calc: c => c.get('NPM'), m: 'Component 1 of ROE: profitability.', lim: 'Same as Net Profit Margin.' });
def({ id: 'DUP_TAT', n: 'DuPont: Asset Turnover', cat: 'H', f: 'Net Sales ÷ Average Total Assets', u: X, dir: 'hi', need: 'PL', fiAp: 'all', calc: c => c.get('TAT'), m: 'Component 2 of ROE: efficiency.', lim: 'Same as Total Asset Turnover.' });
def({ id: 'DUP_EM', n: 'DuPont: Equity Multiplier', cat: 'H', f: 'Average Total Assets ÷ Average Equity', u: X, dir: 'lo', need: 'PL', fiAp: 'all', calc: c => c.get('EQMULT'), m: 'Component 3 of ROE: leverage.', lim: 'Same as Equity Multiplier.' });
def({ id: 'DUP_ROE', n: 'DuPont: ROE (product of three components)', cat: 'H', f: 'Net Margin × Asset Turnover × Equity Multiplier', u: PCT, dir: 'hi', need: 'PL', fiAp: 'all',
  calc: c => { const a = c.get('NPM'), b = c.get('TAT'), e = c.get('EQMULT'); if ([a, b, e].some(r => r.st !== 'OK')) return { st: 'ID', msg: 'Insufficient Data — all three DuPont components are required.', inputs: [] }; const v = (a.v / 100) * b.v * e.v * 100; return { st: 'OK', v, inputs: [c.A('Net profit margin (%)', a.v, 'Derived'), c.A('Asset turnover (x)', b.v, 'Derived'), c.A('Equity multiplier (x)', e.v, 'Derived')], steps: FI.fmtN(a.v / 100, 4) + ' × ' + FI.fmtN(b.v, 4) + ' × ' + FI.fmtN(e.v, 4) + ' = ' + FI.fmtN(v / 100, 4) + ' = ' + FI.fmtN(v, 2) + '%' }; },
  m: 'Splits ROE into profitability, efficiency and leverage so you can see WHAT drives returns.', lim: 'Equals PAT ÷ average equity (before any preference dividend adjustment).' });
def({ id: 'SGR', n: 'Sustainable Growth Rate', cat: 'H', f: 'ROE × Retention Ratio ÷ (1 − ROE × Retention Ratio)', u: PCT, dir: 'na', need: 'PL', analytic: true,
  calc: c => { const r = c.get('ROE'), p = c.A('PAT', c.d.pat); if (r.st !== 'OK' || p.v === null) return { st: 'ID', msg: 'Insufficient Data — ROE unavailable.', inputs: [] }; if (p.v <= 0) return { st: 'NM', msg: 'Not Meaningful — company is loss-making.', inputs: [p] }; const b = 1 - c.d.dividends / p.v; const k = r.v / 100 * b; if (k >= 1) return { st: 'NM', msg: 'Not Meaningful — ROE × retention ≥ 1.', inputs: [] }; const v = k / (1 - k) * 100; return { st: 'OK', v, inputs: [c.A('ROE (%)', r.v, 'Derived'), c.A('Retention ratio', b, 'Derived: 1 − dividends ÷ PAT')], steps: 'k = ' + FI.fmtN(r.v / 100, 4) + ' × ' + FI.fmtN(b, 4) + ' = ' + FI.fmtN(k, 4) + '; k ÷ (1 − k) = ' + FI.fmtN(v / 100, 4), approx: false }; },
  m: 'Maximum growth the business can fund from retained profits without raising new equity or changing leverage/margins.', lim: 'Analytical model estimate; assumes constant ratios.' });
def({ id: 'ACCR', n: 'Accruals Ratio (Earnings Quality)', cat: 'H', f: '(Profit After Tax − Operating Cash Flow) ÷ Average Total Assets × 100', u: PCT, dir: 'lo', need: 'CF', analytic: true,
  calc: c => { const p = c.A('Profit after tax', c.d.pat, 'Derived'), o = c.A('Operating cash flow', c.d.cfo); if (p.v === null || o.v === null) return { st: 'ID', msg: 'Insufficient Data — PAT and operating cash flow required.', inputs: [] }; return c.ratio(c.A('PAT − operating cash flow', p.v - o.v, 'Derived'), c.avg('total assets', 'ta'), { mult: 100 }); },
  m: 'Profit not yet backed by cash, scaled by assets. Persistently high positive values warrant a look at the quality of earnings.', lim: 'Analytical indicator, not an accounting ratio.' });
def({ id: 'OI_PBT', n: 'Other Income to Profit Before Tax', cat: 'H', f: 'Other Income ÷ Profit Before Tax × 100', u: PCT, dir: 'lo', need: 'PL', analytic: true,
  calc: c => c.ratio(c.A('Other income', c.d.otherIncome), c.A('Profit before tax', c.d.pbt), { mult: 100, denPos: true }), m: 'How much of profit comes from non-core sources.', lim: 'Not meaningful if PBT ≤ 0.' });
def({ id: 'CMR', n: 'Contribution Margin Ratio', cat: 'H', f: '(Net Sales − Variable Costs) ÷ Net Sales × 100', u: PCT, dir: 'hi', need: 'PL', analytic: true,
  calc: c => { if (!has(c.d.s.variableCosts)) return { st: 'ID', msg: 'Insufficient Data — variable costs not provided (Supplementary information). The application does not guess the fixed/variable split.', inputs: [] }; return c.ratio(c.A('Net sales − variable costs', c.d.sales === null ? null : c.d.sales - c.d.s.variableCosts, 'Derived from user-provided variable costs'), c.A('Net sales', c.d.sales), { mult: 100 }); }, m: 'Share of each rupee of sales left to cover fixed costs and profit.', lim: 'Depends entirely on the user’s fixed/variable split.' });
def({ id: 'BEP', n: 'Break-even Sales', cat: 'H', f: 'Fixed Costs ÷ Contribution Margin Ratio', u: 'amt', dir: 'lo', need: 'PL', analytic: true,
  calc: c => { const m = c.get('CMR'); if (m.st !== 'OK') return { st: 'ID', msg: 'Insufficient Data — contribution margin unavailable.', inputs: [] }; if (!has(c.d.s.fixedCosts)) return { st: 'ID', msg: 'Insufficient Data — fixed costs not provided.', inputs: [] }; if (m.v <= 0) return { st: 'NM', adverse: true, msg: 'Not Meaningful — contribution margin is zero or negative; sales can never cover fixed costs.', inputs: [] }; const v = c.d.s.fixedCosts / (m.v / 100); return { st: 'OK', v, inputs: [c.A('Fixed costs', c.d.s.fixedCosts, 'Supplementary'), c.A('Contribution margin ratio (%)', m.v, 'Derived')], steps: FI.fmtN(c.d.s.fixedCosts) + ' ÷ ' + FI.fmtN(m.v / 100, 4) + ' = ' + FI.fmtN(v) }; }, m: 'Sales needed to cover all fixed costs.', lim: 'Single-product, linear-cost model.' });
def({ id: 'MOS', n: 'Margin of Safety', cat: 'H', f: '(Net Sales − Break-even Sales) ÷ Net Sales × 100', u: PCT, dir: 'hi', need: 'PL', analytic: true,
  calc: c => { const b = c.get('BEP'); if (b.st !== 'OK') return { st: b.st === 'NM' ? 'NM' : 'ID', msg: b.msg, inputs: [] }; return c.ratio(c.A('Net sales − break-even sales', c.d.sales - b.v, 'Derived'), c.A('Net sales', c.d.sales), { mult: 100 }); }, m: 'How far sales can fall before the business starts making a loss.', lim: 'Model estimate.' });

/* ---- I. BANK / NBFC ---- */
const FIR = (id, n, f, u, dir, calc, m, lim) => def({ id, n, cat: 'I', f, u, dir, need: 'BS', fi: 'only', calc, m, lim });
FIR('GNPA', 'Gross NPA Ratio', 'Gross NPA ÷ Gross Advances × 100', PCT, 'lo', c => c.ratio(c.A('Gross NPA', c.d.s.fi_gnpa, 'Supplementary'), c.A('Gross advances', c.d.s.fi_advances, 'Supplementary'), { mult: 100 }), 'Share of the loan book that has turned non-performing.', 'Depends on NPA recognition norms.');
FIR('NNPA', 'Net NPA Ratio', 'Net NPA ÷ Net Advances × 100 (approx. net advances = gross advances − provisions held)', PCT, 'lo', c => { const adv = has(c.d.s.fi_advances) ? c.d.s.fi_advances - z(c.d.s.fi_provNPA) : null; const r = c.ratio(c.A('Net NPA', c.d.s.fi_nnpa, 'Supplementary'), c.A('Net advances (gross − NPA provisions)', adv, 'Derived'), { mult: 100 }); r.approx = true; return r; }, 'Non-performing loans after provisions.', 'Net advances approximated when not reported.');
FIR('PCR', 'Provision Coverage Ratio', 'Provisions against NPAs ÷ Gross NPA × 100', PCT, 'hi', c => c.ratio(c.A('Provisions against NPAs', c.d.s.fi_provNPA, 'Supplementary'), c.A('Gross NPA', c.d.s.fi_gnpa, 'Supplementary'), { mult: 100, zeroOk: 'No gross NPAs.' }), 'How much of bad loans has been provided for.', 'Regulatory provisioning norms vary by asset class.');
FIR('NIM', 'Net Interest Margin', 'Net Interest Income ÷ Average Interest-Earning Assets × 100', PCT, 'hi', c => c.ratio(c.A('Net interest income', c.d.s.fi_nii, 'Supplementary'), c.A('Average interest-earning assets', c.d.s.fi_earningAssets, 'Supplementary'), { mult: 100 }), 'Spread earned on lending/investing assets.', 'Needs average earning assets.');
FIR('COST_INC', 'Cost-to-Income Ratio', 'Operating Expenses ÷ (Net Interest Income + Other Income) × 100', PCT, 'lo', c => c.ratio(c.A('Operating expenses', c.d.s.fi_opex, 'Supplementary'), c.A('Net interest income + other income', has(c.d.s.fi_nii) ? c.d.s.fi_nii + c.d.otherIncome : null, 'Derived'), { mult: 100 }), 'Operating efficiency of a financial institution.', 'Depends on business model.');
FIR('CD', 'Credit-Deposit Ratio', 'Gross Advances ÷ Total Deposits × 100', PCT, 'na', c => c.ratio(c.A('Gross advances', c.d.s.fi_advances, 'Supplementary'), c.A('Total deposits', c.d.s.fi_deposits, 'Supplementary'), { mult: 100 }), 'How much of deposits is deployed as loans (banks).', 'Not applicable to NBFCs without deposits.');
FIR('CRAR', 'Capital Adequacy Ratio (as reported)', 'CRAR as reported by the institution', PCT, 'hi', c => has(c.d.s.fi_crar) ? { st: 'OK', v: num(c.d.s.fi_crar), inputs: [c.A('CRAR reported', c.d.s.fi_crar, 'Supplementary')], steps: 'Reported value — not recomputed (risk-weighted assets are not part of the standard statements).' } : { st: 'ID', msg: 'Insufficient Data — CRAR must be entered as reported; risk-weighted assets are not available.', inputs: [] }, 'Capital held against risk-weighted assets.', 'Regulatory minimums differ by institution category and are not preset here.');

/* --------------------------------------------------------- build analysis */
FI.yearKeys = co => Object.keys((co && co.years) || {}).sort((a, b) => a - b);
FI.yearLabel = k => 'FY ' + (+k - 1) + '-' + String(k).slice(-2);

FI.computeRatios = function (co, S) {
  S = S || FI.DEFAULT_SETTINGS;
  const keys = FI.yearKeys(co); const D = {}, R = {}, C = {};
  keys.forEach(k => D[k] = FI.derive(co.years[k], co, S));
  keys.forEach((k, i) => {
    const pk = i > 0 && (+k - +keys[i - 1] === 1) ? keys[i - 1] : null;   // previous consecutive year only
    const ctx = makeCtx(D[k], pk ? D[pk] : null, co, S); C[k] = ctx; R[k] = {};
    FI.ORDER.forEach(id => { R[k][id] = ctx.get(id); });
  });
  return { keys, D, R, C };
};

/* -------------------------------------------------- classification & trend */
FI.favourable = (def, delta) => { if (def.dir === 'hi' || def.dir === 'range') return delta > 0; if (def.dir === 'lo') return delta < 0; return null; };
FI.trendOf = function (id, series, keys) {
  const def = FI.DEFS[id]; const pts = keys.map((k, i) => ({ k, r: series[i] })).filter(p => p.r && p.r.st === 'OK');
  const t = { n: pts.length };
  if (pts.length < 2) return Object.assign(t, { dir: 'na', fav: 'na', pattern: 'Insufficient history', text: 'Fewer than two comparable years — no trend can be drawn.' });
  const cur = pts[pts.length - 1], prev = pts[pts.length - 2];
  t.cur = cur.r.v; t.prev = prev.r.v; t.abs = cur.r.v - prev.r.v; t.pct = prev.r.v !== 0 ? (t.abs / Math.abs(prev.r.v)) * 100 : null;
  const tol = Math.max(Math.abs(prev.r.v) * 0.02, def.u === PCT ? 0.1 : 0.005);
  t.dir = Math.abs(t.abs) <= tol ? 'flat' : (t.abs > 0 ? 'up' : 'down');
  const fav = t.dir === 'flat' ? null : FI.favourable(def, t.abs);
  t.fav = t.dir === 'flat' ? 'stable' : fav === null ? 'neutral' : fav ? 'favourable' : 'unfavourable';
  // pattern over last up to 5 points
  const v = pts.slice(-5).map(p => p.r.v); const diffs = v.slice(1).map((x, i) => x - v[i]);
  const ups = diffs.filter(x => x > tol).length, downs = diffs.filter(x => x < -tol).length;
  const mean = v.reduce((a, b) => a + b, 0) / v.length; const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) * (b - mean), 0) / v.length);
  const cv = Math.abs(mean) > 1e-9 ? sd / Math.abs(mean) : 0;
  let pattern = 'Broadly stable';
  if (v.length >= 3 && ups === diffs.length) pattern = fav === null && def.dir === 'na' ? 'Continuously rising' : (FI.favourable(def, 1) ? 'Continuous improvement' : 'Continuous deterioration');
  else if (v.length >= 3 && downs === diffs.length) pattern = def.dir === 'na' ? 'Continuously falling' : (FI.favourable(def, -1) ? 'Continuous improvement' : 'Continuous deterioration');
  else if (v.length >= 4 && cv > 0.35 && ups > 0 && downs > 0) pattern = 'Volatile';
  if (fav === false && t.pct !== null && Math.abs(t.pct) >= 25 && pattern.indexOf('Continuous') < 0) pattern = 'Sudden adverse change';
  t.pattern = pattern;
  t.text = (def.dir === 'na' ? 'Moved ' : (t.fav === 'favourable' ? 'Improved ' : t.fav === 'unfavourable' ? 'Weakened ' : 'Little changed ')) + (t.pct === null ? '' : 'by ' + FI.fmtN(Math.abs(t.pct), 1) + '% ') + 'versus the previous year. Pattern over ' + v.length + ' years: ' + pattern.toLowerCase() + '.';
  return t;
};

FI.getBenchmarks = function (co, id, S) {
  const out = { banking: null, industry: null, internal: null };
  const bk = S.banking && S.banking[id]; if (bk && (has(bk.min) || has(bk.max))) out.banking = bk;
  const ind = S.industry && S.industry[co.industry] && S.industry[co.industry][id]; if (ind && has(ind.value)) out.industry = ind;
  const it = co.targets && co.targets[id]; if (has(it)) out.internal = { value: num(it) };
  return out;
};

FI.compare = function (def, val, target) { // better / comparable / weaker
  if (target === null || target === undefined) return null;
  const diff = val - target; const tol = Math.max(Math.abs(target) * 0.05, def.u === PCT ? 0.25 : 0.01);
  if (Math.abs(diff) <= tol) return { diff, verdict: 'comparable' };
  const f = FI.favourable(def, diff);
  return { diff, verdict: f === null ? 'different' : (f ? 'better' : 'weaker') };
};

FI.classify = function (id, r, trend, bench, S, co) {
  const def = FI.DEFS[id]; const reasons = []; let level = 'info';
  if (r.st === 'NA') return { level: 'na', reasons: [r.msg] };
  if (r.st === 'ID') return { level: 'nodata', reasons: [r.msg] };
  if (r.st === 'NM') { if (r.adverse) return { level: 'adverse', reasons: [r.msg] }; return { level: r.nmPositive ? 'strong' : 'info', reasons: [r.msg] }; }
  const v = r.v; const th = (S.thresholds && S.thresholds[id]) || null;
  if (th && def.dir !== 'na') {
    if (def.dir === 'lo') { if (has(th.bad) && v > th.bad) { level = 'adverse'; reasons.push('Above the adverse threshold (' + th.bad + ').'); } else if (has(th.good) && v <= th.good) { level = 'strong'; reasons.push('Within the comfortable level (≤ ' + th.good + ').'); } else level = 'ok'; }
    else { if (has(th.bad) && v < th.bad) { level = 'adverse'; reasons.push('Below the adverse threshold (' + th.bad + ').'); } else if (has(th.high) && v > th.high) { level = 'watch'; reasons.push('Unusually high (above ' + th.high + ') — check for idle or inefficiently deployed assets.'); } else if (has(th.good) && v >= th.good) { level = 'strong'; reasons.push('At or above the comfortable level (≥ ' + th.good + ').'); } else level = 'ok'; }
  }
  const order = ['adverse', 'watch', 'ok', 'strong'];
  const down = () => { const i = order.indexOf(level); if (i >= 0 && i < 3) { /* move one step worse */ } return order[Math.max(0, i - 1)]; };
  if (trend && trend.fav === 'unfavourable' && (trend.pattern === 'Continuous deterioration' || trend.pattern === 'Sudden adverse change')) {
    if (level === 'info') level = 'watch'; else if (level === 'ok' || level === 'strong') level = down();
    reasons.push('Trend: ' + trend.pattern.toLowerCase() + '.');
  }
  if (bench && bench.industry) { const c = FI.compare(def, v, num(bench.industry.value)); if (c && c.verdict === 'weaker') { if (level === 'ok' || level === 'info') level = 'watch'; reasons.push('Weaker than the industry benchmark.'); } else if (c && c.verdict === 'better' && level === 'info') level = 'ok'; }
  if (bench && bench.internal) { const c = FI.compare(def, v, num(bench.internal.value)); if (c && c.verdict === 'weaker') { if (level === 'ok' || level === 'info') level = 'watch'; reasons.push('Weaker than the internal target.'); } }
  if (level === 'info' && def.dir !== 'na' && !th) level = 'info';
  return { level, reasons };
};

/* ----------------------------------------------------------------- scoring */
FI.SCORE_SETS = {
  liq: { name: 'Liquidity', ids: { CR: 2, QR: 1.5, ALR: 1 } },
  sol: { name: 'Solvency', ids: { DE: 1.5, TOL_TNW: 2, PROP: 1, DEBT_EBITDA: 1.5 } },
  prof: { name: 'Profitability', ids: { GPM: 1, NPM: 1.5, EBITDAM: 1, ROCE: 1.5, ROE: 1.5 } },
  eff: { name: 'Operational efficiency', ids: { INVD: 1, DSO: 1, CCC: 1.5, FAT: 1, TAT: 1 } },
  debt: { name: 'Debt servicing', ids: { ICR: 1.5, DSCR: 2, EBITDAICR: 1, DEBT_OCF: 1 } },
  cash: { name: 'Cash flow', ids: { CFNP: 1.5, OCFR: 1, CFADEQ: 1.5, CFM: 1, FCF: 0.5 } }
};
FI.scoreRatio = function (id, r, trend, cl, bench, S) {
  if (r.st === 'NM' && r.adverse) return { s: 0, basis: 'adverse (not meaningful because of negative base)' };
  if (r.st === 'NM' && r.nmPositive) return { s: 100, basis: 'no obligation / nothing to cover' };
  if (r.st !== 'OK') return null;
  const def = FI.DEFS[id], v = r.v, th = S.thresholds && S.thresholds[id];
  const interp = (x, bad, good) => Math.max(0, Math.min(100, (x - bad) / (good - bad) * 100));
  // benchmark takes precedence (industry, then internal)
  const bt = bench && bench.industry ? num(bench.industry.value) : (bench && bench.internal ? num(bench.internal.value) : null);
  if (bt !== null && def.dir !== 'na') { const c = FI.compare(def, v, bt); const rel = bt !== 0 ? Math.abs(c.diff / bt) : Math.abs(c.diff); return { s: c.verdict === 'better' ? 90 : c.verdict === 'comparable' ? 70 : (rel > 0.25 ? 20 : 40), basis: 'benchmark comparison (' + c.verdict + ')' }; }
  if (th && has(th.bad) && has(th.good) && def.dir !== 'na') {
    let s = def.dir === 'lo' ? interp(-v, -th.bad, -th.good) : interp(v, th.bad, th.good);
    if (def.dir === 'range' && has(th.high) && v > th.high) s = Math.min(s, 70);
    return { s: Math.max(0, Math.min(100, s * 0.9 + (s >= 100 ? 10 : 0))), basis: 'thresholds' };
  }
  if (th && has(th.bad) && def.dir !== 'na') { // only a floor (e.g. margin must be > 0)
    const ok = def.dir === 'lo' ? v <= th.bad : v >= th.bad; let s = ok ? 65 : 10;
    if (ok && trend && trend.fav === 'favourable') s = 75; if (ok && trend && trend.fav === 'unfavourable') s = 50; return { s, basis: 'floor threshold + trend' };
  }
  if (trend && trend.n >= 2 && def.dir !== 'na') { const s = trend.fav === 'favourable' ? 75 : trend.fav === 'unfavourable' ? 35 : 60; return { s, basis: 'historical trend only (no threshold or benchmark)' }; }
  return null;
};

FI.scoreAll = function (A, S, weightKey) {
  const W = (S.weights && S.weights[weightKey || 'overall']) || FI.DEFAULT_SETTINGS.weights.overall;
  const cat = {}; let wsum = 0, wavail = 0, acc = 0;
  Object.keys(FI.SCORE_SETS).forEach(ck => {
    const set = FI.SCORE_SETS[ck]; let tw = 0, aw = 0, sc = 0; const items = [];
    Object.keys(set.ids).forEach(id => { const w = set.ids[id]; tw += w; const sr = A.score[id]; if (sr) { aw += w; sc += sr.s * w; items.push({ id, s: sr.s, basis: sr.basis }); } });
    const cov = tw ? aw / tw : 0;
    cat[ck] = { name: set.name, score: (cov >= 0.4 && aw > 0) ? sc / aw : null, coverage: cov, items, weight: W[ck] || 0 };
    wsum += W[ck] || 0;
    if (cat[ck].score !== null) { wavail += W[ck] || 0; acc += cat[ck].score * (W[ck] || 0); }
  });
  const coverage = wsum ? wavail / wsum : 0;
  const overall = wavail > 0 ? acc / wavail : null;
  const conf = coverage >= 0.8 ? 'High' : coverage >= 0.5 ? 'Moderate' : 'Low';
  const risk = overall === null ? 'Not assessable' : overall >= 75 ? 'Low risk' : overall >= 60 ? 'Moderate risk' : overall >= 45 ? 'Elevated risk' : 'High risk';
  return { cat, overall: coverage < 0.4 ? null : overall, indicative: coverage >= 0.4 && coverage < 0.5, coverage, confidence: conf, risk: coverage < 0.4 ? 'Not assessable — insufficient data' : risk, weights: W };
};

/* ------------------------------------------------------------------ analyse */
FI.analyse = function (co, curKey, S) {
  S = S || FI.DEFAULT_SETTINGS;
  const base = FI.computeRatios(co, S); const keys = base.keys;
  const cur = curKey && keys.indexOf(String(curKey)) >= 0 ? String(curKey) : keys[keys.length - 1];
  const idx = keys.indexOf(cur); const showKeys = keys.slice(Math.max(0, idx - 4), idx + 1);
  const A = { co, S, keys, showKeys, cur, prevKey: idx > 0 && (+cur - +keys[idx - 1] === 1) ? keys[idx - 1] : null, D: base.D, R: base.R, C: base.C, trend: {}, bench: {}, cls: {}, score: {}, series: {} };
  if (!cur) return Object.assign(A, { empty: true, flags: [], validation: [], scores: null });
  FI.ORDER.forEach(id => {
    const ser = showKeys.map(k => base.R[k][id]); A.series[id] = ser;
    A.trend[id] = FI.trendOf(id, ser, showKeys);
    A.bench[id] = FI.getBenchmarks(co, id, S);
    const r = base.R[cur][id];
    A.cls[id] = FI.classify(id, r, A.trend[id], A.bench[id], S, co);
    const sc = FI.scoreRatio(id, r, A.trend[id], A.cls[id], A.bench[id], S); if (sc) A.score[id] = sc;
  });
  A.scores = FI.scoreAll(A, S, 'overall');
  A.scoreBanker = FI.scoreAll(A, S, 'banker'); A.scoreBusiness = FI.scoreAll(A, S, 'business'); A.scoreInvestor = FI.scoreAll(A, S, 'investor');
  A.validation = FI.validate(co, cur, S, A);
  A.growth = FI.growth(A);
  A.altman = FI.altman(A);
  A.flags = FI.flags(A);
  return A;
};

/* ---------------------------------------------------------------- growth */
FI.growth = function (A) {
  const items = [['Sales', k => A.D[k].sales], ['Gross profit', k => A.D[k].gp], ['EBITDA', k => A.D[k].ebitda], ['EBIT', k => A.D[k].ebit], ['Net profit', k => A.D[k].pat], ['Total assets', k => A.D[k].ta], ['Debt', k => A.D[k].debt], ['Net worth', k => A.D[k].sf], ['Inventory', k => A.D[k].inventory], ['Receivables', k => A.D[k].receivables], ['Operating cash flow', k => A.D[k].cfo]];
  return items.map(([n, f]) => ({ n, vals: A.showKeys.map(k => { const v = f(k); return v === undefined ? null : v; }), g: A.showKeys.map((k, i) => { if (i === 0) return null; const pk = A.showKeys[i - 1]; if (+k - +pk !== 1) return null; const a = f(k), b = f(pk); if (a === null || a === undefined || b === null || b === undefined) return null; if (b <= 0) return { nm: true, text: 'NM' }; return { pct: (a - b) / b * 100 }; }) }));
};

/* ----------------------------------------------------------------- Altman */
FI.altman = function (A) {
  const co = A.co, d = A.D[A.cur]; const out = { applicable: true, notes: [] };
  if (!d.hasBS || !d.hasPL) return { applicable: false, reason: 'Balance Sheet and Profit and Loss are both required.' };
  if (FI.isFI(co)) return { applicable: false, reason: 'Altman Z-Score models are not designed for banks, NBFCs and other financial institutions.' };
  const mfg = co.industry === 'Manufacturing' || co.nature === 'Manufacturing' || co.type === 'Manufacturing';
  const pub = co.constitution === 'Public Limited';
  const mcap = has(d.s.marketCap) ? num(d.s.marketCap) : (has(d.s.marketPrice) && has(d.s.shares) ? d.s.marketPrice * d.s.shares / mult(co) : null);
  let model;
  if (mfg && pub && mcap !== null) model = 'Z'; else if (mfg) model = 'Z1'; else model = 'Z2';
  out.model = model;
  out.modelName = { Z: 'Original Z-Score (publicly traded manufacturing company)', Z1: 'Z′-Score (private / non-listed manufacturing company)', Z2: 'Z″-Score (non-manufacturing, services, trading and emerging-market companies)' }[model];
  out.why = model === 'Z' ? 'Manufacturing + Public Limited + market capitalisation available.' : model === 'Z1' ? 'Manufacturing company without usable market capitalisation (private or unlisted).' : 'Not a manufacturing company — the manufacturing-calibrated models should not be applied.';
  if (!d.tl || d.tol <= 0) return Object.assign(out, { applicable: false, reason: 'Total liabilities are zero — ratio X4 undefined.' });
  if (d.ta <= 0) return Object.assign(out, { applicable: false, reason: 'Total assets not positive.' });
  const X1 = d.wc / d.ta, X2 = (z(d.b.retainedEarnings) + z(d.b.reserves)) / d.ta, X3 = d.ebit / d.ta, X5 = (d.sales || 0) / d.ta;
  out.notes.push('X2 uses retained earnings + reserves and surplus as a proxy for retained earnings (reserves may include securities premium or revaluation).');
  const x4 = model === 'Z' ? mcap / d.tol : d.sf / d.tol;
  out.inputs = { 'X1 Working capital ÷ Total assets': X1, 'X2 Retained earnings ÷ Total assets': X2, 'X3 EBIT ÷ Total assets': X3, [model === 'Z' ? 'X4 Market value of equity ÷ Total liabilities' : 'X4 Book value of equity ÷ Total liabilities']: x4 };
  if (model !== 'Z2') out.inputs['X5 Sales ÷ Total assets'] = X5;
  let zv, lo, hi;
  if (model === 'Z') { zv = 1.2 * X1 + 1.4 * X2 + 3.3 * X3 + 0.6 * x4 + 1.0 * X5; lo = 1.81; hi = 2.99; out.formula = 'Z = 1.2·X1 + 1.4·X2 + 3.3·X3 + 0.6·X4 + 1.0·X5'; }
  else if (model === 'Z1') { zv = 0.717 * X1 + 0.847 * X2 + 3.107 * X3 + 0.420 * x4 + 0.998 * X5; lo = 1.23; hi = 2.90; out.formula = 'Z′ = 0.717·X1 + 0.847·X2 + 3.107·X3 + 0.420·X4 + 0.998·X5'; }
  else { zv = 6.56 * X1 + 3.26 * X2 + 6.72 * X3 + 1.05 * x4; lo = 1.10; hi = 2.60; out.formula = 'Z″ = 6.56·X1 + 3.26·X2 + 6.72·X3 + 1.05·X4'; }
  out.z = zv; out.lo = lo; out.hi = hi; out.zone = zv < lo ? 'Distress zone' : zv <= hi ? 'Grey zone' : 'Safe zone';
  out.limit = 'Model-based estimate calibrated on US companies of a particular era; it is NOT a credit rating and may not suit Indian companies, new businesses or special circumstances. Use only as one indicator among many.';
  return out;
};

/* ------------------------------------------------------------ validation */
FI.validate = function (co, key, S, A) {
  S = S || FI.DEFAULT_SETTINGS; const out = []; const keys = FI.yearKeys(co);
  const y = co.years[key]; if (!y) return out;
  const D = (A && A.D) || {}; const d = D[key] || FI.derive(y, co, S);
  const idx = keys.indexOf(key); const pk = idx > 0 ? keys[idx - 1] : null; const pd = pk ? (D[pk] || FI.derive(co.years[pk], co, S)) : null;
  const add = (id, group, st, title, msg, extra) => out.push(Object.assign({ id, group, st, title, msg }, extra || {}));
  const tolAbs = (ref) => Math.max(1, Math.abs(ref) * (S.tolerancePct || 0.5) / 100);
  // Balance sheet tally
  if (!d.hasBS) add('bs_tally', 'Balance Sheet', 'na', 'Total Assets = Total Equity & Liabilities', 'Balance Sheet not entered.');
  else { const diff = d.ta - d.tl; if (Math.abs(diff) <= tolAbs(d.ta)) add('bs_tally', 'Balance Sheet', 'pass', 'Total Assets = Total Equity & Liabilities', 'Assets ' + FI.fmtN(d.ta) + ' = Equity & liabilities ' + FI.fmtN(d.tl) + '.', { diff }); else add('bs_tally', 'Balance Sheet', 'error', 'Balance Sheet does not tally', 'Total assets ' + FI.fmtN(d.ta) + ' vs equity & liabilities ' + FI.fmtN(d.tl) + '. Difference = ' + FI.fmtN(diff) + '. No figure has been adjusted — please correct the entries or record an explanation.', { diff }); }
  if (d.hasBS && has(d.b.sfReported) && d.sfCalc !== 0) { const df = d.sfCalc - num(d.b.sfReported); add('sf_x', 'Balance Sheet', Math.abs(df) <= tolAbs(d.sfCalc) ? 'pass' : 'warn', 'Shareholders’ funds cross-check', Math.abs(df) <= tolAbs(d.sfCalc) ? 'Components agree with reported shareholders’ funds.' : 'Share capital + reserves + retained earnings (' + FI.fmtN(d.sfCalc) + ') differ from reported shareholders’ funds (' + FI.fmtN(num(d.b.sfReported)) + ') by ' + FI.fmtN(df) + '.'); }
  if (d.hasBS) {
    const neg = []; ['tradeReceivables', 'cashInHand', 'bankBalances', 'tradePayables', 'stBorrowings', 'ltBorrowings', 'shareCapital', 'rawMaterials', 'finishedGoods'].forEach(k => { if (z(d.b[k]) < 0) neg.push(FI.labelOf(k)); });
    if (d.sf < 0) neg.push('Shareholders’ funds (negative net worth)'); if (d.wc < 0) neg.push('Working capital');
    add('neg', 'Other checks', neg.length ? 'warn' : 'pass', 'Negative balances', neg.length ? 'Negative values need an explanation: ' + neg.join('; ') + '.' : 'No unexpected negative balances.');
    const b2 = d.b; const bad = []; if (d.sf !== 0 && has(b2.sfReported) === false && d.sfCalc === 0) bad.push('shareholders’ funds'); if (bad.length) add('miss_bs', 'Other checks', 'warn', 'Missing balance sheet information', 'Not entered: ' + bad.join(', ') + '.');
  }
  // P&L
  if (!d.hasPL) add('pl_any', 'Profit and Loss', 'na', 'Profit and Loss checks', 'Profit and Loss Account not entered.');
  else {
    add('pl_rev', 'Profit and Loss', d.sales === null || d.sales <= 0 ? 'error' : 'pass', 'Revenue from operations', d.sales === null ? 'Revenue not entered.' : d.sales <= 0 ? 'Revenue is zero or negative.' : 'Revenue present.');
    const pStk = z(d.p.openingInv) !== 0 || z(d.p.closingInv) !== 0;
    if (d.hasBS && d.inventory > 0 && has(d.p.closingInv)) { const df = d.inventory - num(d.p.closingInv); add('stock', 'Profit and Loss', Math.abs(df) <= tolAbs(d.inventory) ? 'pass' : 'warn', 'Closing stock agrees with Balance Sheet inventory', Math.abs(df) <= tolAbs(d.inventory) ? 'Closing inventory agrees.' : 'P&L closing inventory ' + FI.fmtN(num(d.p.closingInv)) + ' differs from Balance Sheet inventory ' + FI.fmtN(d.inventory) + ' by ' + FI.fmtN(df) + '.'); }
    else if (d.hasBS && d.inventory > 0 && !has(d.p.closingInv)) add('stock', 'Profit and Loss', 'warn', 'Closing stock not entered in P&L', 'Balance Sheet shows inventory but P&L closing inventory is blank; COGS may be overstated.');
    if (pd && pd.hasBS && has(d.p.openingInv) && Math.abs(num(d.p.openingInv) - pd.inventory) > tolAbs(pd.inventory)) add('openstock', 'Profit and Loss', 'warn', 'Opening stock vs previous year closing', 'Opening inventory ' + FI.fmtN(num(d.p.openingInv)) + ' differs from previous year’s closing inventory ' + FI.fmtN(pd.inventory) + '.');
    if (d.cogs < 0) add('cogs', 'Profit and Loss', 'error', 'Cost of goods sold is negative', 'Check opening/closing stock and purchases.'); else add('cogs', 'Profit and Loss', 'pass', 'Cost of goods sold', 'COGS = opening stock + purchases + direct + manufacturing expenses − closing stock = ' + FI.fmtN(d.cogs) + '.');
    if (d.sales !== null && d.gp < 0) add('gp', 'Profit and Loss', 'warn', 'Negative gross profit', 'COGS exceeds sales; check classification of costs.');
    if (d.pbtCalc !== null && has(d.p.pbtReported)) { const df = d.pbtCalc - num(d.p.pbtReported); add('pbt', 'Profit and Loss', Math.abs(df) <= tolAbs(d.pbtCalc) ? 'pass' : 'warn', 'Profit before tax: calculated vs reported', Math.abs(df) <= tolAbs(d.pbtCalc) ? 'Calculated PBT agrees with reported.' : 'Calculated PBT ' + FI.fmtN(d.pbtCalc) + ' vs reported ' + FI.fmtN(num(d.p.pbtReported)) + ' (difference ' + FI.fmtN(df) + '). Reported PBT is used in ratios. Possible missing expense/income heads or classification differences.'); }
    else add('pbt', 'Profit and Loss', 'na', 'Profit before tax cross-check', 'Reported PBT not entered — calculated PBT used.');
    if (d.patCalc !== null && has(d.p.patReported)) { const df = d.patCalc - num(d.p.patReported); add('pat', 'Profit and Loss', Math.abs(df) <= tolAbs(d.patCalc) ? 'pass' : 'warn', 'Profit after tax: calculated vs reported', Math.abs(df) <= tolAbs(d.patCalc) ? 'Calculated PAT agrees with reported.' : 'Calculated PAT ' + FI.fmtN(d.patCalc) + ' vs reported ' + FI.fmtN(num(d.p.patReported)) + ' (difference ' + FI.fmtN(df) + ').'); }
    if (d.dep === 0) add('dep', 'Profit and Loss', 'warn', 'Depreciation', 'No depreciation entered although fixed assets exist — EBIT/profit may be overstated.');
    if (d.pbt !== null && d.pbt > 0 && d.tax === 0) add('tax', 'Profit and Loss', 'warn', 'Tax', 'Profit is positive but no tax expense entered.'); else if (d.pbt !== null && d.pbt > 0) add('tax', 'Profit and Loss', 'pass', 'Tax', 'Tax expense entered (effective rate ' + FI.fmtN(d.tax / d.pbt * 100, 1) + '%).');
    if (d.finance === 0 && d.debt > 0) add('fin', 'Profit and Loss', 'warn', 'Finance costs', 'Borrowings exist but finance costs are nil.');
  }
  // Cash flow
  if (!d.hasCF) add('cf_any', 'Cash Flow', 'na', 'Cash flow checks', 'Cash Flow Statement not entered.');
  else {
    if (d.netCash !== null && d.openCash !== null && d.closeCash !== null) { const df = d.openCash + d.netCash - d.closeCash; add('cf_tally', 'Cash Flow', Math.abs(df) <= tolAbs(d.closeCash) ? 'pass' : 'error', 'Opening cash + net change = closing cash', Math.abs(df) <= tolAbs(d.closeCash) ? 'Reconciles: ' + FI.fmtN(d.openCash) + ' + ' + FI.fmtN(d.netCash) + ' = ' + FI.fmtN(d.closeCash) + '.' : 'Opening ' + FI.fmtN(d.openCash) + ' + net change ' + FI.fmtN(d.netCash) + ' = ' + FI.fmtN(d.openCash + d.netCash) + ' but closing cash is ' + FI.fmtN(d.closeCash) + ' (difference ' + FI.fmtN(df) + ').', { diff: df }); }
    else add('cf_tally', 'Cash Flow', 'na', 'Opening cash + net change = closing cash', 'Operating, investing, financing totals and opening/closing cash are all needed for this check.');
    if (d.closeCash !== null && d.hasBS) { const df = d.closeCash - d.cashEq; add('cf_bs', 'Cash Flow', Math.abs(df) <= tolAbs(d.cashEq || d.closeCash) ? 'pass' : 'warn', 'Closing cash vs Balance Sheet cash & bank', Math.abs(df) <= tolAbs(d.cashEq || d.closeCash) ? 'Agrees with Balance Sheet.' : 'Cash flow closing cash ' + FI.fmtN(d.closeCash) + ' vs balance-sheet cash and bank ' + FI.fmtN(d.cashEq) + ' (may differ if overdrafts or cash equivalents are treated differently).'); }
    if (d.cfo !== null && d.pat !== null && d.pat > 0 && d.cfo < 0) add('cf_profit', 'Cash Flow', 'warn', 'Profit vs operating cash flow', 'Profit is positive but operating cash flow is negative.');
    if (d.cfo !== null && d.pat !== null && d.pat > 0 && d.cfo > 0 && d.cfo < 0.5 * d.pat) add('cf_profit', 'Cash Flow', 'warn', 'Profit vs operating cash flow', 'Operating cash flow is less than half of profit after tax.');
  }
  // Cross-year analytics
  if (!pd) add('prev', 'Other checks', 'info', 'Comparative information', 'No previous-year statements available — averages use closing balances only and trends cannot be drawn.', { st: 'warn' });
  else {
    add('prev', 'Other checks', 'pass', 'Comparative information', 'Previous year (' + FI.yearLabel(pk) + ') available.');
    if (+key - +pk !== 1) add('gap', 'Other checks', 'warn', 'Non-consecutive years', 'There is a gap between ' + FI.yearLabel(pk) + ' and ' + FI.yearLabel(key) + '; year-on-year comparisons are suppressed.');
    const chg = (a, b) => (b && b > 0 && a !== null && a !== undefined) ? (a - b) / b * 100 : null;
    const sal = d.hasPL && pd.hasPL ? chg(d.sales, pd.sales) : null;
    if (d.hasBS && pd.hasBS && pd.ta > 0 && d.ta > 0) { const r = d.ta / pd.ta; if (r > 50 || r < 0.02) add('units', 'Other checks', 'error', 'Possible unit mismatch', 'Total assets changed by a factor of ' + FI.fmtN(r, 1) + ' versus the previous year — figures may be entered in different units (rupees / thousands / lakhs / crores).'); else add('units', 'Other checks', 'pass', 'Units consistency', 'No sign of unit mismatch between years.'); }
    const unusual = [];
    const big = (label, a, b) => { const c = chg(a, b); if (c !== null && Math.abs(c) >= 50 && Math.abs(a - b) > 0.01 * Math.max(d.ta || 0, d.sales || 0)) unusual.push(label + ' ' + (c > 0 ? '+' : '') + FI.fmtN(c, 0) + '%'); };
    if (d.hasPL && pd.hasPL) { big('Sales', d.sales, pd.sales); big('Employee cost', z(d.p.employee), z(pd.p.employee)); big('Finance cost', d.finance, pd.finance); }
    if (d.hasBS && pd.hasBS) { big('Total assets', d.ta, pd.ta); big('Receivables', d.receivables, pd.receivables); big('Inventory', d.inventory, pd.inventory); big('Borrowings', d.debt, pd.debt); }
    add('yoy', 'Other checks', unusual.length ? 'warn' : 'pass', 'Unusual year-on-year variations (≥ 50%)', unusual.length ? unusual.join('; ') + '. Please confirm these are genuine.' : 'No unusually large movements.');
    if (sal !== null && d.hasBS && pd.hasBS) {
      const rc = chg(d.receivables, pd.receivables), ic = chg(d.inventory, pd.inventory), dc = chg(d.debt, pd.debt);
      if (rc !== null && rc > 20 && rc > sal + 15) add('deb', 'Other checks', 'warn', 'Sudden increase in debtors', 'Receivables grew ' + FI.fmtN(rc, 0) + '% while sales grew ' + FI.fmtN(sal, 0) + '%.');
      if (ic !== null && ic > 20 && d.cogs && pd.cogs && ic > chg(d.cogs, pd.cogs) + 15) add('inv', 'Other checks', 'warn', 'Inventory accumulation', 'Inventory grew ' + FI.fmtN(ic, 0) + '% against cost of goods sold growth of ' + FI.fmtN(chg(d.cogs, pd.cogs), 0) + '%.');
      if (dc !== null && dc > 25 && dc > sal + 15) add('bor', 'Other checks', 'warn', 'Significant growth in borrowings', 'Borrowings grew ' + FI.fmtN(dc, 0) + '% against sales growth of ' + FI.fmtN(sal, 0) + '%.');
    }
    if (d.hasPL && pd.hasPL && d.pat !== null && pd.pat !== null && pd.pat > 0 && d.pat < pd.pat * 0.7) add('prof', 'Other checks', 'warn', 'Declining profitability', 'PAT fell ' + FI.fmtN((pd.pat - d.pat) / pd.pat * 100, 0) + '% versus the previous year.');
  }
  // related party, classification
  const rp = num(d.s.relatedParty); if (rp !== null && d.ta > 0 && Math.abs(rp) > 0.1 * d.ta) add('rp', 'Other checks', 'warn', 'Related-party balances', 'Related-party balances are ' + FI.fmtN(Math.abs(rp) / d.ta * 100, 0) + '% of total assets — review for unusual exposure.'); else if (rp !== null) add('rp', 'Other checks', 'pass', 'Related-party balances', 'Related-party balances disclosed and not unusually large.'); else add('rp', 'Other checks', 'na', 'Related-party balances', 'Information unavailable (not entered).');
  if (d.hasBS) { const cls = []; if (d.hasPL && d.sales > 0 && d.receivables > d.sales * 1.5) cls.push('Trade receivables exceed 150% of annual sales'); if (z(d.b.stBorrowings) === 0 && z(d.b.ltBorrowings) === 0 && d.finance > 0) cls.push('Finance costs exist but no borrowings are shown'); if (z(d.b.otherCL) > 0.5 * d.cl && d.cl > 0) cls.push('Other current liabilities exceed half of current liabilities (possible classification issue)'); add('class', 'Other checks', cls.length ? 'warn' : 'pass', 'Possible classification errors', cls.length ? cls.join('; ') + '.' : 'No obvious classification anomalies.'); }
  const miss = []; if (d.hasBS && !d.hasPL) miss.push('Profit and Loss'); if (d.hasPL && !d.hasBS) miss.push('Balance Sheet'); if (!d.hasCF) miss.push('Cash Flow Statement');
  add('miss', 'Other checks', miss.length ? 'warn' : 'pass', 'Missing financial statements', miss.length ? 'Not entered: ' + miss.join(', ') + '. Ratios that depend on them show “Insufficient Data”.' : 'All three statements present.');
  const o = y.explanations || {}; out.forEach(c => { if (o[c.id] && (c.st === 'warn' || c.st === 'error')) c.explained = o[c.id]; });
  return out;
};

/* ------------------------------------------------------------------ flags */
FI.flags = function (A) {
  const f = []; const d = A.D[A.cur]; const R = A.R[A.cur]; const add = (sev, code, title, detail, ratio) => f.push({ sev, code, title, detail, ratio });
  const ok = id => R[id] && R[id].st === 'OK';
  if (d.hasBS && d.sf < 0) add('critical', 'NEG_NW', 'Negative net worth', 'Accumulated losses exceed owners’ capital (net worth ' + FI.fmtN(d.sf) + ').', 'DE');
  else if (d.hasBS && d.tnw < 0) add('high', 'NEG_TNW', 'Negative tangible net worth', 'After deducting intangible assets, owners’ funds are negative.', 'TOL_TNW');
  if (d.hasPL && d.ebitda !== null && d.ebitda < 0) add('critical', 'NEG_EBITDA', 'Negative EBITDA', 'Operations do not generate positive cash profit.', 'EBITDAM');
  if (d.hasPL && d.pat !== null && d.pat < 0) add('high', 'LOSS', 'Net loss for the year', 'Profit after tax is ' + FI.fmtN(d.pat) + '.', 'NPM');
  if (ok('ICR') && R.ICR.v < 1) add('critical', 'ICR<1', 'Interest not covered by operating profit', 'Interest coverage is ' + FI.fmtN(R.ICR.v) + 'x (below 1.0x).', 'ICR');
  else if (ok('ICR') && R.ICR.v < ((A.S.thresholds.ICR || {}).bad || 1.5)) add('high', 'ICR_LOW', 'Thin interest coverage', 'Interest coverage is ' + FI.fmtN(R.ICR.v) + 'x.', 'ICR');
  if (ok('DSCR') && R.DSCR.v < 1) add('critical', 'DSCR<1', 'Cash flow insufficient for debt service', 'DSCR is ' + FI.fmtN(R.DSCR.v) + 'x (below 1.0x).', 'DSCR');
  if (ok('CR') && R.CR.v < 1) add('high', 'CR<1', 'Current liabilities exceed current assets', 'Current ratio is ' + FI.fmtN(R.CR.v) + 'x.', 'CR');
  if (ok('TOL_TNW') && A.S.banking.TOL_TNW && has(A.S.banking.TOL_TNW.max) && R.TOL_TNW.v > A.S.banking.TOL_TNW.max) add('high', 'TOL', 'Gearing above banking reference', 'TOL/TNW is ' + FI.fmtN(R.TOL_TNW.v) + 'x versus reference maximum ' + A.S.banking.TOL_TNW.max + 'x.', 'TOL_TNW');
  if (d.hasCF && d.cfo !== null && d.cfo < 0) add('high', 'CFO<0', 'Negative operating cash flow', 'Operations consumed cash (' + FI.fmtN(d.cfo) + ').', 'CFNP');
  if (d.hasCF && d.cfo !== null && d.pat !== null && d.pat > 0 && d.cfo < 0) add('high', 'PROFIT_NO_CASH', 'Profit without cash', 'Profit is positive but operating cash flow is negative — check receivables, inventory and quality of earnings.', 'CFNP');
  const ser = id => A.series[id].map(r => r && r.st === 'OK' ? r.v : null);
  const consecNeg = A.showKeys.length >= 3 && A.showKeys.slice(-3).every(k => A.D[k].hasCF && A.D[k].cfo !== null && A.D[k].cfo < 0 && A.D[k].pat !== null && A.D[k].pat > 0);
  if (consecNeg) add('critical', 'PERSIST_NEG_CFO', 'Profit positive but operating cash flow negative for three years', 'A persistent gap between profit and cash may indicate aggressive revenue recognition or locked-up working capital.', 'CFNP');
  ['DSO', 'INVD'].forEach(id => { const t = A.trend[id]; if (t && t.fav === 'unfavourable' && t.pct !== null && t.pct > 20) add('medium', id + '_UP', (id === 'DSO' ? 'Debtor days lengthening' : 'Inventory days lengthening'), FI.DEFS[id].n + ' rose ' + FI.fmtN(t.pct, 0) + '% to ' + FI.fmtN(t.cur, 0) + ' days.', id); });
  ['GPM', 'EBITDAM', 'NPM'].forEach(id => { const t = A.trend[id]; if (t && t.n >= 3 && t.pattern === 'Continuous deterioration') add('medium', id + '_DET', FI.DEFS[id].n + ' deteriorating', 'Falling every year over the last ' + Math.min(t.n, 5) + ' years.', id); });
  const sg = A.growth.find(g => g.n === 'Sales'); if (sg) { const last = sg.g[sg.g.length - 1]; if (last && last.pct !== undefined && last.pct < 0) add('medium', 'SALES_DOWN', 'Sales declined', 'Sales fell ' + FI.fmtN(Math.abs(last.pct), 1) + '% versus the previous year.', 'NPM'); }
  const dg = A.growth.find(g => g.n === 'Debt'); if (dg && sg) { const l = dg.g[dg.g.length - 1], s = sg.g[sg.g.length - 1]; if (l && s && l.pct > 25 && s.pct !== undefined && l.pct > s.pct + 15) add('medium', 'DEBT_FAST', 'Borrowings growing faster than sales', 'Debt +' + FI.fmtN(l.pct, 0) + '% vs sales ' + FI.fmtN(s.pct, 0) + '%.', 'DE'); }
  if (A.altman && A.altman.applicable && A.altman.zone === 'Distress zone') add('high', 'Z_DIST', 'Altman model in distress zone', A.altman.modelName + ' = ' + FI.fmtN(A.altman.z) + ' (model-based estimate, not a rating).', 'DUP_ROE');
  A.validation.filter(v => v.st === 'error').forEach(v => add('high', 'VAL_' + v.id, 'Data validation error: ' + v.title, v.msg));
  const sevO = { critical: 0, high: 1, medium: 2, info: 3 }; f.sort((a, b) => sevO[a.sev] - sevO[b.sev]);
  return f;
};

/* ------------------------------------------------------ perspective verdicts */
FI.bankerConclusion = function (A) {
  const sc = A.scoreBanker, d = A.D[A.cur], fl = A.flags, crit = fl.filter(x => x.sev === 'critical').length, high = fl.filter(x => x.sev === 'high').length;
  let c, why = [];
  if (sc.overall === null || sc.coverage < 0.5) { c = 'Insufficient information for assessment'; why.push('Only ' + Math.round(sc.coverage * 100) + '% of the banker-weighted analysis could be computed; key statements or supplementary figures are missing.'); }
  else if (sc.overall < 40 || crit >= 2 || (d.hasBS && d.sf < 0)) { c = 'High financial risk'; why.push('Indicative banker score ' + FI.fmtN(sc.overall, 0) + '/100 with ' + crit + ' critical and ' + high + ' high-severity warning(s).'); }
  else if (sc.overall < 55 || crit === 1 || high >= 3) { c = 'Requires close monitoring'; why.push('Indicative banker score ' + FI.fmtN(sc.overall, 0) + '/100; ' + (crit ? 'a critical warning exists; ' : '') + high + ' high-severity warning(s).'); }
  else if (sc.overall < 70 || high >= 1) { c = 'Satisfactory with certain weaknesses'; why.push('Indicative banker score ' + FI.fmtN(sc.overall, 0) + '/100 with some weaknesses to address.'); }
  else { c = 'Financially satisfactory'; why.push('Indicative banker score ' + FI.fmtN(sc.overall, 0) + '/100 and no critical or high-severity warnings.'); }
  Object.keys(sc.cat).forEach(k => { const x = sc.cat[k]; if (x.score !== null) why.push(x.name + ': ' + FI.fmtN(x.score, 0) + '/100.'); else why.push(x.name + ': not assessable (insufficient data).'); });
  return { conclusion: c, reasons: why, disclaimer: 'This is a financial-statement based indication only. It is NOT a credit decision. Purpose of finance, management quality, conduct of accounts, security, repayment source and business viability must be assessed separately.' };
};
FI.managementConclusion = function (A) {
  const sc = A.scoreBusiness; let c;
  if (sc.overall === null) c = 'Insufficient information for assessment'; else if (sc.overall >= 75) c = 'Operationally sound — focus on sustaining margins and funding growth'; else if (sc.overall >= 60) c = 'Reasonably healthy with identifiable efficiency gaps'; else if (sc.overall >= 45) c = 'Performance needs attention in several areas'; else c = 'Business is under financial stress — corrective action is needed';
  return { conclusion: c, score: sc };
};
FI.investorConclusion = function (A) {
  const sc = A.scoreInvestor; const R = A.R[A.cur]; const str = [], weak = [], growth = [], sust = [], risks = [], val = [];
  Object.keys(A.cls).forEach(id => { const cl = A.cls[id].level, def = FI.DEFS[id]; if (['A', 'B', 'C', 'E', 'G'].indexOf(def.cat) < 0) return; if (cl === 'strong') str.push(def.n); if (cl === 'adverse') weak.push(def.n); });
  A.growth.forEach(g => { const l = g.g[g.g.length - 1]; if (l && l.pct !== undefined && ['Sales', 'Net profit', 'EBITDA', 'Net worth'].indexOf(g.n) >= 0) growth.push(g.n + ': ' + (l.pct >= 0 ? '+' : '') + FI.fmtN(l.pct, 1) + '% YoY'); });
  A.flags.filter(f => f.sev === 'critical' || f.sev === 'high').forEach(f => risks.push(f.title));
  if (R.CFNP.st === 'OK' && R.CFNP.v < 0.7) sust.push('Cash conversion of profit is weak (' + FI.fmtN(R.CFNP.v) + 'x).'); if (R.DEBT_EBITDA.st === 'OK' && R.DEBT_EBITDA.v > 4) sust.push('Debt is ' + FI.fmtN(R.DEBT_EBITDA.v, 1) + ' times EBITDA.'); if (R.FCF.st === 'OK' && R.FCF.v < 0) sust.push('Free cash flow is negative.');
  if (['PE', 'PB', 'EV_EBITDA'].every(id => R[id].st !== 'OK')) val.push('No market price / share data entered — valuation ratios are Not Available. Valuation cannot be assessed.'); else val.push('Valuation ratios rely on externally supplied market prices and share counts that this application cannot verify.');
  val.push('Book-value-based measures may differ widely from market value or realisable value.');
  return { score: sc, strengths: str.slice(0, 8), weaknesses: weak.slice(0, 8), growth, sustainability: sust, valuation: val, risks: risks.slice(0, 8), disclaimer: 'This is not investment advice and carries no buy, hold or sell recommendation. It describes financial-statement characteristics only.' };
};

/* ------------------------------------------------------------- what-if */
/* Applies assumptions to a COPY of the selected year and returns the simulated year record.
 * Balancing convention (disclosed in UI): every change in profit, working capital, debt or equity is absorbed by cash & bank balances,
 * so the simulated balance sheet continues to balance. Cash can go negative — that is flagged, not hidden. */
FI.simulate = function (co, key, ad, S) {
  const y0 = JSON.parse(JSON.stringify(co.years[key])); const y = y0; const b = y.bs = y.bs || {}, p = y.pl = y.pl || {}, c = y.cf = y.cf || {}, s = y.sup = y.sup || {};
  const base = FI.derive(co.years[key], co, S); const notes = []; let dCash = 0, dPAT = 0;
  const taxRate = has(s.taxRate) ? num(s.taxRate) / 100 : (base.pbt > 0 && base.tax > 0 ? base.tax / base.pbt : 0);
  const rev0 = z(p.revenue); const days = S.daysInYear || 365;
  let dRec = 0, dInv = 0, dPay = 0, dPBT = 0;
  const sc = (k, f) => { if (has(b[k])) b[k] = num(b[k]) * f; };
  // 1. sales growth: revenue, COGS (variable), working capital move with activity
  if (ad.salesPct) { const f = 1 + ad.salesPct / 100; const sales1 = rev0 * f;
    const cogs0 = base.cogs; const cogsNew = cogs0 * f; const dCOGS = cogsNew - cogs0;
    p.revenue = sales1; if (has(p.directExp)) p.directExp = z(p.directExp) * f; if (has(p.purchases)) p.purchases = z(p.purchases) * f; if (has(p.mfgExp)) p.mfgExp = z(p.mfgExp) * f;
    dPBT += (sales1 - rev0) - dCOGS;
    if (ad.wcFollows !== false) { dRec += z(b.tradeReceivables) * (f - 1); b.tradeReceivables = z(b.tradeReceivables) * f; dInv += base.inventory * (f - 1); ['rawMaterials', 'wip', 'finishedGoods', 'stockInTrade', 'inventoryTotal'].forEach(k => sc(k, f)); dPay += z(b.tradePayables) * (f - 1); b.tradePayables = z(b.tradePayables) * f; }
    notes.push('Sales ' + (ad.salesPct > 0 ? '+' : '') + ad.salesPct + '%: cost of goods sold treated as fully variable, operating expenses fixed' + (ad.wcFollows !== false ? '; receivables, inventory and payables scale with activity.' : '; working capital held constant.')); }
  // 2. gross margin improvement (percentage points of sales)
  if (ad.gpmPts) { const sales = z(p.revenue); const delta = sales * ad.gpmPts / 100; if (has(p.directExp) || has(p.purchases) || has(p.mfgExp)) { const tgt = (has(p.purchases) ? 'purchases' : has(p.directExp) ? 'directExp' : 'mfgExp'); p[tgt] = z(p[tgt]) - delta; } else p.directExp = -delta; dPBT += delta; notes.push('Gross margin ' + (ad.gpmPts > 0 ? '+' : '') + ad.gpmPts + ' percentage points of sales, applied by changing direct cost.'); }
  // 3. opex reduction
  if (ad.opexPct) { const opex0 = z(p.employee) + z(p.admin) + z(p.selling) + z(p.repairs) + z(p.powerFuel); const delta = opex0 * ad.opexPct / 100; ['employee', 'admin', 'selling', 'repairs', 'powerFuel'].forEach(k => { if (has(p[k])) p[k] = z(p[k]) * (1 - ad.opexPct / 100); }); dPBT += delta; notes.push('Operating expenses reduced ' + ad.opexPct + '% (across all heads).'); }
  // 4. interest cost increase (percentage points on average interest-bearing debt)
  if (ad.intPts) { const delta = base.debt * ad.intPts / 100; p.financeCosts = z(p.financeCosts) + delta; if (has(p.interestExpenses)) p.interestExpenses = z(p.interestExpenses) + delta; if (has(s.interestTermDebt)) s.interestTermDebt = z(s.interestTermDebt) + (z(b.ltBorrowings) + z(b.currMatLTD)) * ad.intPts / 100; dPBT -= delta; notes.push('Interest rate +' + ad.intPts + ' percentage point(s) applied to year-end interest-bearing debt of ' + FI.fmtN(base.debt) + '.'); }
  // 5. debtor days reduction
  if (ad.dsoDays) { const sales = z(p.revenue); const cut = Math.min(z(b.tradeReceivables), sales / days * ad.dsoDays); b.tradeReceivables = z(b.tradeReceivables) - cut; dRec -= cut; notes.push('Debtor collection period reduced by ' + ad.dsoDays + ' days (receivables fall by ' + FI.fmtN(cut) + ').'); }
  // 6. inventory reduction
  if (ad.invPct) { const f = 1 - ad.invPct / 100; dInv -= base.inventory * ad.invPct / 100; ['rawMaterials', 'wip', 'finishedGoods', 'stockInTrade', 'inventoryTotal'].forEach(k => sc(k, f)); notes.push('Inventory reduced ' + ad.invPct + '% — assumed to be liquidated at book value (no write-down).'); }
  // P&L effect → PAT
  const tax = dPBT > 0 ? dPBT * taxRate : dPBT * taxRate; dPAT = dPBT - tax;
  if (has(p.pbtReported)) p.pbtReported = num(p.pbtReported) + dPBT; if (has(p.patReported)) p.patReported = num(p.patReported) + dPAT; p.tax = z(p.tax) + tax;
  b.retainedEarnings = z(b.retainedEarnings) + dPAT;
  if (dPBT !== 0 && taxRate) notes.push('Tax effect of changed profit calculated at ' + FI.fmtN(taxRate * 100, 1) + '%.');
  dCash += dPAT - dRec - dInv + dPay;
  // 7. equity infusion
  if (ad.equity) { b.shareCapital = z(b.shareCapital) + ad.equity; if (ad.equityUse === 'repay') { const rep = Math.min(ad.equity, z(b.stBorrowings)); b.stBorrowings = z(b.stBorrowings) - rep; dCash += ad.equity - rep; notes.push('Equity of ' + FI.fmtN(ad.equity) + ' introduced; ' + FI.fmtN(rep) + ' used to repay short-term borrowings.'); } else { dCash += ad.equity; notes.push('Equity of ' + FI.fmtN(ad.equity) + ' introduced and held as cash/bank balance.'); } }
  // 8. convert ST borrowings to LT
  if (ad.convPct) { const mv = z(b.stBorrowings) * ad.convPct / 100; b.stBorrowings = z(b.stBorrowings) - mv; b.ltBorrowings = z(b.ltBorrowings) + mv; notes.push(ad.convPct + '% of short-term borrowings (' + FI.fmtN(mv) + ') converted to long-term borrowings; no change to total debt.'); }
  b.bankBalances = z(b.bankBalances) + dCash;
  // cash-flow statement
  if (has(c.cfo)) { c.cfo = num(c.cfo) + dPAT - dRec - dInv + dPay; if (has(c.closingCash)) c.closingCash = num(c.closingCash) + dCash; }
  if (ad.equity && has(c.cff)) c.cff = num(c.cff) + ad.equity - (ad.equityUse === 'repay' ? Math.min(ad.equity, z(co.years[key].bs.stBorrowings)) : 0);
  if (ad.equity && ad.equityUse === 'repay') { c.loanRepayments = z(c.loanRepayments) + Math.min(ad.equity, z(co.years[key].bs.stBorrowings)); }
  if (b.bankBalances < 0) notes.push('WARNING: simulated bank balance is negative (' + FI.fmtN(b.bankBalances) + '). This implies additional funding would be needed.');
  const sim = JSON.parse(JSON.stringify(co)); sim.years = Object.assign({}, co.years); sim.years[key] = y;
  return { sim, notes, dCash, dPAT, dPBT };
};

FI.toBase = (co, v) => v;   // reserved: values are kept in the company's entry unit

root.FI = FI;
if (typeof module !== 'undefined' && module.exports) module.exports = FI;
})(typeof window !== 'undefined' ? window : globalThis);
