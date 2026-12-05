/* FINANCIAL INTELLIGENCE 360° — rule-based interpretation, diagnosis and corrective-action library.
 * Everything here is deterministic and works offline. Text is generated from the numbers; nothing is invented. */
(function (root) {
'use strict';
const FI = root.FI;
const f1 = (v, d) => FI.fmtN(v, d === undefined ? 2 : d);

/* --------------------------------------------------------- grouping of ratios */
const G = {
  liquidity: ['CR', 'QR', 'ALR', 'CASHR', 'WC', 'WC_TA', 'NWC_S', 'CA_TA', 'INV_CA', 'REC_CA', 'CASH_CA'],
  leverage: ['DE', 'TD_TA', 'TOL_TNW', 'LTD_E', 'PROP', 'GEAR', 'DEBT_CAP', 'DEBT_EBITDA', 'FINLEV', 'EQMULT'],
  profit: ['GPM', 'NPM', 'OPM', 'EBITDAM', 'EBITM', 'ROCE', 'ROE', 'ROA', 'ROI', 'RONW', 'OPEXR', 'INTCOST', 'ETR', 'CASHPM', 'DUP_NPM', 'DUP_ROE', 'SGR', 'CMR', 'BEP', 'MOS', 'OI_PBT'],
  collection: ['DEBT', 'DSO'], inventory: ['INVT', 'INVD'], payables: ['CRT', 'DPO'], asset: ['FAT', 'TAT', 'WCT', 'CET', 'DUP_TAT', 'DUP_EM'], cycle: ['OC', 'CCC'],
  coverage: ['ICR', 'EBITDAICR', 'DSCR', 'FCCR', 'DEBT_OCF', 'EBITDA_TD', 'OCFACL'],
  cash: ['CFTD', 'CFD', 'OCFR', 'CFNP', 'FCF', 'CFM', 'CFADEQ', 'OCFTA', 'ACCR'],
  market: ['EPS', 'PE', 'BVPS', 'PB', 'DPR', 'DY', 'EY', 'EV_EBITDA'],
  fi: ['GNPA', 'NNPA', 'PCR', 'NIM', 'COST_INC', 'CD', 'CRAR']
};
FI.GROUP = {}; Object.keys(G).forEach(g => G[g].forEach(id => FI.GROUP[id] = g));

/* ------------------------------------------------------------ group playbooks */
const GR = {
  liquidity: { label: 'Weak liquidity', pr: 'High', tl: '30–90 days (funding-structure changes: 3–12 months)', kpi: 'Current ratio, quick ratio, working capital',
    why: 'Current liabilities are large relative to the assets that will turn into cash within a year, so the business may struggle to pay suppliers, staff and lenders on time.',
    checks: ['Identify possible liquidity stress.', 'Examine current liabilities — how much is short-term borrowing, creditors and statutory dues.', 'Review inventory quality (slow or obsolete stock is not truly liquid).', 'Examine debtor collection and ageing.', 'Analyse cash and bank balances and unused working-capital limits.', 'Recommend working-capital improvement.'],
    alt: ['The ratio is unusually high — do not assume this is good.', 'Investigate excess or slow-moving inventory.', 'Examine idle cash that could be deployed or used to reduce debt.', 'Review slow-moving or doubtful receivables inflating current assets.', 'Check for inefficient deployment of current assets.'],
    causes: ['Excessive short-term borrowings funding long-term assets or past losses', 'Delayed collection from customers', 'High or slow-moving inventory', 'Inadequate working capital / thin owner capital', 'Poor cash management and forecasting'],
    actions: ['Improve debtor collection through ageing reviews, follow-up calendar and tighter credit limits', 'Reduce slow-moving inventory through liquidation or purchase discipline', 'Review supplier payment terms (within MSME payment-period rules)', 'Introduce a rolling 13-week cash-flow forecast', 'Reassess the working-capital funding structure: term-fund the permanent portion, infuse long-term capital if required'],
    impact: 'If executed, liquidity improves and short-term financial pressure eases. The size of the effect depends on assumptions — test it in What-if Analysis.',
    bk: ['Weak liquidity raises the risk of irregular payments and heavy dependence on bank limits. Examine drawing power, stock and debtor ageing, and whether short-term funds are financing long-term assets (diversion).', 'Liquidity is acceptable on the numbers; still verify the quality of current assets (stock and debtor ageing) before relying on the ratio.'],
    bz: ['Cash is tight. Free up money locked in debtors and stock, and plan cash weekly so obligations are paid on time.', 'Liquidity is comfortable. Make sure surplus funds are not sitting idle or locked in slow-moving items.'],
    iv: ['Liquidity strain can force expensive borrowing or equity dilution and puts dividends at risk.', 'Liquidity does not appear to be a constraint on the numbers.'] },
  leverage: { label: 'High leverage / weak capital structure', pr: 'High', tl: '3–12 months', kpi: 'Debt-equity, TOL/TNW, proprietary ratio',
    why: 'Creditors are financing too large a share of the business compared with the owners, leaving a thin cushion if profits fall.',
    checks: ['Identify excessive financial leverage.', 'Examine the interest burden against operating earnings.', 'Assess repayment obligations falling due.', 'Consider equity infusion.', 'Consider debt reduction or restructuring where commercially viable.'],
    alt: ['The ratio is very low — examine whether the business is under-leveraged.', 'Consider whether profitable expansion opportunities are being missed.', 'Low debt is a strength for lenders, but ROE may be diluted by idle equity.'],
    causes: ['Accumulated losses eroding net worth', 'Debt-funded expansion ahead of earnings', 'Working-capital needs met through borrowings', 'Low promoter capital or low profit retention', 'Dividends/drawings exceeding free cash flow'],
    actions: ['Strengthen equity: promoter infusion, higher profit retention, lower drawings/dividends', 'Reduce debt using surplus cash or by selling non-core assets', 'Restructure or refinance expensive debt where commercially viable', 'Defer non-essential capital expenditure', 'Where possible, convert unsecured promoter/related-party borrowings into quasi-equity'],
    impact: 'Better capital structure lowers interest burden and financial risk; the result depends on the equity raised or debt retired.',
    bk: ['High gearing leaves little margin of safety for the lender. Check tangible net worth, outside liabilities, off-balance-sheet and contingent exposure, and whether promoters can bring in funds.', 'Gearing is within comfortable limits; confirm there are no hidden liabilities (contingent, related-party).'],
    bz: ['Too much of the business is financed by others. Prioritise cash for debt reduction and avoid new borrowing for non-essential spending.', 'Borrowing level is manageable. There may be room to fund profitable growth with debt, if returns exceed the cost of borrowing.'],
    iv: ['High leverage magnifies both gains and losses and raises the risk of dilution or distress.', 'Low leverage supports stability; check whether returns are being held back.'] },
  profit: { label: 'Low or declining profitability', pr: 'Medium', tl: '30–90 days for quick wins; 6–12 months for structural change', kpi: 'Gross margin, EBITDA margin, net margin, ROCE',
    why: 'The business keeps too little of each rupee of sales, or earns too little on the capital used, which weakens its ability to service debt and grow.',
    checks: ['Examine material and input costs against selling prices.', 'Review pricing and discounts.', 'Analyse operating expenses as a percentage of sales.', 'Examine capacity utilisation.', 'Review product and customer profitability.'],
    alt: ['The margin or return is unusually high — check whether it includes one-off income, under-provided expenses or unusually favourable inventory valuation.'],
    causes: ['Input or material costs rising faster than selling prices', 'Pricing pressure or heavy discounting', 'Overheads growing faster than sales', 'Low capacity utilisation or high wastage', 'Unprofitable products or customers in the sales mix', 'Wage, power or finance cost inflation'],
    actions: ['Review pricing and product/customer-wise profitability', 'Renegotiate input costs and consider alternate sourcing', 'Set overhead-to-sales limits and review discretionary spend', 'Improve capacity utilisation, yield and wastage control', 'Reprice or exit loss-making lines'],
    impact: 'Margin recovery lifts cash profit and debt-servicing capacity. Estimate the effect with What-if (gross margin, opex change).',
    bk: ['Weak profits reduce repayment capacity and the ability to absorb shocks. Separate recurring operating profit from other income and one-off items; check whether losses are funded by borrowing.', 'Profitability supports repayment; confirm it is recurring and cash-backed.'],
    bz: ['Profit per rupee of sales is under pressure. Look first at material cost and pricing, then overheads and capacity use.', 'Profitability is healthy — protect margins and keep reinvesting where returns are above the cost of capital.'],
    iv: ['Low or falling returns reduce intrinsic value and dividend capacity.', 'Returns look supportive; assess durability and earnings quality.'] },
  collection: { label: 'Slow collections from customers', pr: 'High', tl: '30–60 days', kpi: 'Debtor days, receivables ageing, overdue receivables',
    why: 'Customers are taking longer to pay, so cash is locked in receivables and the business may need to borrow to fund them.',
    checks: ['Identify delayed collection.', 'Examine customer credit policies and limits.', 'Analyse overdue and disputed receivables.', 'Compare against credit terms offered.', 'Recommend stronger collection procedures.'],
    alt: ['Collection is unusually fast — confirm that revenue recognition and cut-off are correct and that the business is not losing sales through very strict credit terms.'],
    causes: ['Lenient credit terms or weak credit control', 'Disputed or overdue invoices', 'Dependence on a few large slow-paying customers', 'Sales pushed on credit to meet targets'],
    actions: ['Tighten credit control: customer-wise limits, ageing review and a follow-up calendar', 'Offer early-payment discounts or take advances for large orders', 'Review overdue items and provide for doubtful debts', 'Consider invoice discounting or factoring where the cost is justified'],
    impact: 'Faster collection releases cash and reduces borrowing; each day of reduction frees roughly one day of sales.',
    bk: ['Rising debtor days weaken the quality of receivables that support the working-capital limit. Check debtor ageing, concentration and any receivables older than 90 or 180 days.', 'Collection period appears reasonable; verify ageing statements.'],
    bz: ['Money is stuck with customers. Introduce a weekly collection review and tie sales incentives to realisation, not just billing.', 'Collections are under control — keep monitoring overdue items.'],
    iv: ['Rising receivables can signal aggressive revenue recognition or customer stress.', 'Receivables management looks sound.'] },
  inventory: { label: 'Slow inventory movement', pr: 'Medium', tl: '60–120 days', kpi: 'Inventory days, inventory turnover, aged stock',
    why: 'Stock is taking longer to sell, tying up cash and raising the risk of obsolescence and write-downs.',
    checks: ['Identify slow-moving stock.', 'Examine excess purchases against demand.', 'Analyse obsolete or ageing inventory.', 'Review production and sales planning.'],
    alt: ['Inventory turns unusually fast — check for stock-outs, lost sales or under-valued closing stock.'],
    causes: ['Purchases or production ahead of demand', 'Obsolete or slow-moving items', 'Weak sales and production planning', 'Seasonal build-up not yet sold'],
    actions: ['Run an ageing analysis and liquidate slow-moving stock', 'Set minimum-maximum stock levels and align purchases with sales plan', 'Improve demand forecasting and production planning', 'Negotiate vendor-managed or just-in-time supply for fast movers'],
    impact: 'Lower stock days release cash and cut holding costs; any write-down on liquidation reduces profit once.',
    bk: ['Rising inventory days can inflate drawing power with doubtful-value stock. Verify stock statements, ageing and valuation.', 'Inventory levels look consistent with sales; verify through stock audit.'],
    bz: ['Too much cash is sitting on shelves. Cut buying of slow items and clear old stock.', 'Stock is moving at a reasonable pace.'],
    iv: ['Inventory build-up can precede write-downs and margin pressure.', 'Inventory efficiency looks supportive.'] },
  payables: { label: 'Supplier payment pattern', pr: 'Low', tl: '30–60 days', kpi: 'Creditor days, overdue payables',
    why: 'The payment period to suppliers has moved materially; this can either be a source of funding or a sign of stress.',
    checks: ['Compare creditor days with supplier terms.', 'Check overdue payables and MSME payments.', 'Examine whether stretching payables is funding losses.'],
    alt: ['Very quick payment may mean the business is giving up free supplier credit; review terms.'],
    causes: ['Liquidity pressure delaying payments', 'Deliberate stretching of supplier credit', 'Early payment to obtain discounts'],
    actions: ['Review payment terms and negotiate where cost-effective', 'Maintain MSME payment discipline (statutory limits)', 'Do not use supplier credit as a substitute for working capital for long'],
    impact: 'Balanced payables reduce borrowing without damaging supplier relationships.',
    bk: ['Rising creditor days may indicate liquidity stress or reliance on trade credit; check overdue and MSME payables.', 'Payment pattern does not signal stress.'],
    bz: ['Review supplier terms, but avoid stretching them so far that supply or pricing suffers.', 'Supplier payments look orderly.'],
    iv: ['Stretching payables can flatter cash flow temporarily.', 'No concern from payables.'] },
  asset: { label: 'Low asset utilisation', pr: 'Medium', tl: '6–12 months', kpi: 'Fixed asset turnover, total asset turnover, capacity utilisation',
    why: 'The business generates too little sales from the assets it owns, which depresses returns.',
    checks: ['Examine idle or under-utilised capacity.', 'Check capital work in progress that is slow to complete.', 'Compare asset growth with sales growth.'],
    alt: ['Very high turnover may reflect old, fully depreciated assets or under-investment.'],
    causes: ['Idle or under-utilised capacity', 'Capex ahead of demand', 'Delayed project completion (capital work-in-progress)', 'Sales decline on a fixed asset base'],
    actions: ['Raise capacity utilisation or add shifts before new capex', 'Dispose of idle assets', 'Complete and commission pending projects', 'Link new capex to firm orders'],
    impact: 'Better utilisation lifts returns without new funding.',
    bk: ['Low utilisation reduces the earning capacity behind the fixed assets that form security. Verify asset condition and use.', 'Asset use appears reasonable.'],
    bz: ['Assets are not being used fully. Raise utilisation before investing more.', 'Assets are being used productively.'],
    iv: ['Low turnover depresses ROCE and ROE.', 'Asset efficiency supports returns.'] },
  cycle: { label: 'Long working-capital cycle', pr: 'Medium', tl: '60–120 days', kpi: 'Operating cycle, cash conversion cycle',
    why: 'Cash stays locked in the operating cycle for a long time between paying for inputs and collecting from customers.',
    checks: ['Split the cycle into inventory, receivable and payable days.', 'Identify the component that has lengthened most.', 'Compare the cycle with funding available.'],
    alt: ['A negative cycle means suppliers fund operations; confirm it is sustainable.'],
    causes: ['Longer inventory holding', 'Slower customer collections', 'Shorter supplier credit'],
    actions: ['Attack the longest component first (usually debtors or stock)', 'Review supplier terms', 'Match working-capital limits to the real cycle'],
    impact: 'A shorter cycle reduces working-capital funding need.',
    bk: ['A lengthening cycle increases working-capital demand and the risk of limit overuse.', 'Cycle length is consistent with the business model.'],
    bz: ['Shorten the cycle — each day saved reduces borrowing need.', 'Cycle length is acceptable.'],
    iv: ['A long cycle ties capital and lowers returns.', 'Cycle is not a concern.'] },
  coverage: { label: 'Weak debt servicing / interest cover', pr: 'High', tl: '3–12 months', kpi: 'Interest coverage, DSCR',
    why: 'Operating profit or cash flow is barely enough (or not enough) to pay interest and loan instalments, raising the risk of default.',
    checks: ['Identify insufficient operating earnings.', 'Examine finance costs and the rate of interest.', 'Analyse declining margins.', 'Assess refinancing or rescheduling possibilities.', 'Recommend operational improvements.'],
    alt: ['Coverage is very high — check whether the business is under-borrowing or whether the ratio is inflated by very low finance cost.'],
    causes: ['Insufficient operating earnings', 'High finance cost or high-cost short-term debt', 'Declining margins', 'Repayment schedule mismatched with cash generation'],
    actions: ['Raise operating margin (see profitability actions)', 'Refinance or reschedule to match cash flows', 'Replace costly short-term debt with term funding where viable', 'Defer discretionary capex and dividends', 'Engage lenders early before irregularity arises'],
    impact: 'Higher earnings or lower fixed obligations improve cover; quantify with What-if.',
    bk: ['Low cover is an early-warning signal: repayment may need cash from outside the business. Check DSCR with actual repayment schedule, account conduct and sources of repayment.', 'Servicing capacity appears adequate; confirm with the projected repayment schedule.'],
    bz: ['Earnings are not comfortably covering interest and loan repayments. Rework the repayment plan and protect margins.', 'Debt servicing is comfortable.'],
    iv: ['Weak cover raises distress risk and can lead to dilutive fundraising.', 'Servicing risk appears low.'] },
  cash: { label: 'Weak cash generation', pr: 'High', tl: '30–90 days', kpi: 'Operating cash flow, cash flow to profit, free cash flow',
    why: 'Profit is not turning into cash, or operations are consuming cash, so the business depends on borrowing to stay afloat.',
    checks: ['Examine receivable growth.', 'Examine inventory accumulation.', 'Review payment obligations.', 'Identify cash leakages (advances, related-party transfers, drawings).', 'Recommend cash-flow improvement.'],
    alt: ['Cash flow is much higher than profit — check whether it is due to stretching payables, advances or one-off items.'],
    causes: ['Receivables growing faster than sales', 'Inventory accumulation', 'Heavy payment obligations or front-loaded statutory payments', 'Cash leakages such as related-party advances or drawings', 'Aggressive profit recognition'],
    actions: ['Stop working-capital build-up (collections and stock actions)', 'Prepare a monthly cash forecast and track it', 'Plug leakages — related-party advances and discretionary spend', 'Fund capex from internal accruals or matched term debt', 'Review revenue-recognition and provisioning practices'],
    impact: 'Better cash conversion reduces dependence on borrowing; verify with What-if.',
    bk: ['Profit without cash is a serious concern for repayment. Check receivable and stock build-up, related-party advances and whether borrowing is funding operations.', 'Cash generation is supportive of repayment.'],
    bz: ['Profit is on paper but not in the bank. Work on collections, stock and leakages first.', 'Cash generation is healthy.'],
    iv: ['Low earnings-to-cash conversion is a classic earnings-quality red flag.', 'Cash backing of earnings is supportive.'] },
  market: { label: 'Valuation and market indicators', pr: 'Low', tl: 'n/a', kpi: 'EPS, P/E, P/B, dividend yield',
    why: 'These ratios depend on external market prices and share counts supplied by the user.',
    checks: ['Verify that market price and share count are current and correct.', 'Compare with listed peers using your own data.'],
    alt: [], causes: [], actions: [], impact: '', bk: ['Market ratios are secondary for credit appraisal.', 'Market ratios are secondary for credit appraisal.'], bz: ['Useful to understand how outsiders may value the business.', 'Useful to understand how outsiders may value the business.'], iv: ['Valuation depends on assumptions and external prices; not a recommendation.', 'Valuation depends on assumptions and external prices; not a recommendation.'] },
  fi: { label: 'Bank / NBFC asset quality and capital', pr: 'High', tl: '3–12 months', kpi: 'Gross NPA, net NPA, provision coverage, CRAR, cost-to-income',
    why: 'For a financial institution the quality of the loan book and capital cushion determine solvency.',
    checks: ['Review NPA trends and sector concentration.', 'Check provisioning against NPAs.', 'Compare capital adequacy with the regulatory minimum applicable to this institution.'],
    alt: [], causes: ['Weak underwriting or monitoring', 'Concentration in stressed sectors', 'Inadequate provisioning'], actions: ['Strengthen recovery and early-warning monitoring', 'Raise provisions and capital where needed', 'Diversify the portfolio'], impact: 'Improves asset quality and capital resilience.',
    bk: ['Asset quality and capital adequacy are the primary lens for a financial institution.', 'Asset quality and capital look acceptable on the numbers.'], bz: ['Focus on recoveries and cost control.', 'Operations look stable.'], iv: ['Asset quality drives earnings volatility and valuation.', 'Asset quality is supportive.'] }
};
FI.GROUPS = GR;

/* per-ratio overrides (where the spec asks for ratio-specific rules) */
const RR = {
  CR: { adv: GR.liquidity.checks, alt: GR.liquidity.alt },
  DE: { adv: GR.leverage.checks, alt: GR.leverage.alt },
  ICR: { adv: GR.coverage.checks, alt: GR.coverage.alt },
  DEBT: { adv: GR.collection.checks }, DSO: { adv: GR.collection.checks },
  INVT: { adv: GR.inventory.checks }, INVD: { adv: GR.inventory.checks }
};

/* ---------------------------------------------------------------- formatting */
FI.fmtVal = function (id, r, co, S) {
  const def = FI.DEFS[id];
  if (!r) return '—';
  if (r.st === 'NA') return 'Not Applicable'; if (r.st === 'ID') return 'Insufficient Data'; if (r.st === 'NM') return 'Not Meaningful';
  const v = r.v; if (v === null || v === undefined || !isFinite(v)) return 'Insufficient Data';
  switch (def.u) {
    case 'x': return f1(v, 2) + 'x';
    case 'pct': return f1(v, 2) + '%';
    case 'days': return f1(v, 1) + ' days';
    case 'rs': return 'Rs ' + f1(v, 2);
    case 'amt': return FI.fmtAmt(v, 2, (S && S.numFmt) || 'indian') + ' ' + ((co && FI.UNIT_LABEL[co.unit]) ? '(' + FI.UNIT_LABEL[co.unit] + ')' : '');
    default: return f1(v, 2);
  }
};
const LEVEL = { strong: ['Strong', 'Low risk'], ok: ['Acceptable', 'Moderate risk'], watch: ['Needs attention', 'Elevated risk'], adverse: ['Adverse', 'High risk'], info: ['Informational', 'Not rated — no threshold or benchmark set'], nodata: ['Insufficient Data', 'Not assessable'], na: ['Not applicable', 'Not applicable'] };
FI.levelText = l => (LEVEL[l] || LEVEL.info)[0];
FI.riskText = l => (LEVEL[l] || LEVEL.info)[1];

/* ---------------------------------------------------------------- interpretation */
FI.interpret = function (id, A) {
  const def = FI.DEFS[id], r = A.R[A.cur][id], cl = A.cls[id], t = A.trend[id], b = A.bench[id];
  const g = FI.GROUP[id] || 'profit'; const P = GR[g]; const rr = RR[id] || {};
  const out = { id, name: def.n, group: g, level: cl.level, status: LEVEL[cl.level] ? LEVEL[cl.level][0] : '', risk: FI.riskText(cl.level), value: FI.fmtVal(id, r, A.co, A.S) };
  const adverse = cl.level === 'adverse', watch = cl.level === 'watch';
  const prev = A.prevKey ? A.R[A.prevKey][id] : null;
  const lines = [];
  if (r.st !== 'OK') { lines.push(r.msg || ''); out.lead = (r.msg || ''); out.summary = out.lead; out.banker = out.business = out.investor = out.lead; out.checks = []; out.actions = []; out.causes = []; return out; }
  let lead = def.n + ' is ' + out.value;
  if (prev && prev.st === 'OK') lead += ' against ' + FI.fmtVal(id, prev, A.co, A.S) + ' in the previous year'; lead += '.';
  lines.push(lead); if (t && t.n >= 2) lines.push(t.text);
  if (cl.reasons && cl.reasons.length) lines.push(cl.reasons.filter(x => x).join(' '));
  if (b.banking) { const bk = b.banking; if (bk.min !== undefined && r.v < bk.min) lines.push('Below the banking reference minimum of ' + bk.min + '.'); else if (bk.max !== undefined && r.v > bk.max) lines.push('Above the banking reference maximum of ' + bk.max + '.'); else lines.push('Within the banking reference standard.'); }
  out.lead = lead; out.reading = lines.join(' ');
  // alt (unusually favourable / extreme) conditions
  const th = (A.S.thresholds || {})[id] || {};
  let showAlt = false;
  if (def.dir === 'range' && th.high !== undefined && r.v > th.high) showAlt = true;
  if (def.dir === 'lo' && th.good !== undefined && r.v < th.good * 0.4 && P.alt.length && ['DE', 'TOL_TNW', 'TD_TA', 'DEBT_CAP', 'LTD_E'].indexOf(id) >= 0) showAlt = true;
  out.checks = adverse || watch ? (rr.adv || P.checks) : (showAlt ? (rr.alt || P.alt) : []);
  out.checkTitle = showAlt && !(adverse || watch) ? 'Unusually favourable — also examine' : 'Points to examine';
  if (showAlt && (rr.alt || P.alt).length) out.altText = (rr.alt || P.alt);
  const bad = adverse || watch;
  out.banker = P.bk[bad ? 0 : 1]; out.business = P.bz[bad ? 0 : 1]; out.investor = P.iv[bad ? 0 : 1];
  out.causes = bad ? P.causes : []; out.actions = bad ? P.actions : [];
  out.priority = bad ? (adverse ? P.pr : (P.pr === 'High' ? 'Medium' : 'Low')) : '—';
  out.timeline = bad ? P.tl : '—'; out.kpi = P.kpi; out.impact = bad ? P.impact : '';
  out.related = (G[g] || []).filter(x => x !== id).slice(0, 6);
  out.summary = out.reading;
  return out;
};

FI.info = function (id) {
  const d = FI.DEFS[id]; const g = FI.GROUP[id] || 'profit'; const P = GR[g];
  const impl = { A: 'Low values suggest difficulty meeting short-term obligations; very high values may mean idle or slow-moving assets.', B: 'High gearing increases financial risk and lender exposure; very low gearing may mean under-use of cheap leverage.', C: 'Higher margins and returns generally indicate stronger earning power, but sustainability and one-off items must be checked.', D: 'Better activity ratios release cash and reduce borrowing; direction of “better” depends on the ratio (faster collection, faster stock turn).', E: 'Low coverage means earnings or cash flow may not comfortably meet interest and repayments.', F: 'Depends on external market price; compare only with similar listed companies.', G: 'Persistently weak cash conversion of profit is a warning sign of earnings quality or working-capital stress.', H: 'Analytical indicator — treat as one input, not a verdict.', I: 'For financial institutions, asset quality and capital are the primary lens.' }[d.cat];
  return { name: d.n, meaning: d.m, formula: d.f, interpretation: P.why, implications: impl, limitations: d.lim + (FI.CAT_KIND[d.cat] ? ' (' + FI.CAT_KIND[d.cat] + '.)' : '') };
};

/* ---------------------------------------------------------------- diagnosis */
const adverseVal = (id, r, S) => { if (!r || r.st === 'NM') return r && r.adverse; if (r.st !== 'OK') return null; const th = (S.thresholds || {})[id]; const def = FI.DEFS[id]; if (!th || th.bad === undefined) return null; return def.dir === 'lo' ? r.v > th.bad : r.v < th.bad; };
FI.nature = function (id, A) {
  const flags = A.showKeys.map(k => adverseVal(id, A.R[k][id], A.S)).filter(x => x !== null);
  if (flags.length < 2) return 'Cannot be determined — fewer than two comparable years or no threshold set.';
  const n = flags.length; let run = 0; for (let i = n - 1; i >= 0; i--) { if (flags[i]) run++; else break; }
  if (run >= 3) return 'Structural — adverse for ' + run + ' consecutive years.';
  if (run === 2) return 'Emerging — adverse for two consecutive years; may become structural if not addressed.';
  if (run === 1 && !flags[n - 2]) return 'Possibly temporary — adverse only this year; previous year was acceptable. Confirm with the cause.';
  return 'Not adverse on thresholds in the current year.';
};

FI.evidence = function (g, A) {
  const d = A.D[A.cur], pk = A.prevKey, pd = pk ? A.D[pk] : null, R = A.R[A.cur], Rp = pk ? A.R[pk] : null, S = A.S; const ev = [];
  const pct = (a, b) => (b > 0 && a !== null && a !== undefined) ? (a - b) / b * 100 : null;
  const val = (rr, id) => rr && rr[id] && rr[id].st === 'OK' ? rr[id].v : null;
  const mv = (label, id, unit) => { const c = val(R, id), p = val(Rp, id); if (c !== null && p !== null) ev.push(label + ' moved from ' + f1(p, unit === 'd' ? 1 : 2) + (unit === 'p' ? '%' : unit === 'd' ? ' days' : 'x') + ' to ' + f1(c, unit === 'd' ? 1 : 2) + (unit === 'p' ? '%' : unit === 'd' ? ' days' : 'x') + '.'); };
  const growth = n => { const g = A.growth.find(x => x.n === n); const l = g && g.g[g.g.length - 1]; return l && l.pct !== undefined ? l.pct : null; };
  if (g === 'liquidity') {
    if (d.hasBS && d.cl > 0) ev.push('Short-term borrowings and current maturities are ' + f1((z(d.b.stBorrowings) + z(d.b.currMatLTD)) / d.cl * 100, 0) + '% of current liabilities; trade payables are ' + f1(z(d.b.tradePayables) / d.cl * 100, 0) + '%.');
    mv('Debtor days', 'DSO', 'd'); mv('Inventory days', 'INVD', 'd');
    if (R.CASH_CA && R.CASH_CA.st === 'OK') ev.push('Cash and bank are ' + f1(R.CASH_CA.v, 1) + '% of current assets.');
    if (pd && pd.hasBS) { const a = pct(d.ca, pd.ca), l = pct(d.cl, pd.cl); if (a !== null && l !== null) ev.push('Current assets changed ' + f1(a, 1) + '% while current liabilities changed ' + f1(l, 1) + '%.'); }
    if (R.QR && R.QR.st === 'OK' && R.CR && R.CR.st === 'OK') ev.push('Quick ratio ' + f1(R.QR.v) + 'x vs current ratio ' + f1(R.CR.v) + 'x — ' + (R.CR.v - R.QR.v > 0.5 ? 'a large part of current assets is inventory.' : 'inventory is a modest part of current assets.'));
  } else if (g === 'leverage') {
    const dg = growth('Debt'), sg = growth('Sales'), nw = growth('Net worth'); if (dg !== null) ev.push('Debt changed ' + f1(dg, 1) + '% in the year' + (sg !== null ? ' against sales growth of ' + f1(sg, 1) + '%.' : '.'));
    if (nw !== null) ev.push('Net worth changed ' + f1(nw, 1) + '%' + (d.pat !== null && d.pat < 0 ? ' — the year’s loss reduced owners’ funds.' : '.'));
    if (R.ICR && R.ICR.st === 'OK') ev.push('Interest cover is ' + f1(R.ICR.v) + 'x, which determines how comfortably the debt can be serviced.');
    if (d.hasBS && d.debt > 0) ev.push('Short-term debt is ' + f1(d.stDebt / d.debt * 100, 0) + '% of total interest-bearing debt.');
    if (d.hasPL && d.dividends > 0) ev.push('Dividends of ' + f1(d.dividends) + ' were paid during the year.');
  } else if (g === 'profit') {
    mv('Gross margin', 'GPM', 'p'); mv('Operating expense ratio', 'OPEXR', 'p'); mv('Interest cost ratio', 'INTCOST', 'p'); mv('EBITDA margin', 'EBITDAM', 'p');
    const sg = growth('Sales'); if (sg !== null) ev.push('Sales changed ' + f1(sg, 1) + '% versus the previous year.');
    if (d.hasPL && d.sales > 0 && pd && pd.hasPL && pd.sales > 0) { const c1 = d.cogs / d.sales * 100, c0 = pd.cogs / pd.sales * 100; ev.push('Cost of goods sold was ' + f1(c1, 1) + '% of sales (previous year ' + f1(c0, 1) + '%).'); const e1 = z(d.p.employee) / d.sales * 100, e0 = z(pd.p.employee) / pd.sales * 100; if (e1 || e0) ev.push('Employee cost was ' + f1(e1, 1) + '% of sales (previous year ' + f1(e0, 1) + '%).'); }
    if (d.hasPL && d.otherIncome > 0 && d.pbt > 0) ev.push('Other income is ' + f1(d.otherIncome / d.pbt * 100, 0) + '% of profit before tax.');
  } else if (g === 'collection') {
    mv('Debtor days', 'DSO', 'd'); const rg = growth('Receivables'), sg = growth('Sales'); if (rg !== null && sg !== null) ev.push('Receivables changed ' + f1(rg, 1) + '% while sales changed ' + f1(sg, 1) + '%.');
    if (R.REC_CA && R.REC_CA.st === 'OK') ev.push('Receivables are ' + f1(R.REC_CA.v, 1) + '% of current assets.');
    if (R.DEBT && R.DEBT.approx) ev.push('Note: total sales is used as a proxy for credit sales (enter credit sales for precision).');
  } else if (g === 'inventory') {
    mv('Inventory days', 'INVD', 'd'); const ig = growth('Inventory'); if (ig !== null) ev.push('Inventory changed ' + f1(ig, 1) + '% in the year.');
    if (d.hasBS && d.inventory > 0 && (z(d.b.finishedGoods) || z(d.b.rawMaterials))) ev.push('Finished goods are ' + f1(z(d.b.finishedGoods) / d.inventory * 100, 0) + '% of inventory; raw materials ' + f1(z(d.b.rawMaterials) / d.inventory * 100, 0) + '%.');
  } else if (g === 'coverage') {
    const eg = growth('EBIT'), ebg = growth('EBITDA'); if (ebg !== null) ev.push('EBITDA changed ' + f1(ebg, 1) + '% in the year.'); if (pd && pd.hasPL && d.hasPL) ev.push('Finance costs were ' + f1(d.finance) + ' versus ' + f1(pd.finance) + ' last year.');
    mv('EBITDA margin', 'EBITDAM', 'p'); const dg = growth('Debt'); if (dg !== null) ev.push('Debt changed ' + f1(dg, 1) + '% during the year.');
    if (R.DSCR && R.DSCR.st === 'OK' && R.DSCR.approx) ev.push('DSCR uses approximated principal/interest figures — enter actual repayment obligations for precision.');
  } else if (g === 'cash') {
    const rg = growth('Receivables'), ig = growth('Inventory'), sg = growth('Sales'); if (rg !== null) ev.push('Receivables changed ' + f1(rg, 1) + '% (sales ' + (sg !== null ? f1(sg, 1) + '%' : 'n/a') + ').'); if (ig !== null) ev.push('Inventory changed ' + f1(ig, 1) + '%.');
    if (d.hasCF && d.cfo !== null && d.pat !== null) ev.push('Operating cash flow ' + f1(d.cfo) + ' versus profit after tax ' + f1(d.pat) + '.'); if (d.hasCF && d.c.wcChange !== undefined && d.c.wcChange !== null && d.c.wcChange !== '') ev.push('Working-capital movement in the cash flow statement: ' + f1(+d.c.wcChange) + '.');
    if (d.hasCF && d.capex !== null && d.cfo !== null) ev.push('Capital expenditure of ' + f1(d.capex) + ' against operating cash flow of ' + f1(d.cfo) + '.');
    if (d.hasBS && d.debt !== undefined && pd && pd.hasBS) ev.push('Interest-bearing debt moved from ' + f1(pd.debt) + ' to ' + f1(d.debt) + ' — borrowings ' + (d.debt > pd.debt ? 'increased' : 'decreased') + '.');
  } else if (g === 'cycle') { mv('Inventory days', 'INVD', 'd'); mv('Debtor days', 'DSO', 'd'); mv('Creditor days', 'DPO', 'd'); }
  else if (g === 'asset') { mv('Fixed asset turnover', 'FAT', 'x'); mv('Total asset turnover', 'TAT', 'x'); const ag = growth('Total assets'), sg = growth('Sales'); if (ag !== null && sg !== null) ev.push('Total assets changed ' + f1(ag, 1) + '% while sales changed ' + f1(sg, 1) + '%.'); }
  return ev;
};
function z(v) { return FI.num(v) || 0; }

/* One diagnosis item per problem group. */
FI.diagnose = function (A) {
  if (A.empty) return [];
  const groups = {}; const order = { adverse: 3, watch: 2 };
  FI.ORDER.forEach(id => {
    const cl = A.cls[id]; if (!cl || (cl.level !== 'adverse' && cl.level !== 'watch')) return;
    if (['market'].indexOf(FI.GROUP[id]) >= 0) return;
    const g = FI.GROUP[id] || 'profit';
    (groups[g] = groups[g] || []).push({ id, level: cl.level });
  });
  const out = [];
  Object.keys(groups).forEach(g => {
    const items = groups[g]; const P = GR[g]; const worst = items.some(i => i.level === 'adverse') ? 'adverse' : 'watch';
    // lead ratio = first adverse in group order, else first watch
    const lead = (items.find(i => i.level === 'adverse') || items[0]).id;
    const R = A.R[A.cur];
    let pr = worst === 'adverse' ? P.pr : (P.pr === 'High' ? 'Medium' : 'Low');
    if (g === 'profit' && A.D[A.cur].pat !== null && A.D[A.cur].pat < 0) pr = 'High';
    out.push({ group: g, problem: P.label, worst, lead, ratios: items.map(i => i.id), why: P.why, causes: P.causes, evidence: FI.evidence(g, A), nature: FI.nature(lead, A), actions: P.actions, impact: P.impact, priority: pr, timeline: P.tl, kpi: P.kpi,
      detail: items.map(i => FI.DEFS[i.id].n + ' ' + FI.fmtVal(i.id, R[i.id], A.co, A.S)).join('; ') });
  });
  const po = { High: 0, Medium: 1, Low: 2 }; out.sort((a, b) => po[a.priority] - po[b.priority] || (a.worst === 'adverse' ? 0 : 1) - (b.worst === 'adverse' ? 0 : 1));
  return out;
};

/* Prioritised corrective action register */
FI.actionPlan = function (A) {
  return FI.diagnose(A).map(d => ({ problem: d.problem + ' (' + d.detail.split('; ').slice(0, 2).join('; ') + ')', priority: d.priority, action: d.actions.slice(0, 3).join('; '), allActions: d.actions, timeline: d.timeline, measurement: d.kpi, impact: d.impact, nature: d.nature, group: d.group }));
};

/* Plain-language executive summary (rule-based, fully offline) */
FI.executiveSummary = function (A) {
  const co = A.co, d = A.D[A.cur], sc = A.scores, R = A.R[A.cur]; const L = [];
  L.push(co.name + ' — analysis for ' + FI.yearLabel(A.cur) + ' (' + A.showKeys.length + ' year' + (A.showKeys.length > 1 ? 's' : '') + ' of data, figures in ' + (FI.UNIT_LABEL[co.unit] || 'Rs') + ').');
  if (sc.overall !== null) L.push('Indicative overall financial health score: ' + f1(sc.overall, 0) + '/100 (' + sc.risk + '; data coverage ' + Math.round(sc.coverage * 100) + '%, confidence ' + sc.confidence + '). This is an internally generated indicator, not a credit or investment rating.');
  else L.push('An overall score cannot be given because too little data is available (coverage ' + Math.round(sc.coverage * 100) + '%).');
  const g = id => { const x = A.growth.find(q => q.n === id); const l = x && x.g[x.g.length - 1]; return l && l.pct !== undefined ? l.pct : null; };
  const sg = g('Sales'), pg = g('Net profit'); if (sg !== null) L.push('Sales ' + (sg >= 0 ? 'grew ' : 'declined ') + f1(Math.abs(sg), 1) + '% and net profit ' + (pg === null ? 'movement could not be computed' : (pg >= 0 ? 'rose ' : 'fell ') + f1(Math.abs(pg), 1) + '%') + (pg === null ? '.' : ' compared with the previous year.'));
  const fm = (id) => R[id].st === 'OK' ? FI.fmtVal(id, R[id], co, A.S) : null;
  const bits = ['CR', 'DE', 'ICR', 'DSCR', 'NPM', 'CFNP'].map(id => fm(id) ? FI.DEFS[id].n + ' ' + fm(id) : null).filter(Boolean); if (bits.length) L.push('Key indicators: ' + bits.join('; ') + '.');
  const crit = A.flags.filter(x => x.sev === 'critical' || x.sev === 'high'); if (crit.length) L.push('Important warning signals: ' + crit.slice(0, 5).map(x => x.title).join('; ') + '.'); else L.push('No critical or high-severity warning signals were triggered.');
  const dg = FI.diagnose(A); if (dg.length) L.push('Areas needing attention (by priority): ' + dg.slice(0, 4).map(x => x.problem + ' [' + x.priority + ']').join('; ') + '.');
  const miss = A.validation.filter(v => v.st === 'error').length; if (miss) L.push(miss + ' data validation error(s) remain unresolved; results should be treated with caution until corrected.');
  return L;
};

root.FI = FI;
if (typeof module !== 'undefined' && module.exports) module.exports = FI;
})(typeof window !== 'undefined' ? window : globalThis);
