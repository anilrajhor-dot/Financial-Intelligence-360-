/* FINANCIAL INTELLIGENCE 360° — "Ask" assistant: offline help search + optional AI chat */
(function (root) {
'use strict';
const FI = root.FI, APP = root.APP; const $ = APP.$, esc = APP.esc; const f2 = (v, d) => FI.fmtN(v, d === undefined ? 2 : d);
const strip = h => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
APP.chat = [];
const STOP = new Set('the a an of to in is it and or for on how do i my what why can does with this that are be as at by from about me you'.split(' '));
const words = s => String(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(w => w.length > 1 && !STOP.has(w));
/* Offline answer: best-matching help topics and ratio explanations */
function offline(q) {
  const qw = words(q); if (!qw.length) return 'Type a question, for example “how do I import an Excel file?” or “what does DSCR mean?”.';
  const hits = [];
  (APP.HELP || []).forEach(t => { const txt = (t[0] + ' ' + strip(t[1])).toLowerCase(); let s = 0; qw.forEach(w => { if (t[0].toLowerCase().indexOf(w) >= 0) s += 3; if (txt.indexOf(w) >= 0) s += 1; }); if (s) hits.push({ s, kind: 'help', t }); });
  FI.ORDER.forEach(id => { const d = FI.DEFS[id]; const nm = (d.n + ' ' + id).toLowerCase(); let s = 0; qw.forEach(w => { if (nm.indexOf(w) >= 0) s += 4; else if ((d.f || '').toLowerCase().indexOf(w) >= 0) s += 1; }); if (s >= 4) hits.push({ s, kind: 'ratio', id }); });
  hits.sort((a, b) => b.s - a.s); const top = hits.slice(0, 3); if (!top.length) return 'I could not find that in the built-in help. Try other words, open Settings → Help, or (if enabled in Settings → AI) press “Ask AI”.';
  return top.map(h => { if (h.kind === 'help') return '<b>' + esc(h.t[0]) + '</b><br>' + h.t[1]; const i = FI.info(h.id); return '<b>' + esc(i.name) + '</b><br>' + esc(i.meaning) + '<br><i>Formula:</i> <code>' + esc(i.formula) + '</code><br><i>Reading:</i> ' + esc(i.interpretation); }).join('<hr>');
}
const GUIDE = 'FINANCIAL INTELLIGENCE 360° is an offline browser app. Screens: Dashboard, Company Profile, Financial Statement Input (manual, Excel/CSV, text PDF import), Statement Validation, Financial Ratios (87 ratios, click a row for details), Comparative Analysis, Industry Benchmarking (no benchmarks are preloaded), Banker, Business and Investor Analysis, Financial Diagnosis, Corrective Action Plan, What-if Analysis, Final Reports (print to PDF, HTML, Excel, CSV), Settings and Help (weights, DSCR method, backup, optional AI). Scores are internal indicators, not ratings. Help topics: ' + '';
function summary(named) {
  const A = APP.A(); if (!A) return 'No company with statements is selected.';
  const L = [named ? 'Company: ' + A.co.name : 'Company: (name withheld)', 'Industry: ' + A.co.industry, 'Financial year analysed: ' + FI.yearLabel(A.cur) + ' (' + A.showKeys.length + ' years of data)', 'Overall indicative score: ' + (A.scores.overall === null ? 'n/a' : Math.round(A.scores.overall) + '/100') + ' (coverage ' + Math.round(A.scores.coverage * 100) + '%)'];
  FI.ORDER.forEach(id => { const r = A.R[A.cur][id]; if (r.st !== 'OK' || ['amt', 'rs'].indexOf(FI.DEFS[id].u) >= 0) return; L.push(FI.DEFS[id].n + ': ' + f2(r.v, 2) + ' [' + FI.levelText(A.cls[id].level) + ']' + (A.trend[id] && A.trend[id].n >= 2 ? ', trend ' + A.trend[id].dir : '')); });
  A.flags.slice(0, 8).forEach(f => L.push('Warning: ' + f.title));
  return L.join('\n');
}
const sys = 'You are the in-app assistant of FINANCIAL INTELLIGENCE 360°. Answer (1) how-to questions about the app using the guide, and (2) general questions about the company using ONLY the calculated ratios and scores supplied. Be concise and balanced. Do not approve or reject credit, and do not say buy or sell; scores are not ratings. If the supplied data does not answer the question, say so. App guide: ' + GUIDE;
function render() {
  const box = $('#askLog'); if (!box) return;
  box.innerHTML = APP.chat.map(m => '<div class="ask-m ' + m.r + '"><div class="ask-b">' + (m.html ? m.t : esc(m.t).replace(/\n/g, '<br>')) + '</div>' + (m.tag ? '<div class="mut sm">' + esc(m.tag) + '</div>' : '') + (m.r === 'a' ? '<button class="btn s" data-act="speakMsg">🔊</button>' : '') + '</div>').join('') || '<p class="mut">Ask how to use the app, what a ratio means, or about the selected company. Built-in help answers offline; “Ask AI” is optional.</p>';
  box.scrollTop = box.scrollHeight;
}
function preview() { const q = ($('#askQ') || {}).value || ''; const el = $('#askPay'); if (el) el.textContent = 'SYSTEM: ' + sys.slice(0, 160) + '…\n\nDATA:\n' + summary($('#askName') && $('#askName').checked) + '\n\nQUESTION:\n' + q; }
async function askAI() {
  const S = APP.S, q = $('#askQ').value.trim(); if (!q) return;
  if (!S.ai.enabled) { APP.chat.push({ r: 'u', t: q }, { r: 'a', t: 'AI is switched off. Enable it under Settings → AI (optional). Built-in answer:<hr>' + offline(q), html: 1 }); $('#askQ').value = ''; render(); return; }
  if (!$('#askOk').checked) { APP.toast('Tick the consent box to send this to the AI provider.'); return; } if (!APP.aiKey) { APP.toast('Enter your API key under Settings → AI.'); return; } if (!S.ai.model) { APP.toast('Enter a model name under Settings → AI.'); return; }
  const user = summary($('#askName').checked) + '\n\nQuestion: ' + q; APP.chat.push({ r: 'u', t: q }); $('#askQ').value = ''; APP.chat.push({ r: 'a', t: 'Thinking…', tag: '' }); render(); const slot = APP.chat[APP.chat.length - 1];
  const hist = APP.chat.filter(m => m !== slot).slice(-7, -1).filter(m => !m.html && m.t !== 'Thinking…').map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t }));
  try {
    let res, txt; const msgs = hist.concat([{ role: 'user', content: user }]);
    if (S.ai.provider === 'anthropic') { res = await fetch(S.ai.endpoint, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': APP.aiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: S.ai.model, max_tokens: 900, system: sys, messages: msgs }) }); const j = await res.json(); if (!res.ok) throw new Error((j.error && j.error.message) || res.status); txt = (j.content || []).map(c => c.text || '').join('\n'); }
    else { res = await fetch(S.ai.endpoint, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + APP.aiKey }, body: JSON.stringify({ model: S.ai.model, messages: [{ role: 'system', content: sys }].concat(msgs) }) }); const j = await res.json(); if (!res.ok) throw new Error((j.error && j.error.message) || res.status); txt = j.choices && j.choices[0] && j.choices[0].message.content; }
    slot.t = txt || '(empty response)'; slot.tag = 'AI-generated — verify before relying on it.';
  } catch (e) { slot.t = 'The AI request failed: ' + e.message + '. Nothing else was sent. Built-in answer:<br>' + offline(q); slot.html = 1; }
  render();
}
APP.openAsk = function () {
  if ($('#askBox')) { $('#askBox').remove(); return; }
  const S = APP.S; const d = document.createElement('div'); d.id = 'askBox';
  d.innerHTML = '<div class="ask-h"><b>Ask — help &amp; company questions</b><button class="btn s" id="askX" aria-label="Close">✕</button></div><div id="askLog"></div><div class="ask-f"><textarea id="askQ" rows="2" placeholder="e.g. How do I import Excel? Why is the current ratio weak?"></textarea><div class="sm" style="margin:4px 0"><button class="btn s p" id="askOff">Answer from built-in help</button> <button class="btn s" id="askAi">✨ Ask AI' + (S.ai.enabled ? '' : ' (off)') + '</button> <button class="btn s" id="askClr">Clear</button></div><details class="sm"><summary>What an AI request would send</summary><label><input type="checkbox" id="askName"> include company name</label><pre id="askPay" style="white-space:pre-wrap;max-height:140px;overflow:auto;font-size:.72rem"></pre><label><input type="checkbox" id="askOk"> I consent to send exactly this text to my AI provider (' + esc(S.ai.endpoint) + ').</label><div class="mut">Only calculated ratios and scores are sent — never the statements. Key stays in memory.</div></details></div>';
  document.body.appendChild(d); render(); preview();
  $('#askX').onclick = () => d.remove(); $('#askClr').onclick = () => { APP.chat = []; render(); };
  $('#askQ').oninput = preview; $('#askName').onchange = preview; $('#askQ').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#askOff').click(); } };
  $('#askOff').onclick = () => { const q = $('#askQ').value.trim(); if (!q) return; APP.chat.push({ r: 'u', t: q }, { r: 'a', t: offline(q), html: 1, tag: 'Built-in help — answered on this device.' }); $('#askQ').value = ''; render(); preview(); };
  $('#askAi').onclick = askAI; $('#askQ').focus();
};
APP.acts.ask = () => APP.openAsk();
APP.addAskButton = function () { if ($('#askFab')) return; const b = document.createElement('button'); b.id = 'askFab'; b.className = 'btn p noprint'; b.textContent = '💬 Ask'; b.title = 'Ask for help or about the company'; b.setAttribute('data-act', 'ask'); document.body.appendChild(b); };
const _boot = APP.boot; APP.boot = async function () { await _boot(); APP.addAskButton(); };
})(typeof window !== 'undefined' ? window : globalThis);
