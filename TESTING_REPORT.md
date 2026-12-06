# FINANCIAL INTELLIGENCE 360° — Testing Report

Tests were executed against the built `index.html` (Chromium, via Playwright, loaded from `file://` with no network) and the calculation engine in Node. Scripts are in `tests/` and can be re-run (see README). Dates: 2026-12-05.

## 1. Manual-calculation verification (engine)

A small company was built so that every figure can be worked out by hand (formula column). Engine output is compared with the hand result (tolerance 1%).

| ID | Test case | Hand calculation | Expected | Actual | Result | Corrective action |
|---|---|---|---|---|---|---|
| TC01 | Balance sheet total assets | 320+140+100+92 | 652 | 652 | PASS | — |
| TC02 | Balance sheet total equity and liabilities | 360+120+172 | 652 | 652 | PASS | — |
| TC03 | Current ratio | 332/172 | 1.9302 | 1.9302 | PASS | — |
| TC04 | Quick ratio | (332-140)/172 | 1.1163 | 1.1163 | PASS | — |
| TC05 | Working capital | 332-172 | 160 | 160 | PASS | — |
| TC06 | Debt-equity (interest-bearing debt/net worth) | (120+70)/360 | 0.5278 | 0.5278 | PASS | — |
| TC07 | Total outside liabilities / TNW | 292/360 | 0.8111 | 0.8111 | PASS | — |
| TC08 | Gross profit margin % | (1000-540)/1000 | 46 | 46 | PASS | — |
| TC09 | EBITDA margin % | (460-180)/1000 | 28 | 28 | PASS | — |
| TC10 | Net profit margin % | 172.5/1000 | 17.25 | 17.25 | PASS | — |
| TC11 | Interest coverage (EBIT/interest) | 240/20 | 12 | 12 | PASS | — |
| TC12 | ROCE % (EBIT / average (total assets - current liabilities)) | 240/((450+480)/2) | 51.6129 | 51.6129 | PASS | — |
| TC13 | Return on equity % (PAT/average equity) | 172.5/((300+360)/2) | 52.2727 | 52.2727 | PASS | — |
| TC14 | Debtor days (average receivables) | (90+100)/2 /1000*365 | 34.675 | 34.675 | PASS | — |
| TC15 | Inventory days (avg inventory/COGS) | ((120+140)/2)/540*365 | 87.8704 | 87.8704 | PASS | — |
| TC16 | DSCR standard (PAT+dep+int)/(int+principal) | 232.5/50 | 4.65 | 4.65 | PASS | — |
| TC17 | Sales growth % | (1000-900)/900 | 11.1111 | 11.1111 | PASS | — |
| TC18 | DuPont product = ROE | NPM x TAT x EM | 52.2727 | 52.2727 | PASS | — |
| TC19 | DSCR EBITDA method: (EBITDA - tax)/(interest+principal) | (280-57.5)/50 | 4.45 | 4.45 | PASS | — |
| TC19b | DSCR cash-flow method: (CFO+interest)/(interest+principal) | (200+20)/50 | 4.4 | 4.4 | PASS | — |
| TC20 | ICR with other income in EBIT | (240+10)/20 | 12.5 | 12.5 | PASS | — |
| TC21 | Zero interest: ICR not Infinity/NaN | EBIT/0 | NM or ID status | NM | PASS | — |
| TC22 | Negative net worth: Debt-equity is Not Meaningful and adverse | debt / negative equity | NM (adverse) | NM adverse | PASS | — |
| TC23 | No P&L entered: margins = Insufficient Data (not 0) | — | ID | ID | PASS | — |
| TC24 | No opening balance: debtor days uses closing balance and discloses it | 100/1000*365 | 36.5 + disclosure | 36.50 / APPROXIMATION: total sales used because credit sales not provided / Closing balance — open | PASS | — |
| TC25 | Ratios unchanged when unit label changes | — | CR identical | 1.9302 | PASS | — |
| TC26 | Unbalanced balance sheet raises an error; figure not adjusted | 660 vs 652 | error + bank balance still 100 | error / bank 100 | PASS | — |
| TC27 | Balanced balance sheet passes validation | 652=652 | pass | pass | PASS | — |
| TC28 | What-if leaves original untouched | — | identical JSON | identical | PASS | — |
| TC29 | What-if +10% sales: sales = 1100 | 1000x1.10 | 1100 | 1100 | PASS | — |
| TC30 | Simulated balance sheet still balances | — | pass | pass | PASS | — |
| TC31 | 8 sample companies: balance sheets tally in all years | — | no errors | no errors | PASS | — |
| TC32 | 8 sample companies: cash flow reconciles | — | no errors | no errors | PASS | — |
| TC33 | No Infinity/NaN reported as a ratio value (all test companies, all years) | — | 0 | 0 | PASS | — |
| TC34 | Industry benchmarks empty by default (none invented) | — | {} | {} | PASS | — |
| TC35 | Score weights default 15/20/20/15/15/15 (sum 100) | — | 100 | 15/20/20/15/15/15 | PASS | — |

