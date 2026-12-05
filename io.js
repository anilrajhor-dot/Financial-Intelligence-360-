/* FINANCIAL INTELLIGENCE 360° — file I/O: CSV, native XLSX read/write, head mapping, PDF text extraction, encrypted backup.
 * No external libraries: XLSX is handled with the browser's built-in Compression Streams API. */
(function (root) {
'use strict';
const FI = root.FI; const IO = FI.IO = {};
const enc = new TextEncoder(), dec = new TextDecoder();

/* ----------------------------------------------------------------- numbers */
IO.parseAmount = function (s) {
  if (typeof s === 'number') return isFinite(s) ? s : null;
  if (s === null || s === undefined) return null;
  let t = String(s).trim(); if (!t || /^(-|—|–|nil|n\.?a\.?|na)$/i.test(t)) return null;
  let neg = false; if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  if (/dr\.?$/i.test(t)) { t = t.replace(/dr\.?$/i, ''); } if (/cr\.?$/i.test(t)) { t = t.replace(/cr\.?$/i, ''); }
  t = t.replace(/[₹$,\s]|rs\.?|inr/gi, '');
  if (t.endsWith('-')) { neg = true; t = t.slice(0, -1); }
  if (/^-/.test(t)) { neg = !neg; t = t.slice(1); }
  if (!/^\d*\.?\d+(e[+-]?\d+)?$/i.test(t)) return null;
  const v = parseFloat(t); return neg ? -v : v;
};

/* --------------------------------------------------------------------- CSV */
IO.parseCSV = function (text) {
  text = text.replace(/^﻿/, ''); const rows = []; let row = [], cur = '', q = false;
  const delim = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : (/\t/.test(text.split('\n')[0]) ? '\t' : ',');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
};
IO.toCSV = rows => rows.map(r => r.map(c => { if (c && typeof c === 'object') c = c.v; if (c === null || c === undefined) return ''; const s = String(c); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');

/* -------------------------------------------------------------------- ZIP */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
IO.zipStore = function (files) { // files: [{name, data:Uint8Array}] → Uint8Array (no compression)
  const parts = [], cen = []; let off = 0; const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  files.forEach(f => { const nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
    const lh = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 0, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), 0, 0]);
    parts.push(lh, nm, f.data);
    cen.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 0, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off)]), nm);
    off += lh.length + nm.length + sz; });
  let cs = 0; cen.forEach(c => cs += c.length);
  const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cs), ...u32(off), 0, 0]);
  const all = [...parts, ...cen, end]; const tot = all.reduce((a, b) => a + b.length, 0); const out = new Uint8Array(tot); let p = 0; all.forEach(b => { out.set(b, p); p += b.length; }); return out;
};
IO.unzip = async function (buf) {
  const b = new Uint8Array(buf), dv = new DataView(b.buffer, b.byteOffset, b.byteLength); const out = {};
  let e = b.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('Not a valid .xlsx (zip) file');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    const lnl = dv.getUint16(lo + 26, true), lel = dv.getUint16(lo + 28, true); const ds = lo + 30 + lnl + lel; const raw = b.subarray(ds, ds + csz);
    if (!/\.(xml|rels)$/.test(name)) continue;
    if (method === 0) out[name] = dec.decode(raw);
    else if (method === 8) { const s = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')); out[name] = dec.decode(await new Response(s).arrayBuffer()); }
  }
  return out;
};

