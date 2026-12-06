# FINANCIAL INTELLIGENCE 360°

Developed by **ANIL SHARMA** (Former General Manager, Central Bank of India).

Offline-first financial statement analysis and decision-support system: validate statements, compute 87 ratios, read them from banker / business-owner / investor perspectives, diagnose weaknesses, plan corrective actions, simulate what-ifs and produce reports. HTML5 + CSS3 + vanilla JavaScript. No server, no login, no tracking; data stays in the browser (IndexedDB + LocalStorage).

## Run
Open `index.html` (it is fully self-contained, including the PDF reader). See `docs/OFFLINE_INSTRUCTIONS.md`.

## Folder
| Path | Contents |
|---|---|
| `index.html` | The complete application (generated) |
| `libs/pdfjs-embed.js` | Optional build input: PDF.js (Apache-2.0), already embedded inside `index.html` |
| `src/` | Source: `engine.js` (single calculation engine + data model), `rules.js` (interpretation, diagnosis), `samples.js`, `io.js` (Excel/CSV/PDF/backup), `app-*.js` (UI), `styles.css` |
| `build.py` | Concatenates `src/` into `index.html` and regenerates `libs/pdfjs-embed.js` |
| `templates/` | Excel and CSV input templates; industry-benchmark import template |
| `samples/statements/` | The 8 fictional sample companies as import-ready Excel files |
| `samples/reports/` | Sample reports (PDF, HTML, Excel) |
| `docs/` | `USER_MANUAL.md`, `FORMULA_REFERENCE.md`, `TESTING_REPORT.md`, `OFFLINE_INSTRUCTIONS.md` |
| `tests/` | Node and Playwright test scripts |

## Build and test
```
python3 build.py                      # regenerate index.html
node tests/calc.js                    # hand-calculation checks (engine)
npm i playwright && npx playwright install chromium
node tests/smoke2.js && node tests/func.js && node tests/ui.js && node tests/roundtrip.js
```

## Design principles
- One calculation engine feeds every screen, report and export.
- Figures are never silently adjusted; discrepancies are reported and can be explained.
- No invented benchmarks: without a user-supplied industry benchmark the app says so.
- No auto approve/reject or buy/sell; scores are internal indicators, not ratings; reports never claim audit or certification.
- Nothing leaves the device unless the user consents to the optional AI call after seeing the exact payload; no keys in source.

## Honest notes
PDF export is through the browser's print-to-PDF; charts are built-in SVG (not Chart.js); PDF import handles text PDFs only and always asks for verification; no NBFC sample company is included; Hindi covers the navigation menu only. Sample companies are fictional. See `docs/TESTING_REPORT.md`.

Tool provides decision support only; not an audit, credit rating or investment advice.


## Version 1.1 — banker toolkit

New screens: CMA Data & MPBF, Projections & DSCR, Covenants & Audit Notes, Earnings Quality, Sector Playbook, Peer Comparison, Appraisal Note. New import routes: trial balance (Tally/Busy/Zoho/Vyapar), paste, XBRL/XML, optional web address. Hindi report headings, voice question input. New source files: `src/engine-ext.js`, `src/app-more.js`; tests `tests/more.js`, `tests/more_ui.js`.


## Version 1.2

Bank Statement Analysis, GST Reconciliation, Sanctions & Security, Portfolio Monitor, Group / Consolidated, projected balance sheet, Word export, guided tour, wider Hindi, installable app (PWA). New files: `src/engine-ext2.js`, `src/app-more2.js`, `manifest.webmanifest`, `sw.js`, `icon.svg`, `icon-192.png`, `icon-512.png` (keep these next to index.html on GitHub Pages), tests `tests/more2.js`, `tests/more2_ui.js`.