## 2. Browser functional tests

| Test case | Expected | Actual / evidence | Result | Corrective action |
|---|---|---|---|---|
| CSV import preview built | as described | [["Share capital","shareCapital",100,true],["Reserves and surplus","reserves",100,true],["Long-term borrowings","ltBorrowings",100,true],["Trade payables","trad | PASS | — |
| Total assets line not auto-included | as described | ["Total assets","",40,false] | PASS | — |
| Imported into 2024 and 2025 | as described | {"shareCapital":100,"reserves":260,"ltBorrowings":120,"tradePayables":90,"stBorrowings":70,"otherCL":12,"inventoryTotal":140,"tradeReceivables":100,"bankBalance | PASS | — |
| XLSX written then read back in browser | as described | [{"name":"Balance Sheet","rows":[["Particulars","FY2025"],["Share capital",100]]}] | PASS | — |
| XLSX upload preview | as described | [["Share capital","shareCapital","2024/2025"],["Reserves and surplus","reserves","2024/2025"]] | PASS | — |
| PDF text extraction + preview | as described | {"msg":"PDF text was extracted locally. Amounts and labels from PDFs can be wrong — every line below must be verified against the source. Lines the application  | PASS | — |
| Scanned/blank PDF gives clear message | as described | This PDF looks like a scanned image — it has no extractable text. OCR is not performed offline. Please upload a text-based PDF, or use the Excel/CSV templates,  | PASS | — |
| Encrypted backup: no plaintext, wrong pw rejected, right pw restores | as described | {"encrypted":true,"hasPlain":false,"bad":false,"good":9} | PASS | — |
| Data persists after reload (IndexedDB) | as described | as expected | PASS | — |
| Complete report has 21 numbered sections + cover | as described | sections=21 | PASS | — |
| Excel report downloads | as described | as expected | PASS | — |
| HTML report downloads | as described | as expected | PASS | — |
| Print-to-PDF renders | as described | as expected | PASS | — |
| No page errors | as described | as expected | PASS | — |
| Every data-act button has a handler (30 distinct) | as described | as expected | PASS | — |
| Every navigation link targets a real view | as described | as expected | PASS | — |
| Input grid rendered with data attributes | as described | {"y":"2025","k":"landBuildings"} | PASS | — |
| Shareholders’ funds auto-sum = 150 | as described | {"sf":150,"inv":30} | PASS | — |
| Inventory components used, total field not double-counted (30, not 1029) | as described | {"sf":150,"inv":30} | PASS | — |
| Validation screen shows tally error for incomplete BS | as described | as expected | PASS | — |
| Dark theme applies | as described | as expected | PASS | — |
| Theme persists | as described | as expected | PASS | — |
| Bank/NBFC ratios compute (GNPA 4.00, NNPA 15/975=1.54, CRAR 18) | as described | GNPA=4.00 NNPA=1.54 PCR=62.50 NIM=2.50 COST_INC=40.00 CRAR=18.00 | PASS | — |
| Mobile 390px: no page-level horizontal overflow | as described | as expected | PASS | — |
| No page errors | as described | as expected | PASS | — |

### 2b. Optional AI feature (tested against a mocked endpoint)

| Test case | Expected | Actual / evidence | Result | Corrective action |
|---|---|---|---|---|
| No network request on load/analysis | as described | as expected | PASS | — |
| AI disabled by default: explanatory dialog, nothing sent | as described | as expected | PASS | — |
| Payload preview excludes company name and raw statements | as described | Company: (name withheld) Industry: Manufacturing Perspective requested: banker Financial year: FY 20 | PASS | — |
| Send blocked without consent tick | as described | as expected | PASS | — |
| After consent exactly one request sent to configured endpoint | as described | https://api.anthropic.com/v1/messages | PASS | — |
| Request body has no company name; key not in body | as described | as expected | PASS | — |
| Response shown labelled AI-generated | as described | as expected | PASS | — |
| No API key patterns in source | as described | as expected | PASS | — |
| API key never written to storage | as described | as expected | PASS | — |
| No page errors | as described | as expected | PASS | — |

## 3. Screen-coverage test

For each of the 8 sample companies all 15 screens and every sub-tab (dashboard 7, input 5, ratio categories 10, comparative 2+8, benchmarking 5, settings 7, report types 7) were rendered and checked for runtime errors or the in-app error panel: **0 errors** (scripts `tests/smoke.js`, `tests/smoke2.js`). Every expandable ratio row, the information (i) pop-up and the What-if run were exercised.

## 4. Excel round trip

The sample statement workbooks in `samples/statements/` were re-imported through the import wizard for three companies (strong, weak, leveraged): 340 + 315 + 325 = 980 stored figures compared, **0 mismatches**, identical overall scores (`tests/roundtrip.js`).

## 5. Defects found and fixed during testing

| Defect | Found by | Fix |
|---|---|---|
| Runtime error in warning engine (growth/Altman not computed before flags) | probe | Order of calculation corrected in `FI.analyse` |
| Sample companies too extreme / weak-liquidity sample showed CR > 1 | probe | Sample drivers re-tuned (current ratio now 0.92) |
| Import tab key mismatch (import screen could not be reached after confirm) | func test | Corrected to `inputTab` |
| PDF line with number glued to label ("Reserves and surplus 260") read as a label with one value | PDF test | Trailing numbers are now peeled from the label |
| PDF page headings read as data lines | PDF test | Heading lines ignored |
| "Property, plant and equipment" (aggregate) not matched | CSV test | Alias added to `otherTangible` |
| Report page overflowed horizontally on a 390 px phone | UI test | Tables/figures scroll inside the report on screen |
| Test expectations mis-stated (total liabilities incl. equity; ROCE denominator; EBITDA-DSCR deducting tax; NNPA denominator) | calc test | Engine confirmed correct against its documented definition; tests corrected |

## 6. Known limitations (not defects)

- **PDF export** uses the browser print dialog (Save as PDF); the application does not embed a PDF writer. Sample PDFs in `samples/reports/` were produced that way.
- **PDF import** works only for text-based PDFs, and extraction of statement layouts can be imperfect, so every line is shown for verification and uncertain lines are left unticked. Scanned PDFs are detected and refused with a clear message (no OCR).
- **Charts** are built-in SVG, not Chart.js.
- **No NBFC sample company** is included; the Bank/NBFC mode was verified with a hand-built company (GNPA 4.00, NNPA 1.54, PCR 62.5, NIM 2.5, cost-to-income 40, CRAR 18).
- The Hindi interface covers the menu, report headings/cover/disclaimer and common headings and buttons; most explanatory text remains English.
- Not tested on Safari/Firefox or on physical phones; tested in Chromium at desktop and 390 px widths.
- The AI feature was tested against a mocked endpoint (consent gate, payload preview, no key in storage or source) but not against a live provider (no network or key in the test environment).
- Industry benchmarks are intentionally empty; benchmark comparison screens were tested with the "not available" text.


## 7. Version 1.1 additions — banker toolkit and import routes

| Area | Test | Result |
|---|---|---|
| MPBF | Method I 172.5, II 147, III with core CA 40 = 117, turnover method 200 / 240 — hand-calculated | Pass |
| Projection | Year-1 sales 1,100, EBITDA 110, depreciation 32, PBT 59, PAT 44.25, DSCR 2.1012, break-even 903.33; new-loan repayment schedule; stress shocks | Pass |
| Beneish | DSRI, SGI, LVGI recomputed independently; M equals −4.84 + Σ coefficient × value; not applied to banks | Pass |
| Covenants / audit | Met and breached; audit tick raises a critical flag; contingent liabilities flag; no flags when nothing recorded | Pass |
| CMA | 5 sheets; Form VI derived surplus equals actual change in NWC for all balanced samples (an unbalanced prior year was correctly exposed as a difference) | Pass |
| Peers | Median recomputed manually | Pass |
| Screens | 7 new screens × 4 companies, no errors, every button handled; 390 px width, no overflow | Pass |
| Imports | Trial balance (CSV via file chooser; sign handling; Tally-style aliases; Dr/Cr totals reported; confirm writes to chosen year), paste with year headings, XBRL (dimensioned fact skipped; year from period date), web address (no request without consent; failure explained) | Pass |
| Reports | Appraisal Note renders with no sanction recommendation; Hindi headings/cover/disclaimer | Pass |
| Voice | Mic button appears only where speech recognition exists; spoken question answered | Pass (simulated recogniser) |
| Regression | calc, func, ui, roundtrip, ask, speak, smoke, smoke2 | Pass |

Defects found and fixed while building: missing bracket in the funds-flow check row; AQI undefined when a company has no non-current assets other than fixed assets (now neutral 1.0 with a note); a name clash with an existing `FI.nature` (renamed); Peer table compared absolute amounts (excluded).

**Limitations of this phase.** Tally/Busy/Zoho/Vyapar were not tested against real exports from those products, only against generic Debit/Credit and closing-balance layouts; ledger names vary widely, so every mapped line must be reviewed. XBRL was tested with a hand-made instance, not an MCA filing. Web-address import was tested only for the consent gate and failure path. Voice recognition was tested with a simulated recogniser; real accuracy (including Hindi) depends on the browser. Hindi covers headings, cover and disclaimer only. Sector playbooks are general checklists written for this app and have not been reviewed by a sector specialist.


## 8. Version 1.2 additions

| Area | Test | Result |
|---|---|---|
| Projected balance sheet | Receivables, cash (cash-flow identity) and equity hand-calculated; assets − liabilities = 0 in every year; funding gap flagged | Pass |
| Bank statement | Header detection; dates in dd/mm/yyyy, yyyy-mm-dd, dd-Mon-yyyy and Excel serial form; credits/debits totals; return detection; cash share; OD utilisation; clear error for unreadable files; transactions not stored | Pass |
| GST | +25% flagged; bank credits converted from rupees to lakhs | Pass |
| Sanctions / security | Overdue / 30 / 90-day status; cover 0.6 / 0.6 / 1.2 times hand-calculated | Pass |
| Group | Crore company converted to lakhs and added; analysis runs; UI total equals sum of members | Pass |
| Screens | 6 screens × 3 companies, no errors, all buttons handled; 390 px no overflow | Pass |
| Exports | Bank month-wise xlsx, portfolio xlsx, Word .doc of appraisal note | Pass |
| PWA | Service worker registers over http, manifest readable, cache created | Pass (Chromium) |
| Tour, Hindi | Steps and close; headings translated | Pass |

**Not done / limitations.** OCR for scanned PDFs and Chart.js were not added (no OCR or chart library available to bundle offline); charts remain built-in SVG. Real Tally/Busy/Zoho/Vyapar and bank-statement exports were not available — bank parsing was tested on generic layouts with the common heading words, and each bank’s narration wording differs. The PWA cache was tested in Chromium only, over local http; iOS Safari install behaviour was not tested. Word export is HTML saved as .doc (opens in Word; no charts).