/* -------------------------------------------------------------------- XLSX */
const colName = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const colIdx = s => { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
const xe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
IO.writeXLSX = function (sheets) { // sheets: [{name, rows:[[cell...]], widths:[..]}] cell = value | {v, b:true, n:'fmt'}
  const files = []; const W = (n, s) => files.push({ name: n, data: enc.encode(s) });
  W('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>');
  W('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  W('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map((s, i) => '<sheet name="' + xe(s.name.replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>');
  W('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  W('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B2A55"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>');
  sheets.forEach((sh, si) => {
    let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    if (sh.widths) x += '<cols>' + sh.widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols>';
    x += '<sheetData>';
    sh.rows.forEach((r, ri) => { x += '<row r="' + (ri + 1) + '">'; r.forEach((c, ci) => { let v = c, st = 0; if (c && typeof c === 'object') { v = c.v; if (c.b) st = 1; } if (v === null || v === undefined || v === '') return; const ref = colName(ci) + (ri + 1);
      if (typeof v === 'number' && isFinite(v)) x += '<c r="' + ref + '"' + (st ? ' s="1"' : ' s="2"') + '><v>' + v + '</v></c>'; else x += '<c r="' + ref + '" t="inlineStr"' + (st ? ' s="1"' : '') + '><is><t xml:space="preserve">' + xe(v) + '</t></is></c>'; }); x += '</row>'; });
    x += '</sheetData></worksheet>'; W('xl/worksheets/sheet' + (si + 1) + '.xml', x);
  });
  return IO.zipStore(files);
};
IO.readXLSX = async function (buf) {
  const z = await IO.unzip(buf); const dp = new DOMParser(); const parse = s => dp.parseFromString(s, 'application/xml');
  const ss = []; if (z['xl/sharedStrings.xml']) parse(z['xl/sharedStrings.xml']).querySelectorAll('si').forEach(si => ss.push(Array.from(si.querySelectorAll('t')).map(t => t.textContent).join('')));
  const wb = parse(z['xl/workbook.xml']); const rels = parse(z['xl/_rels/workbook.xml.rels']); const relMap = {}; rels.querySelectorAll('Relationship').forEach(r => relMap[r.getAttribute('Id')] = r.getAttribute('Target'));
  const sheets = [];
  wb.querySelectorAll('sheet').forEach(sh => {
    const rid = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'); let path = relMap[rid] || ''; path = path.replace(/^\//, ''); if (!/^xl\//.test(path)) path = 'xl/' + path;
    const xml = z[path]; if (!xml) return; const d = parse(xml); const rows = [];
    d.querySelectorAll('sheetData > row').forEach(r => { const rn = (+r.getAttribute('r') || rows.length + 1) - 1; const arr = rows[rn] = rows[rn] || [];
      r.querySelectorAll('c').forEach(c => { const ref = c.getAttribute('r') || ''; const ci = colIdx(ref.replace(/\d+/g, '')); const t = c.getAttribute('t'); let v = null; const ve = c.querySelector('v');
        if (t === 's' && ve) v = ss[+ve.textContent]; else if (t === 'inlineStr') v = Array.from(c.querySelectorAll('t')).map(x => x.textContent).join(''); else if (t === 'str' && ve) v = ve.textContent; else if (ve) { v = parseFloat(ve.textContent); if (!isFinite(v)) v = ve.textContent; }
        arr[ci] = v; }); });
    for (let i = 0; i < rows.length; i++) rows[i] = rows[i] || []; sheets.push({ name: sh.getAttribute('name'), rows });
  });
  return sheets;
};

/* ---------------------------------------------------------- head mapping */
const AL = {
  landBuildings: ['land', 'land and building', 'buildings', 'freehold land', 'building'], plantMachinery: ['plant and machinery', 'machinery', 'plant'], furnitureFixtures: ['furniture', 'furniture and fittings', 'fixtures', 'office equipment'], vehicles: ['vehicles', 'motor vehicles', 'vehicle'], otherTangible: ['property plant and equipment', 'tangible assets', 'fixed assets', 'ppe', 'net block', 'other tangible assets'], otherTangible: ['other tangible assets', 'computers', 'equipment'],
  intangibles: ['intangible assets', 'goodwill', 'software', 'intangibles'], cwip: ['capital work in progress', 'cwip', 'capital wip'], investmentsNC: ['non current investments', 'investments', 'long term investments'], ltLoansAdv: ['long term loans and advances', 'loans and advances non current'], dta: ['deferred tax assets', 'deferred tax asset'], otherNCA: ['other non current assets'],
  rawMaterials: ['raw materials', 'raw material', 'stores and spares'], wip: ['work in progress', 'wip'], finishedGoods: ['finished goods'], stockInTrade: ['stock in trade', 'traded goods', 'merchandise'], inventoryTotal: ['inventories', 'inventory', 'stock'],
  tradeReceivables: ['trade receivables', 'sundry debtors', 'debtors', 'accounts receivable', 'receivables'], cashInHand: ['cash in hand', 'cash on hand', 'cash'], bankBalances: ['bank balances', 'cash at bank', 'balances with banks', 'bank balance', 'cash and bank balances', 'cash and cash equivalents'],
  stInvestments: ['current investments', 'short term investments'], stLoansAdv: ['short term loans and advances', 'loans and advances current'], prepaid: ['prepaid expenses', 'prepaid'], otherCA: ['other current assets'],
  shareCapital: ['share capital', 'equity share capital', 'paid up capital', 'capital', 'proprietors capital', 'partners capital'], reserves: ['reserves and surplus', 'other equity', 'reserves'], retainedEarnings: ['retained earnings', 'surplus in statement of profit and loss', 'profit and loss account balance'], sfReported: ['shareholders funds', 'total equity', 'net worth'],
  ltBorrowings: ['long term borrowings', 'term loans', 'secured loans', 'unsecured loans'], dtl: ['deferred tax liabilities', 'deferred tax liability'], ltProvisions: ['long term provisions'], otherNCL: ['other non current liabilities', 'other long term liabilities'],
  stBorrowings: ['short term borrowings', 'cash credit', 'working capital loans', 'bank overdraft'], currMatLTD: ['current maturities of long term debt', 'current maturities of long term borrowings'], tradePayables: ['trade payables', 'sundry creditors', 'creditors', 'accounts payable'], otherCL: ['other current liabilities'], provisionsST: ['short term provisions', 'provisions'],
  revenue: ['revenue from operations', 'net sales', 'sales', 'turnover', 'revenue'], otherOpIncome: ['other operating income'], otherIncome: ['other income'], openingInv: ['opening stock', 'opening inventory', 'inventory at beginning'], purchases: ['purchases', 'purchase of stock in trade', 'cost of materials consumed', 'purchase of goods'],
  directExp: ['direct expenses', 'direct costs', 'cost of services'], mfgExp: ['manufacturing expenses', 'factory expenses'], closingInv: ['closing stock', 'closing inventory', 'inventory at end'],
  employee: ['employee benefit expense', 'employee expenses', 'salaries and wages', 'employee cost', 'staff cost'], admin: ['administrative expenses', 'administration expenses', 'general and administrative'], selling: ['selling and distribution expenses', 'selling expenses', 'distribution expenses'],
  repairs: ['repairs and maintenance'], powerFuel: ['power and fuel', 'electricity', 'power fuel and water'], depreciation: ['depreciation', 'depreciation and amortisation expense', 'depreciation and amortization'], amortisation: ['amortisation', 'amortization'],
  financeCosts: ['finance costs', 'finance cost', 'interest and finance charges', 'interest expense', 'interest'], interestExpenses: ['interest expenses'], exceptional: ['exceptional items'], tax: ['tax expense', 'income tax', 'provision for tax', 'total tax expense'],
  pbtReported: ['profit before tax', 'pbt'], patReported: ['profit after tax', 'pat', 'net profit', 'profit for the year', 'profit for the period'], dividends: ['dividends', 'dividend paid', 'dividend'],
  cfo: ['net cash from operating activities', 'cash flow from operating activities', 'cash from operations', 'operating activities'], cfi: ['net cash from investing activities', 'cash flow from investing activities', 'investing activities'], cff: ['net cash from financing activities', 'cash flow from financing activities', 'financing activities'],
  openingCash: ['opening cash balance', 'cash at beginning of the year', 'opening cash'], closingCash: ['closing cash balance', 'cash at end of the year', 'closing cash'], capex: ['capital expenditure', 'purchase of fixed assets', 'purchase of property plant and equipment'],
  loanProceeds: ['proceeds from borrowings', 'loan proceeds'], loanRepayments: ['repayment of borrowings', 'loan repayments'], dividendsPaid: ['dividends paid', 'dividend paid'], interestPaid: ['interest paid'], taxPaid: ['tax paid', 'income tax paid'], wcChange: ['changes in working capital']
};
const norm = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/\([^)]*\)/g, ' ').replace(/\b(total|net|of|the|rs|inr|in|lakhs?|crores?)\b/g, ' ').replace(/non-current/g, 'non current').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const toks = s => new Set(norm(s).split(' ').filter(Boolean));
IO.matchHead = function (label, stmt) {
  const cand = FI.fieldList(stmt); const n = norm(label); if (!n) return { key: null, score: 0 };
  let best = { key: null, score: 0 };
  cand.forEach(f => { const names = [f.l].concat(AL[f.k] || []); names.forEach(nm => { const nn = norm(nm); let sc = 0; if (nn === n) sc = 1; else if (nn && (n.startsWith(nn) || nn.startsWith(n)) && Math.min(nn.length, n.length) >= 4) sc = 0.8; else { const a = toks(label), b = toks(nm); let i = 0; a.forEach(x => { if (b.has(x)) i++; }); const u = a.size + b.size - i; sc = u ? i / u * 0.8 : 0; } if (sc > best.score) best = { key: f.k, score: sc }; }); });
  return best;
};
IO.parseYearHeader = function (h) {
  if (h === null || h === undefined) return null; if (typeof h === 'number' && h > 1990 && h < 2100) return String(Math.round(h));
  const s = String(h).trim(); let m;
  if ((m = s.match(/(19|20)(\d\d)\s*[-–\/]\s*(\d\d)(\d\d)?\b/))) return m[4] ? m[3] + m[4] : String(m[1] + m[3]).length === 4 ? m[1] + m[3] : null;
  if ((m = s.match(/\b(\d{1,2})[-\/. ](\d{1,2})[-\/. ]((?:19|20)\d\d)\b/))) { const mo = +m[2], yr = +m[3]; return String(mo > 3 ? yr + 1 : yr); }
  if ((m = s.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-\s,\/']*((?:19|20)?\d\d)\b/i))) { const mon = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[1].toLowerCase()) + 1; let yr = +m[2]; if (yr < 100) yr += 2000; return String(mon > 3 ? yr + 1 : yr); }
  if ((m = s.match(/\bFY\s*'?((?:19|20)?\d\d)\b/i))) { let yr = +m[1]; if (yr < 100) yr += 2000; return String(yr); }
  if ((m = s.match(/^\s*((?:19|20)\d\d)\s*$/))) return m[1];
  return null;
};

/* Convert a parsed sheet (rows) into {headers, years:[{col,year}], rows:[{label, code, values:{year:num}}]} */
IO.interpretSheet = function (rows, stmtGuess) {
  let hr = -1, yc = [];
  for (let i = 0; i < Math.min(rows.length, 25); i++) { const cols = []; (rows[i] || []).forEach((c, ci) => { const y = IO.parseYearHeader(c); if (y) cols.push({ col: ci, year: y }); }); if (cols.length >= 1) { hr = i; yc = cols; break; } }
  if (hr < 0) return { error: 'No year columns found. Column headings must be financial years, for example “FY2025”, “2024-25”, “31-03-2025” or “Mar-25”.' };
  const hdr = rows[hr].map(c => String(c || '').toLowerCase()); const codeCol = hdr.findIndex(h => /^(code|key)$/.test(h.trim()));
  let labelCol = 0; for (let c = 0; c < (yc[0].col); c++) { if (c !== codeCol) { labelCol = c; break; } }
  const out = [];
  for (let i = hr + 1; i < rows.length; i++) { const r = rows[i] || []; const label = r[labelCol]; if (label === null || label === undefined || String(label).trim() === '') continue;
    const values = {}; let any = false; yc.forEach(c => { const v = IO.parseAmount(r[c.col]); if (v !== null) { values[c.year] = v; any = true; } });
    out.push({ label: String(label).trim(), code: codeCol >= 0 && r[codeCol] ? String(r[codeCol]).trim() : '', values, any }); }
  return { years: yc, rows: out };
};
IO.detectStatement = rows => { const t = rows.slice(0, 40).map(r => (r || []).join(' ')).join(' ').toLowerCase(); if (/cash flow/.test(t)) return 'cf'; if (/balance sheet|equity and liabilities|total assets/.test(t)) return 'bs'; if (/profit and loss|statement of profit|income statement|revenue from operations/.test(t)) return 'pl'; if (/supplementary|additional information/.test(t)) return 'sup'; return 'bs'; };

/* ------------------------------------------------------------------ templates */
IO.templateRows = function (stmt, years) {
  const rows = [[{ v: 'Head', b: 1 }, { v: 'Code', b: 1 }].concat(years.map(y => ({ v: 'FY' + y, b: 1 })))];
  FI.SCHEMA[stmt].forEach(g => { rows.push([{ v: g[0], b: 1 }, '']); g[1].forEach(f => rows.push([f[1].replace(/\s*\(.*$/, ''), f[0]])); });
  return rows;
};

/* ---------------------------------------------------------------------- PDF */
IO.pdfAvailable = () => !!(root.__PDFJS_B64 && root.__PDFJS_B64.lib);
let pdfMod = null;
IO.loadPdfJs = async function () {
  if (pdfMod) return pdfMod; if (!IO.pdfAvailable()) throw new Error('The offline PDF library (libs/pdfjs-embed.js) was not found next to index.html.');
  const b64 = s => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const libUrl = URL.createObjectURL(new Blob([b64(root.__PDFJS_B64.lib)], { type: 'text/javascript' })); const wUrl = URL.createObjectURL(new Blob([b64(root.__PDFJS_B64.worker)], { type: 'text/javascript' }));
  pdfMod = await import(libUrl); pdfMod.GlobalWorkerOptions.workerSrc = wUrl; return pdfMod;
};
IO.extractPDF = async function (file) {
  const lib = await IO.loadPdfJs(); const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; const pages = []; let chars = 0;
  for (let p = 1; p <= doc.numPages; p++) { const pg = await doc.getPage(p); const tc = await pg.getTextContent(); const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5] }));
    items.forEach(i => chars += i.s.length); const lines = []; items.sort((a, b) => b.y - a.y || a.x - b.x);
    items.forEach(it => { const l = lines.find(l => Math.abs(l.y - it.y) <= 3); if (l) l.it.push(it); else lines.push({ y: it.y, it: [it] }); });
    pages.push(lines.sort((a, b) => b.y - a.y).map(l => l.it.sort((a, b) => a.x - b.x).map(i => i.s.trim()).join('  '))); }
  if (chars < 60) return { scanned: true, pages: doc.numPages };
  const rows = []; let stmt = 'bs', years = [];
  pages.forEach(lines => { const pt = lines.join(' ').toLowerCase(); if (/cash flow/.test(pt)) stmt = 'cf'; else if (/statement of profit|profit and loss|income statement/.test(pt)) stmt = 'pl'; else if (/balance sheet|equity and liabilities/.test(pt)) stmt = 'bs';
    lines.forEach(ln => { const ys = ln.split(/\s{2,}|\s(?=(?:FY|Mar|March|31|20)\S*)/).map(IO.parseYearHeader).filter(Boolean); if (ys.length >= 2 && !/[a-z]{4,}/i.test(ln.replace(/(march|mar|fy|year|ended|as at|particulars|note|rs|crore|lakh)/gi, ''))) { years = ys; return; }
      const parts = ln.split(/\s{2,}/); const nums = []; while (parts.length > 1 && IO.parseAmount(parts[parts.length - 1]) !== null) nums.unshift(IO.parseAmount(parts.pop())); let label = parts.join(' ').replace(/^\d+(\.\d+)*\s+/, '').trim();
      { const mm = label.match(/^(.*?[A-Za-z)])\s+((?:\(?-?[\d,]+(?:\.\d+)?\)?\s*)+)$/); if (mm) { const extra = mm[2].trim().split(/\s+/).map(IO.parseAmount); if (extra.every(v => v !== null)) { label = mm[1].trim(); nums.unshift.apply(nums, extra); } } }
      if (!nums.length || !/[A-Za-z]{3,}/.test(label)) return; const m = IO.matchHead(label, stmt); let conf = m.score; if (years.length && nums.length > years.length) { /* note-number column: drop leading small ints */ while (nums.length > years.length && Math.abs(nums[0]) < 100 && Number.isInteger(nums[0])) nums.shift(); } if (years.length && nums.length !== years.length) conf *= 0.7; if (!years.length) conf *= 0.6;
      rows.push({ stmt, label, key: m.score >= 0.5 ? m.key : '', conf, values: nums.slice(0, Math.max(years.length, 1)), years: years.slice(), ok: conf >= 0.8 }); }); });
  return { scanned: false, pages: doc.numPages, rows };
};

/* -------------------------------------------------------- encrypted backup */
const b64e = u => { let s = ''; u.forEach(b => s += String.fromCharCode(b)); return btoa(s); }, b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function key(pw, salt) { const km = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
IO.encryptJSON = async function (obj, pw) { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)); const k = await key(pw, salt); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(obj)))); return { fi360: 1, encrypted: true, kdf: 'PBKDF2-SHA256-200000', cipher: 'AES-256-GCM', salt: b64e(salt), iv: b64e(iv), data: b64e(ct) }; };
IO.decryptJSON = async function (env, pw) { const k = await key(pw, b64d(env.salt)); try { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(env.iv) }, k, b64d(env.data)); return JSON.parse(dec.decode(pt)); } catch (e) { throw new Error('Wrong password or corrupted backup file.'); } };
IO.download = function (name, data, mime) { const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
IO.colName = colName;
})(typeof window !== 'undefined' ? window : globalThis);
