# FINANCIAL INTELLIGENCE 360° — User Manual

## 1. What it is
An offline financial-statement analysis and decision-support tool. It reads balance sheets, profit-and-loss statements and cash-flow statements, validates them, calculates 80+ ratios, reads them from banker, business-owner and investor viewpoints, diagnoses weak areas, proposes corrective actions, simulates what-if changes and prints reports. It runs entirely in your browser; no server, login or registration.

## 2. Opening the application
Open `index.html` in a current browser (Chrome, Edge, Firefox, Safari). Keep the `libs` folder next to it if you want PDF import. Nothing needs installing and no internet is needed.

## 3. Five-minute tour
1. Dashboard → **Load 8 sample companies** (fictional) to explore.
2. Pick a company and year in the top bar.
3. Open Financial Ratios, click any row to see formula, inputs, calculation, benchmark, interpretation, three perspectives and corrective action.
4. Open Banker / Business / Investor Analysis, Diagnosis, Corrective Action Plan, What-if, Final Reports.

## 4. Your own company
**Company Profile** → New company; fill name, industry (12 choices), constitution, framework, standalone/consolidated, audit status, and the **unit** your figures use (rupees, thousands, lakhs, crores).
**Financial Statement Input** → *Add financial year* (enter the year in which the FY ends: 2025 = FY 2024-25). Enter at least two, preferably five, years.

### Manual entry
Enter only individual heads; subtotals calculate automatically. Fields marked *memo* are already inside another head and are never added again. If inventory components and the inventory total are both entered, components are used. Supplementary information (principal repayments, credit sales, share data, etc.) is kept separate from reported figures.

### Excel / CSV import
Import tab → download a template → fill it → upload. Headings must be financial years (FY2025, 2024-25, 31-03-2025, Mar-25). Review the mapping table, correct uncertain matches, choose the file's unit, and press *Confirm import*. Existing figures are replaced only after you confirm. Two lines mapped to one field are blocked.

### PDF import
In the Import tab, drag a PDF onto the dashed box or press *Choose PDF / Excel / CSV*. Optionally pick the statement type (Balance Sheet, Profit and Loss, Cash Flow) or leave auto-detect. The PDF is read on your device. Works for text-based PDFs only. Extracted lines appear for verification; uncertain lines are left unticked. Scanned PDFs and password-protected PDFs cannot be read; use Excel/CSV or manual entry.

### Heads not in the list
Use *+ Add head* (balance sheet, P&L) or *+ Add line* (cash flow) at the bottom of the grid. The new head appears for every year and flows into totals and ratios. Unmatched lines in an import are left out until you add a head for them.

## 5. Statement Validation
Checks: balance-sheet tally, P&L arithmetic, cash-flow reconciliation and further consistency checks. Each shows **Passed / Warning / Error / Information unavailable**. The application never alters your figures to make them tally; you can record an explanation beside any discrepancy.

## 6. Ratios
Eight categories (liquidity, solvency, profitability, activity, coverage, market, cash flow, specialised) plus Bank/NBFC mode. *NM* = not meaningful (zero/negative denominator). *Insufficient data* = inputs missing. Items marked APPROXIMATION say what was assumed. The *i* icon explains any ratio.

### Formula and figures for any ratio
Click any underlined ratio name on any screen to see the formula, the exact figures taken (with their source), and the calculation.

### Listen and Ask
*🔊 Listen* reads the current page (or selected text) aloud. *💬 Ask* answers how-to and ratio questions from built-in help, and — if you enable AI in Settings — questions about the selected company, with the exact text shown and your consent required each time.

## 7. Comparative analysis and benchmarking
Five-year trends with direction judged per ratio. Company-vs-company comparison first lists differences (industry, year, unit, framework, basis). **Benchmarks**: four separate sets — banking reference, industry, internal targets, user thresholds. No industry figure is pre-loaded; import verified ones (Excel template) or type them with source and period.

## 8. Scores
Six categories, weights editable in Settings (default 15/20/20/15/15/15). Coverage and confidence are shown. Banker, business and investor scores use their own weights. **Scores are internal indicators, not credit or investment ratings.**

## 9. What-if
Enter assumptions (sales %, margin points, expense cut, collection days, inventory %, interest rate, equity, debt conversion). The result shows existing vs simulated amounts and ratios and lists every assumption. The real statements are never changed. *Reset* clears.

## 10. Reports
Seven kinds (complete 22-section report, executive summary, banker, business owner, investor, diagnosis, corrective action). **Print / Save as PDF** opens the browser print dialog — choose *Save as PDF*. Also: printable HTML, Excel workbook, ratios CSV. Enter preparer name and designation first. Reports carry a disclaimer and never claim audit, certification or approval.

## 11. Settings, backup, privacy
Theme, number format (Indian lakh/crore grouping or international), DSCR method, EBIT treatment, tolerance, scoring weights, optional AI. **Backup**: export all data (optionally password-encrypted with AES-256; a lost password cannot be recovered) and restore (replace or merge). **Delete** requires confirmation; deleting all data requires typing DELETE. Data lives only in this browser; clearing site data deletes it, so back up regularly.

## 12. Optional AI interpretation
Off by default. Enable in Settings, enter your own endpoint, model and key (key kept in memory only). Each use shows the exact text to be sent (calculated ratios and scores only; company name withheld unless you tick a box) and needs your consent. Everything works without it.

## 13. Limits
Ratios describe historical figures you entered; they cannot assess management, security, fraud, outlook or later events. Use the output as decision support for a qualified person.
