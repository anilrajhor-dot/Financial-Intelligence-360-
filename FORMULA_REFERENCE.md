# FINANCIAL INTELLIGENCE 360° — Formula Reference

Generated from the calculation engine (`src/engine.js`), so it always matches what the application computes. Every ratio is calculated in one place (the engine); no screen calculates its own figures.

## Conventions

- **Year key** = calendar year in which the financial year ends (2025 = FY 2024-25).
- **Units**: figures are held in the company unit (rupees, thousands, lakhs, crores). Ratios are unit-free; percentage ratios are expressed as % (×100), times-ratios as x, period ratios as days (days in year = 365 by default, editable).
- **Average balances**: where a ratio says *average*, it is (opening + closing) ÷ 2. If no previous-year balance exists, the closing balance is used and this is disclosed on the ratio screen.
- **Net sales** = revenue from operations (other income excluded).
- **EBITDA** = Net sales − COGS − operating expenses (employee, admin, selling, repairs, power & fuel). Other income and exceptional items are excluded.
- **EBIT** = EBITDA − depreciation & amortisation. Other income is excluded by default; Settings can include it.
- **COGS** = opening stock + purchases + direct and manufacturing expenses − closing stock (or the amount derived from entered heads).
- **PBT / PAT**: reported figures are used when entered; calculated figures are used for cross-checks only (Statement Validation).
- **Inventory**: sum of components (raw material, WIP, finished goods, stock-in-trade); if components are absent the total field is used. Never both.
- **Interest-bearing debt** = long-term borrowings + short-term borrowings + current maturities of long-term debt (+ other interest-bearing items entered).
- **Tangible net worth** = shareholders’ funds − intangible assets. **Total outside liabilities** = total liabilities − shareholders’ funds.
- **Credit sales / credit purchases**: if not entered, total sales / purchases are used and flagged **APPROXIMATION**.
- **NM** (Not Meaningful) is returned when a denominator is zero or negative or the result would mislead; **Insufficient Data** when required inputs are missing. Infinity and NaN are never shown.

## Documented design decisions (deviations from a literal reading of the specification)

1. **Equity multiplier (EQMULT / DUP_EM)** uses *average total assets ÷ average equity*, so that Net profit margin × Asset turnover × Equity multiplier reconciles exactly to ROE (which uses average equity). A closing-balance equity multiplier would not reconcile with an average-based ROE.
2. **DSCR** has three methods (Settings): *Standard* = (PAT + depreciation + amortisation + interest on term debt) ÷ (interest on term debt + principal repayment); *EBITDA* = (EBITDA − tax) ÷ (interest + principal); *Cash-flow* = (operating cash flow + interest) ÷ (interest + principal). Where interest on term debt or principal repayment are not entered, total finance cost / current maturities are used and flagged APPROXIMATION.
3. **ROCE** = EBIT ÷ average (total assets − current liabilities).
4. **Return on investment (ROI)** uses other income as a proxy for investment income unless *investment income* is entered in Additional information.
5. **Net NPA ratio** (bank/NBFC) = net NPA ÷ (advances − provisions), the conventional definition.
6. **Operating expense ratio** excludes COGS.
7. **Altman Z-score** model is chosen automatically and the reason is displayed: original *Z* for a publicly traded manufacturing company with market capitalisation entered; *Z′* for other manufacturing companies; *Z″* for non-manufacturing (services, trading, etc.). Zones and limits are shown with the result. It is a model-based estimate, not a rating, and is not applied to banks/NBFCs.
8. **Benchmarks**: no industry benchmark is pre-loaded. Banking-reference defaults (CR 1.33, QR 1.0, TOL/TNW ≤ 3, DSCR 1.5, ICR 2, D/E ≤ 2) are conventional lending norms, editable, and kept separate from industry benchmarks, internal targets and user thresholds.

## Ratio library

### A. Liquidity Ratios

*Standard accounting ratio*

