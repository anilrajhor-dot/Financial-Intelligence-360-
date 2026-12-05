/* Sample companies (fictional). Statements are generated from drivers and balanced by a cash/overdraft plug,
 * so every sample has a Balance Sheet that tallies and a Cash Flow that reconciles. All figures in Rs lakhs. */
(function (root) {
'use strict';
const R = Math.round;
function build(P) {
  const T = P.type; const years = {}; let prev = null; const Y0 = P.startYear;
  for (let i = 0; i < 6; i++) {
    const sales = R(P.sales[i]); const cogs = R(sales * P.cogsPct[i]);
    const emp = R(sales * P.emp[i]), adm = R(sales * P.adm[i]), sel = R(sales * P.sel[i]), pwr = R(sales * (P.pwr || 0)), rep = R(sales * (P.rep || 0));
    const opex = emp + adm + sel + pwr + rep;
    const nfaPrev = prev ? prev.nfa : P.nfa0; const dep = R(nfaPrev * P.depRate); const capex = P.capex[i];
    const nfa = nfaPrev + capex - dep;
    const inv = T === 'service' ? 0 : R(cogs * P.dio[i] / 365);
    const rec = R(sales * P.dso[i] / 365);
    let direct = 0, mfg = 0;
    if (T === 'mfg') { direct = R(cogs * 0.08); mfg = R(cogs * 0.10); } else if (T === 'service') { direct = cogs; }
    const openInv = prev ? prev.inv : R(inv * 0.95);
    const purchases = cogs - direct - mfg + inv - openInv;
    const payBase = T === 'service' ? (direct + adm) : purchases;
    const pay = R(payBase * P.dpo[i] / 365);
    const otherCA = R(sales * (P.otherCA || 0.01)), prepaid = R(sales * 0.004), cashHand = Math.max(1, R(sales * 0.0008));
    const otherCL = R(sales * (P.otherCL || 0.015)), prov = R(sales * 0.008);
    const lt = P.lt[i], cm = R(lt * 0.15), ltb = lt - cm;
    const eqInf = P.eqInf ? P.eqInf[i] : 0; const shareCap = P.shareCap + (P.eqInf ? P.eqInf.slice(0, i + 1).reduce((a, b) => a + b, 0) : 0);
    const reBase = prev ? prev.re : P.re0;
    const otherInc = R(sales * (P.oi || 0.004)); const exc = P.exc ? P.exc[i] : 0;
    const invNC = P.invNC, intang = P.intang || 0, ltAdv = P.ltAdv || 0;
    let st = P.st[i], fin = 0, bank = 0, pbt = 0, tax = 0, pat = 0, div = 0, re = 0;
    for (let it = 0; it < 6; it++) {
      const avgLt = (lt + (prev ? prev.lt : P.lt0)) / 2;
      fin = R(P.rate * avgLt + P.rate * (st + (prev ? prev.st : P.st0)) / 2);
      const ebitda = sales - cogs - opex; pbt = ebitda - dep + otherInc - fin - exc; tax = pbt > 0 ? R(pbt * P.tax) : 0; pat = pbt - tax;
      div = pat > 0 ? R(pat * P.payout[i]) : 0; re = reBase + pat - div;
      const sf = shareCap + P.resBase + re;
      const liabNoBank = sf + lt + pay + otherCL + prov + st;
      const assetsNoBank = nfa + intang + invNC + ltAdv + inv + rec + otherCA + prepaid + cashHand;
      bank = liabNoBank - assetsNoBank; const minBank = Math.max(2, R(sales * 0.004));
      if (bank < minBank) { st += (minBank - bank); bank = minBank; }
    }
    const rec_ = { sales, cogs, opex, dep, capex, nfa, inv, rec, pay, otherCA, prepaid, cashHand, otherCL, prov, lt, cm, ltb, st, fin, bank, pbt, tax, pat, div, re, shareCap, eqInf, direct, mfg, purchases, openInv, emp, adm, sel, pwr, rep, otherInc, exc, invNC, intang, ltAdv, shareCap2: shareCap };
    rec_.oi = otherInc;
    if (i === 0) { prev = rec_; continue; }
    const p0 = prev;
    // balance sheet (stored)
    const bs = { plantMachinery: 0, landBuildings: 0, furnitureFixtures: 0, vehicles: 0, otherTangible: 0 };
    const sp = T === 'service' ? [0.0, 0.3, 0.5, 0.2] : T === 'trade' ? [0.1, 0.5, 0.2, 0.2] : [0.62, 0.28, 0.05, 0.05];   // plant, land, furniture, vehicles
    bs.plantMachinery = R(nfa * sp[0]); bs.landBuildings = R(nfa * sp[1]); bs.furnitureFixtures = R(nfa * sp[2]); bs.vehicles = nfa - bs.plantMachinery - bs.landBuildings - bs.furnitureFixtures;
    Object.assign(bs, { intangibles: intang, investmentsNC: invNC, ltLoansAdv: ltAdv });
    if (T === 'mfg') { bs.rawMaterials = R(inv * 0.35); bs.wip = R(inv * 0.15); bs.finishedGoods = inv - bs.rawMaterials - bs.wip; } else if (T === 'trade') bs.stockInTrade = inv;
    Object.assign(bs, { tradeReceivables: rec, cashInHand: cashHand, bankBalances: bank, prepaid, otherCA, shareCapital: shareCap, reserves: P.resBase, retainedEarnings: re, ltBorrowings: ltb, currMatLTD: cm, stBorrowings: st, tradePayables: pay, otherCL, provisionsST: prov });
    const pl = { revenue: sales, otherIncome: otherInc, openingInv: openInv, purchases, directExp: direct, mfgExp: mfg, closingInv: inv, employee: emp, admin: adm, selling: sel, repairs: rep, powerFuel: pwr, depreciation: dep, amortisation: 0, financeCosts: fin, exceptional: exc, tax, pbtReported: pbt, patReported: pat, dividends: div };
    // cash flow (indirect, reconciles with balance sheet)
    const dRec = rec - p0.rec, dInv = inv - p0.inv, dOCA = otherCA - p0.otherCA, dPre = prepaid - p0.prepaid, dPay = pay - p0.pay, dOCL = otherCL - p0.otherCL, dProv = prov - p0.prov;
    const wc = -(dRec + dInv + dOCA + dPre) + (dPay + dOCL + dProv);
    const cfo = pat + dep + wc; const cfi = -capex - (invNC - p0.invNC) - (intang - p0.intang) - (ltAdv - p0.ltAdv);
    const dLt = lt - p0.lt, dSt = st - p0.st; const cff = dLt + dSt + (shareCap - p0.shareCap) - div;
    const cashO = p0.bank + p0.cashHand, cashC = bank + cashHand;
    const cf = { cfo, cfi, cff, openingCash: cashO, closingCash: cashC, wcChange: wc, interestPaid: fin, taxPaid: tax, capex, loanProceeds: Math.max(dLt, 0) + Math.max(dSt, 0), loanRepayments: Math.max(-dLt, 0) + Math.max(-dSt, 0), dividendsPaid: div };
    const sup = { principalRepay: p0.cm, interestTermDebt: R(P.rate * (lt + p0.lt) / 2), taxRate: P.tax * 100, creditSales: R(sales * (1 - P.cashPct)), cashSales: R(sales * P.cashPct) };
    if (T !== 'service') sup.creditPurchases = purchases;
    if (P.shares) { sup.shares = P.shares; sup.wShares = P.shares; if (P.price) { sup.marketPrice = P.price[i - 1]; sup.dps = P.shares ? Math.round(div * 1e5 / P.shares * 100) / 100 : 0; } }
    if (P.contingent) sup.contingent = P.contingent;
    years[Y0 + i] = { bs, pl, cf, sup, ref: { fy: Y0 + i } };
    prev = rec_;
  }
  const co = {
    id: P.id, name: P.name, address: P.address, country: 'India', industry: P.industry, subIndustry: P.sub, nature: P.nature, type: T === 'mfg' ? 'Manufacturing' : T === 'trade' ? 'Trading' : 'Services',
    constitution: P.constitution, doi: P.doi, cin: P.cin || '', gstin: P.gstin || '', pan: P.pan || '', fyEnd: 'March', currency: 'INR', unit: 'lakhs', basis: 'Standalone', audit: 'Audited', auditor: 'Sample Auditors & Co. (fictional)', framework: P.fw || 'Indian AS', sample: true,
    targets: {}, years, createdAt: Date.now(), updatedAt: Date.now()
  };
  return co;
}
const base = { startYear: 2020, cashPct: 0.1, st0: 0, lt0: 0 };
const mk = o => Object.assign({}, base, o);
const SAMPLES = [
  mk({ id: 'smp_mfg', name: 'Sunrise Precision Components Pvt Ltd (sample — manufacturing)', address: 'Plot 14, Sector 7 Industrial Area, Faridabad, Haryana', industry: 'Manufacturing', sub: 'Engineering components', nature: 'Manufacturing of precision machined components', type: 'mfg', constitution: 'Private Limited', doi: '2008-06-12',
    sales: [3200, 3500, 3850, 4250, 4650, 5050], cogsPct: [.70, .70, .69, .69, .68, .68], emp: [.08, .08, .08, .08, .078, .078], adm: Array(6).fill(.03), sel: Array(6).fill(.03), pwr: .04, rep: .01, depRate: .09, nfa0: 1500, capex: [0, 250, 300, 350, 300, 300],
    dso: [58, 56, 55, 53, 52, 50], dio: [62, 60, 60, 58, 57, 55], dpo: [42, 42, 43, 44, 44, 45], lt: [700, 620, 540, 470, 400, 330], st: [260, 250, 240, 230, 220, 200], rate: .095, tax: .25, payout: Array(6).fill(.10), shareCap: 400, resBase: 150, re0: 900, invNC: 40, intang: 15, ltAdv: 20, oi: .004 }),
  mk({ id: 'smp_trd', name: 'Metro Agro Traders (sample — trading)', address: 'Shop 22, Anaj Mandi, Karnal, Haryana', industry: 'Trading', sub: 'Agri-commodity wholesale', nature: 'Wholesale trading of food grains', type: 'trade', constitution: 'Partnership', doi: '2012-04-02',
    sales: [2400, 2600, 2820, 3050, 3300, 3550], cogsPct: Array(6).fill(.90), emp: Array(6).fill(.025), adm: Array(6).fill(.015), sel: Array(6).fill(.012), pwr: .004, rep: .002, depRate: .10, nfa0: 160, capex: [0, 20, 25, 20, 25, 25],
    dso: [30, 31, 30, 32, 31, 30], dio: [38, 40, 39, 41, 40, 40], dpo: [25, 26, 26, 27, 27, 27], lt: [120, 105, 90, 80, 65, 50], st: [300, 320, 340, 350, 360, 370], rate: .105, tax: .30, payout: Array(6).fill(0), shareCap: 150, resBase: 0, re0: 180, invNC: 10, oi: .003, cashPct: .25 }),
  mk({ id: 'smp_svc', name: 'BrightEdge Software Services LLP (sample — services)', address: 'Tower B, Cyber City, Gurugram, Haryana', industry: 'Information Technology', sub: 'Software development services', nature: 'IT consulting and software services', type: 'service', constitution: 'LLP', doi: '2015-09-21',
    sales: [800, 950, 1150, 1350, 1600, 1850], cogsPct: Array(6).fill(.52), emp: [.21, .21, .20, .20, .20, .20], adm: Array(6).fill(.06), sel: Array(6).fill(.03), pwr: .01, rep: .005, depRate: .20, nfa0: 110, capex: [0, 40, 50, 55, 60, 70],
    dso: [68, 66, 64, 62, 60, 60], dio: Array(6).fill(0), dpo: [20, 20, 20, 20, 20, 20], lt: [60, 50, 40, 30, 20, 10], st: [40, 40, 30, 30, 20, 20], rate: .10, tax: .25, payout: Array(6).fill(.2), shareCap: 100, resBase: 0, re0: 160, invNC: 20, intang: 25, oi: .006, cashPct: 0 }),
  mk({ id: 'smp_strong', name: 'Apex Auto Components Ltd (sample — strong performer, listed)', address: 'Pinjore, Panchkula, Haryana', industry: 'Manufacturing', sub: 'Automotive components', nature: 'Auto component manufacturer', type: 'mfg', constitution: 'Public Limited', doi: '1998-03-30', cin: 'U00000HR1998PLC000000',
    sales: [8000, 8700, 9800, 11000, 12300, 13600], cogsPct: [.64, .63, .62, .62, .61, .61], emp: Array(6).fill(.07), adm: Array(6).fill(.025), sel: Array(6).fill(.025), pwr: .03, rep: .008, depRate: .08, nfa0: 3200, capex: [0, 500, 600, 700, 650, 650],
    dso: [48, 47, 46, 45, 44, 44], dio: [55, 54, 53, 52, 51, 50], dpo: [55, 55, 56, 56, 57, 57], lt: [900, 700, 520, 380, 260, 160], st: [400, 350, 300, 250, 200, 180], rate: .085, tax: .25, payout: Array(6).fill(.25), shareCap: 600, resBase: 400, re0: 3000, invNC: 150, intang: 30, ltAdv: 40, oi: .006, shares: 60000000, price: [95, 120, 165, 210, 260], contingent: 150 }),
  mk({ id: 'smp_weak', name: 'Vardhan Textiles Pvt Ltd (sample — weak liquidity)', address: 'GT Road, Panipat, Haryana', industry: 'Manufacturing', sub: 'Textiles', nature: 'Spinning and weaving', type: 'mfg', constitution: 'Private Limited', doi: '2005-01-15',
    sales: [4200, 4300, 4350, 4400, 4450, 4500], cogsPct: [.73, .73, .74, .74, .75, .75], emp: Array(6).fill(.06), adm: Array(6).fill(.025), sel: Array(6).fill(.02), pwr: .04, rep: .01, depRate: .07, nfa0: 1800, capex: [0, 60, 50, 40, 40, 30],
    dso: [68, 75, 84, 94, 104, 114], dio: [72, 80, 90, 100, 110, 120], dpo: [38, 38, 36, 34, 32, 30], lt: [300, 240, 180, 120, 60, 0], st: [900, 1100, 1300, 1500, 1700, 1850], rate: .105, tax: .25, payout: Array(6).fill(0), shareCap: 250, resBase: 50, re0: 100, invNC: 20, oi: .003, otherCL: .075 }),
  mk({ id: 'smp_lev', name: 'Horizon Infra Projects Ltd (sample — highly leveraged)', address: 'Sector 29, Noida, Uttar Pradesh', industry: 'Construction', sub: 'Road and building projects', nature: 'EPC construction contractor', type: 'mfg', constitution: 'Public Limited', doi: '2010-11-08',
    sales: [5200, 5600, 6100, 6300, 6500, 6600], cogsPct: Array(6).fill(.74), emp: Array(6).fill(.06), adm: Array(6).fill(.03), sel: Array(6).fill(.008), pwr: .02, rep: .01, depRate: .05, nfa0: 5000, capex: [0, 800, 700, 500, 300, 200],
    dso: [85, 88, 92, 95, 100, 105], dio: [40, 42, 45, 45, 48, 50], dpo: [50, 52, 55, 55, 58, 60], lt: [3000, 3300, 3600, 3800, 3900, 4000], st: [600, 700, 800, 850, 900, 950], rate: .105, tax: .25, payout: Array(6).fill(0), shareCap: 800, resBase: 300, re0: 500, invNC: 100, oi: .004, shares: 80000000 }),
  mk({ id: 'smp_nocash', name: 'FastGrow Distributors Pvt Ltd (sample — profitable, negative operating cash flow)', address: 'Okhla Phase II, New Delhi', industry: 'Trading', sub: 'FMCG distribution', nature: 'Distribution of consumer goods', type: 'trade', constitution: 'Private Limited', doi: '2016-02-10',
    sales: [2000, 2700, 3600, 4800, 6300, 8100], cogsPct: Array(6).fill(.893), emp: Array(6).fill(.025), adm: Array(6).fill(.012), sel: Array(6).fill(.015), pwr: .003, rep: .002, depRate: .10, nfa0: 120, capex: [0, 30, 40, 50, 60, 80],
    dso: [35, 42, 52, 62, 72, 82], dio: [30, 36, 42, 48, 54, 60], dpo: [28, 28, 28, 28, 28, 28], lt: [100, 140, 190, 250, 320, 400], st: [250, 420, 650, 950, 1300, 1700], rate: .10, tax: .25, payout: Array(6).fill(0), shareCap: 100, resBase: 0, re0: 150, invNC: 0, oi: .003, cashPct: .05 }),
  mk({ id: 'smp_decl', name: 'Classic Print & Packaging Co (sample — declining sales and profit)', address: 'Industrial Estate, Ludhiana, Punjab', industry: 'Manufacturing', sub: 'Printing and packaging', nature: 'Printing and packaging materials', type: 'mfg', constitution: 'Private Limited', doi: '2001-07-19',
    sales: [4000, 3800, 3500, 3150, 2800, 2450], cogsPct: [.71, .72, .735, .75, .765, .78], emp: [.085, .088, .092, .096, .10, .104], adm: Array(6).fill(.035), sel: [.03, .031, .032, .034, .036, .038], pwr: .04, rep: .012, depRate: .09, nfa0: 1700, capex: [0, 40, 20, 10, 10, 0],
    dso: [60, 63, 68, 74, 80, 88], dio: [65, 70, 78, 88, 98, 110], dpo: [45, 44, 42, 40, 38, 36], lt: [600, 540, 480, 420, 360, 300], st: [300, 340, 400, 470, 540, 620], rate: .10, tax: .25, payout: [.1, .1, .05, 0, 0, 0], shareCap: 350, resBase: 120, re0: 800, invNC: 30, oi: .004 })
];
FI.makeSamples = function () { const out = SAMPLES.map(build); out.forEach(c => { c.updatedAt = Date.now(); }); return out; };
FI.sampleParams = SAMPLES;
})(typeof window !== 'undefined' ? window : globalThis);