| Code | Ratio | Formula | Unit | Better when | Limitation |
|---|---|---|---|---|---|
| CR | Current Ratio | Current Assets ÷ Current Liabilities | times | Higher (alert if very high) | Quality of current assets matters (slow stock and old debtors inflate it). Seasonal businesses and cash-rich service firms differ widely. |
| QR | Quick Ratio (Acid Test) | (Current Assets − Inventory − Prepaid Expenses) ÷ Current Liabilities | times | Higher | Treats all receivables as fully liquid; ignores their age. |
| ALR | Absolute Liquid Ratio | (Cash + Bank Balances + Eligible Marketable Securities) ÷ Current Liabilities | times | Higher | Very conservative; many sound businesses run low absolute liquidity by using overdraft limits. |
| CASHR | Cash Ratio | Cash and Cash Equivalents ÷ Current Liabilities | times | Higher | Undrawn working-capital limits are not captured. |
| WC | Working Capital | Current Assets − Current Liabilities | amount | Higher | An absolute amount; size-dependent. Negative working capital can be normal in some cash businesses. |
| WC_TA | Working Capital to Total Assets | Working Capital ÷ Total Assets | times | Higher | Asset-heavy businesses naturally show low values. |
| NWC_S | Net Working Capital to Sales | Net Working Capital ÷ Net Sales × 100 | % | Context-dependent | Industry-specific; read with turnover ratios. |
| CA_TA | Current Assets to Total Assets | Current Assets ÷ Total Assets × 100 | % | Context-dependent | Descriptive only. |
| INV_CA | Inventory to Current Assets | Inventory ÷ Current Assets × 100 | % | Context-dependent | Not applicable to pure service businesses. |
| REC_CA | Receivables to Current Assets | Trade Receivables ÷ Current Assets × 100 | % | Context-dependent | Read with collection period. |
| CASH_CA | Cash to Current Assets | Cash and Cash Equivalents ÷ Current Assets × 100 | % | Context-dependent | Very high values may indicate idle funds; very low may indicate overdraft reliance. |

### B. Solvency and Leverage Ratios

*Standard accounting ratio*

| Code | Ratio | Formula | Unit | Better when | Limitation |
|---|---|---|---|---|---|
| DE | Debt-Equity Ratio | Total Interest-Bearing Debt ÷ Tangible Net Worth | times | Lower | Differs from TOL/TNW, which counts ALL outside liabilities. Uses tangible net worth (after deducting intangibles). |
| TD_TA | Total Debt to Total Assets | Total Interest-Bearing Debt ÷ Total Assets | times | Lower | Book values of assets may differ from market values. |
| TOL_TNW | Total Outside Liabilities to Tangible Net Worth | Total Outside Liabilities ÷ Tangible Net Worth | times | Lower | Includes non-interest-bearing items like trade payables; compare with Debt-Equity to see how much is borrowing. |
| LTD_E | Long-Term Debt to Equity | Long-Term Debt ÷ Shareholders’ Equity | times | Lower | Current maturities are included so repayments due within a year are not hidden. |
| PROP | Proprietary Ratio | Shareholders’ Funds ÷ Total Assets | times | Higher | Reserves may include revaluation surplus. |
| GEAR | Capital Gearing Ratio | Fixed Interest-Bearing Capital ÷ Equity Shareholders’ Funds | times | Lower | Preference capital must be entered in Supplementary info to be recognised. |
| DEBT_CAP | Debt to Capitalisation | Total Debt ÷ (Total Debt + Equity) | times | Lower | Uses book equity. |
| DEBT_EBITDA | Debt to EBITDA | Total Interest-Bearing Debt ÷ EBITDA | times | Lower | EBITDA is not cash flow; ignores capex and working-capital needs. |
| FINLEV | Financial Leverage | Total Assets ÷ Shareholders’ Equity | times | Lower | For banks/NBFCs high leverage is structural. |
| EQMULT | Equity Multiplier | Average Total Assets ÷ Average Shareholders’ Equity | times | Lower | Methodology note: average assets are used (instead of closing) for DuPont consistency. |

### C. Profitability Ratios

*Standard accounting ratio*

| Code | Ratio | Formula | Unit | Better when | Limitation |
|---|---|---|---|---|---|
| GPM | Gross Profit Margin | Gross Profit ÷ Net Sales × 100 | % | Higher | Classification of costs between COGS and overheads differs between firms. |
| NPM | Net Profit Margin | Net Profit After Tax ÷ Net Sales × 100 | % | Higher | Includes other income and exceptional items; compare with operating margin. |
| OPM | Operating Profit Margin | (EBITDA − Depreciation − Amortisation) ÷ Net Sales × 100 | % | Higher | Excludes other income by definition. |
| EBITDAM | EBITDA Margin | EBITDA ÷ Net Sales × 100 | % | Higher | Ignores capex intensity. |
| EBITM | EBIT Margin | EBIT ÷ Net Sales × 100 | % | Higher | Result depends on the other-income setting. |
| ROCE | Return on Capital Employed | EBIT ÷ Average Capital Employed × 100  (Capital Employed = Total Assets − Current Liabilities) | % | Higher | Revalued or old assets distort it; cash-heavy balance sheets dilute it. |
| ROE | Return on Equity | (Profit After Tax − Preference Dividend) ÷ Average Equity Shareholders’ Funds × 100 | % | Higher | High ROE can result from high debt, not just good performance. |
| ROA | Return on Assets | Profit After Tax ÷ Average Total Assets × 100 | % | Higher | Interest cost is already deducted, so debt-funded assets look worse than equity-funded ones. |
| ROI | Return on Investment | Investment Return ÷ Average Investments × 100  (Investment return = user-provided investment income, else Other Income) | % | Context-dependent | Approximation unless investment income is entered separately. |
| RONW | Return on Net Worth | Profit After Tax ÷ Average Net Worth (Shareholders’ Funds) × 100 | % | Higher | Equals ROE when there is no preference capital. |
| OPEXR | Operating Expense Ratio | (Employee + Admin + Selling + Repairs + Power & Fuel + Depreciation/Amortisation) ÷ Net Sales × 100  (excludes COGS and finance cost) | % | Lower | Definition varies across institutions; this one excludes cost of goods sold. |
| INTCOST | Interest Cost Ratio | Finance Cost ÷ Net Sales × 100 | % | Lower | Capital-intensive sectors naturally show higher values. |
| ETR | Effective Tax Rate | Tax Expense ÷ Profit Before Tax × 100 | % | Context-dependent | Not meaningful when pre-tax profit is zero or negative. Deferred tax can distort single years. |
| CASHPM | Cash Profit Margin | (PAT + Depreciation + Amortisation) ÷ Net Sales × 100 | % | Higher | Ignores other non-cash items and working-capital movements. |

### D. Activity and Efficiency Ratios

*Standard accounting ratio*

| Code | Ratio | Formula | Unit | Better when | Limitation |
|---|---|---|---|---|---|
| INVT | Inventory Turnover Ratio | Cost of Goods Sold ÷ Average Inventory | times | Higher | Year-end stocking before a season distorts the average. |
| INVD | Inventory Holding Period | 365 ÷ Inventory Turnover Ratio | days | Lower | Same as inventory turnover. |
| DEBT | Debtors Turnover Ratio | Net Credit Sales ÷ Average Trade Receivables | times | Higher | Uses total sales when credit sales are not entered (disclosed). |
| DSO | Average Collection Period (Debtor Days) | 365 ÷ Debtors Turnover Ratio | days | Lower | Compare with credit terms offered. |
| CRT | Creditors Turnover Ratio | Net Credit Purchases ÷ Average Trade Payables | times | Context-dependent | Higher is not always better: a very fast payment cycle may mean lost credit. |
| DPO | Average Payment Period (Creditor Days) | 365 ÷ Creditors Turnover Ratio | days | Context-dependent | Stretching payables improves cash but can strain supplier relations and MSME payment rules. |
| FAT | Fixed Asset Turnover Ratio | Net Sales ÷ Average Net Fixed Assets | times | Higher | Old, depreciated assets flatter the ratio. |
| TAT | Total Asset Turnover Ratio | Net Sales ÷ Average Total Assets | times | Higher | Asset-heavy industries have low values by nature. |
| WCT | Working Capital Turnover Ratio | Net Sales ÷ Average Net Working Capital | times | Context-dependent | Not meaningful when working capital is zero or negative. |
| CET | Capital Employed Turnover Ratio | Net Sales ÷ Average Capital Employed | times | Higher | Same limits as ROCE. |
| OC | Operating Cycle | Inventory Holding Period + Receivables Collection Period | days | Lower | Inherits the approximations of its components. |
| CCC | Cash Conversion Cycle | Inventory Holding Period + Collection Period − Payment Period | days | Lower | Sensitive to period-end balances. |

### E. Debt Servicing and Coverage Ratios

*Standard accounting ratio*

| Code | Ratio | Formula | Unit | Better when | Limitation |
|---|---|---|---|---|---|
| ICR | Interest Coverage Ratio | EBIT ÷ Finance Costs | times | Higher | Profit is not cash; ignores principal repayments (see DSCR). |
| EBITDAICR | EBITDA Interest Coverage | EBITDA ÷ Finance Costs | times | Higher | Ignores capex and tax. |
| DSCR | Debt Service Coverage Ratio (DSCR) | See method selected in Settings | times | Higher | Institutions use different conventions; the exact formula and adjustments are displayed with every result. |
| CFTD | Cash Flow to Total Debt | Operating Cash Flow ÷ Total Interest-Bearing Debt | times | Higher | Single-year cash flow can be volatile. |
| OCFACL | Operating Cash Flow to Average Current Liabilities | Operating Cash Flow ÷ Average Current Liabilities | times | Higher | Needs two balance sheets for a true average. |
| FCCR | Fixed Charge Coverage Ratio | (Profit Before Tax + Finance Costs + Other Fixed Charges) ÷ (Finance Costs + Other Fixed Charges) | times | Higher | Lease charges must be entered separately to be included. |
| DEBT_OCF | Debt to Operating Cash Flow | Total Debt ÷ Operating Cash Flow | times | Lower | Ignores capex. |
| EBITDA_TD | EBITDA to Total Debt | EBITDA ÷ Total Debt | times | Higher | Inverse view of Debt/EBITDA. |

### F. Investor and Market Ratios

*Standard accounting ratio (needs market data)*

| Code | Ratio | Formula | Unit | Better when | Limitation |
|---|---|---|---|---|---|
| EPS | Earnings Per Share (EPS) | Profit Available to Equity Shareholders ÷ Weighted Average Number of Equity Shares | Rs | Higher | Dilution and bonus issues require careful share counts. |
| PE | Price Earnings Ratio | Market Price Per Share ÷ EPS | times | Context-dependent | Requires external market price; not meaningful for loss-making firms. |
| BVPS | Book Value Per Share | Equity Shareholders’ Funds ÷ Number of Equity Shares | Rs | Higher | Book value may differ greatly from market or realisable value. |
| PB | Price to Book Value | Market Price Per Share ÷ Book Value Per Share | times | Context-dependent | Needs external price. |
| DPR | Dividend Payout Ratio | Equity Dividend ÷ Profit Available to Equity Shareholders × 100 | % | Context-dependent | Not meaningful in loss years. |
| DY | Dividend Yield | Dividend Per Share ÷ Market Price Per Share × 100 | % | Context-dependent | Needs external price. |
| EY | Earnings Yield | EPS ÷ Market Price Per Share × 100 | % | Context-dependent | Needs external price. |
| EV_EBITDA | Enterprise Value to EBITDA | (Market Capitalisation + Debt − Cash) ÷ EBITDA | times | Context-dependent | Needs external market data. |

### G. Cash Flow Ratios

*Standard cash-flow ratio*

| Code | Ratio | Formula | Unit | Better when | Limitation |
|---|---|---|---|---|---|
| OCFR | Operating Cash Flow Ratio | Operating Cash Flow ÷ Current Liabilities | times | Higher | Year-end liabilities may be unrepresentative. |
| CFD | Cash Flow to Debt Ratio | Operating Cash Flow ÷ Total Debt | times | Higher | See Cash Flow to Total Debt. |
| CFNP | Cash Flow to Net Profit | Operating Cash Flow ÷ Profit After Tax | times | Higher | Not meaningful when profit is zero or negative. |
| FCF | Free Cash Flow | Operating Cash Flow − Capital Expenditure | amount | Higher | Growth capex makes FCF temporarily negative in healthy expanding firms. |
| CFM | Cash Flow Margin | Operating Cash Flow ÷ Net Sales × 100 | % | Higher | Industry-specific. |
| CFADEQ | Cash Flow Adequacy Ratio | Operating Cash Flow ÷ (Capital Expenditure + Debt Repayment + Dividends) | times | Higher | Missing components are treated as nil. |
| OCFTA | Operating Cash Flow to Total Assets | Operating Cash Flow ÷ Average Total Assets | times | Higher | Compare across years rather than across industries. |

### H. Specialised and Analytical Indicators

*Analytical indicator / model-based estimate*

| Code | Ratio | Formula | Unit | Better when | Limitation |
|---|---|---|---|---|---|
| DUP_NPM | DuPont: Net Profit Margin | PAT ÷ Net Sales × 100 | % | Higher | Same as Net Profit Margin. |
| DUP_TAT | DuPont: Asset Turnover | Net Sales ÷ Average Total Assets | times | Higher | Same as Total Asset Turnover. |
| DUP_EM | DuPont: Equity Multiplier | Average Total Assets ÷ Average Equity | times | Lower | Same as Equity Multiplier. |
| DUP_ROE | DuPont: ROE (product of three components) | Net Margin × Asset Turnover × Equity Multiplier | % | Higher | Equals PAT ÷ average equity (before any preference dividend adjustment). |
| SGR | Sustainable Growth Rate | ROE × Retention Ratio ÷ (1 − ROE × Retention Ratio) | % | Context-dependent | Analytical model estimate; assumes constant ratios. |
| ACCR | Accruals Ratio (Earnings Quality) | (Profit After Tax − Operating Cash Flow) ÷ Average Total Assets × 100 | % | Lower | Analytical indicator, not an accounting ratio. |
| OI_PBT | Other Income to Profit Before Tax | Other Income ÷ Profit Before Tax × 100 | % | Lower | Not meaningful if PBT ≤ 0. |
| CMR | Contribution Margin Ratio | (Net Sales − Variable Costs) ÷ Net Sales × 100 | % | Higher | Depends entirely on the user’s fixed/variable split. |
| BEP | Break-even Sales | Fixed Costs ÷ Contribution Margin Ratio | amount | Lower | Single-product, linear-cost model. |
| MOS | Margin of Safety | (Net Sales − Break-even Sales) ÷ Net Sales × 100 | % | Higher | Model estimate. |

### I. Banks / NBFC Specialised Ratios

*Sector-specific ratio*

| Code | Ratio | Formula | Unit | Better when | Limitation |
|---|---|---|---|---|---|
| GNPA | Gross NPA Ratio | Gross NPA ÷ Gross Advances × 100 | % | Lower | Depends on NPA recognition norms. |
| NNPA | Net NPA Ratio | Net NPA ÷ Net Advances × 100 (approx. net advances = gross advances − provisions held) | % | Lower | Net advances approximated when not reported. |
| PCR | Provision Coverage Ratio | Provisions against NPAs ÷ Gross NPA × 100 | % | Higher | Regulatory provisioning norms vary by asset class. |
| NIM | Net Interest Margin | Net Interest Income ÷ Average Interest-Earning Assets × 100 | % | Higher | Needs average earning assets. |
| COST_INC | Cost-to-Income Ratio | Operating Expenses ÷ (Net Interest Income + Other Income) × 100 | % | Lower | Depends on business model. |
| CD | Credit-Deposit Ratio | Gross Advances ÷ Total Deposits × 100 | % | Context-dependent | Not applicable to NBFCs without deposits. |
| CRAR | Capital Adequacy Ratio (as reported) | CRAR as reported by the institution | % | Higher | Regulatory minimums differ by institution category and are not preset here. |


## Banker toolkit formulas (version 1.1)

| Item | Formula |
|---|---|
| OCL | Total current liabilities − short-term bank borrowings |
| Working capital gap | Current assets − OCL |
| MPBF Method I | 0.75 × (CA − OCL) |
| MPBF Method II | 0.75 × CA − OCL |
| MPBF Method III | 0.75 × (CA − core CA) − OCL |
| Turnover method | 20% of turnover (25% requirement less 5% margin) |
| Projected DSCR (term-loan basis) | (PAT + depreciation + term-debt interest) ÷ (term-debt interest + principal repaid) |
| Projected interest cover | (EBITDA − depreciation) ÷ (term + working-capital interest) |
| Break-even sales | (operating expenses + depreciation + interest) ÷ gross-margin ratio |
| Beneish M | −4.84 + 0.920 DSRI + 0.528 GMI + 0.404 AQI + 0.892 SGI + 0.115 DEPI − 0.172 SGAI + 4.679 TATA − 0.327 LVGI |
| TATA | (PAT − operating cash flow) ÷ total assets; if cash flow is not entered, estimated from working-capital movements and flagged |
| Peer median | Median of the selected peers’ latest-year ratio; rank counts peers better than the company (direction from the ratio’s definition) |
| CMA Form VI check | Derived net surplus must equal the actual change in net working capital; a difference means the statements do not balance |


## Version 1.2 formulas

| Item | Formula |
|---|---|
| Projected receivables / inventory / payables | Sales × receivable days ÷ 365; cost of sales × inventory days ÷ 365; cost of sales × payable days ÷ 365 (defaults from the latest year) |
| Projected cash | Previous cash + PAT + depreciation − capex − Δreceivables − Δinventory + Δpayables − principal repaid + new loan − dividends |
| Projected shareholders’ funds | Previous + PAT − dividends |
| Limit utilisation (bank statement) | Average of monthly average overdrawn balance ÷ limit |
| Cash share | Credits whose narration mentions cash deposit ÷ total credits |
| GST / bank difference % | (Second − first) ÷ first × 100 as labelled on screen |
| Eligible security value | Value × (1 − margin %) |
| Security cover | Eligible value ÷ exposure (primary, collateral and total shown separately) |
| Group aggregate | Sum of each head across companies after converting to the first company’s unit |
