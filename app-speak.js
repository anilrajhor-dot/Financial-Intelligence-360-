/* FINANCIAL INTELLIGENCE 360° — read-aloud (browser speech synthesis; works offline if the device has an installed voice) */
(function (root) {
'use strict';
const APP = root.APP; const $ = APP.$, esc = APP.esc;
const SP = APP.speak = { q: [], i: 0, on: false, paused: false, token: 0 };
const ok = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
const clean = t => String(t).replace(/÷/g, ' divided by ').replace(/×/g, ' times ').replace(/−/g, ' minus ').replace(/≥/g, ' at least ').replace(/≤/g, ' at most ').replace(/▲/g, ' up ').replace(/▼/g, ' down ').replace(/▬/g, ' flat ').replace(/→/g, ' to ').replace(/≈/g, ' about ').replace(/[°·•✨💬🔊✕]/g, ' ').replace(/(\d)x\b/g, '$1 times').replace(/%/g, ' percent').replace(/\bRs\b/g, 'rupees').replace(/\bNM\b/g, 'not meaningful').replace(/\bDSCR\b/g, 'D S C R').replace(/\bPAT\b/g, 'P A T').replace(/\bEBITDA\b/g, 'E B I T D A').replace(/\bEBIT\b/g, 'E B I T').replace(/\bROCE\b/g, 'R O C E').replace(/—/g, ', ').replace(/\s+/g, ' ').trim();
const BLOCK = 'DIV,P,UL,OL,TABLE,H1,H2,H3,H4,SECTION,DL,DETAILS,ASIDE,NAV,FORM';
const SKIP = new Set(['SVG', 'BUTTON', 'SELECT', 'INPUT', 'TEXTAREA', 'STYLE', 'SCRIPT', 'OPTION', 'CANVAS']);
const hidden = n => n.classList && (n.classList.contains('hide') || n.classList.contains('noprint') && n.id === 'askFab') || (n.getAttribute && n.getAttribute('aria-hidden') === 'true');
function extract(root0) {
  const out = [];
  const tbl = t => { const hs = Array.from(t.querySelectorAll('thead th')).map(x => x.innerText.trim()); t.querySelectorAll('tbody tr').forEach(tr => { if (hidden(tr)) return; const cells = Array.from(tr.children).map(x => { const k = x.cloneNode(true); k.querySelectorAll('.ic,button,.memo,.sm.mut').forEach(e => e.remove()); return (k.textContent || '').replace(/\s+/g, ' ').trim(); }); if (!cells.some(Boolean)) return; const s = [cells[0] + '.']; cells.slice(1).forEach((c, i) => { if (!c || c === '—') return; const h = hs[i + 1]; s.push((h ? h + ': ' : '') + c); }); out.push(s.join(' ; ')); }); };
  const walk = n => { Array.from(n.children).forEach(c => {
    if (SKIP.has(c.tagName.toUpperCase()) || hidden(c)) return; if (c.tagName === 'TABLE') { tbl(c); return; }
    if (/^H[1-4]$/.test(c.tagName)) { out.push(c.innerText.trim() + '.'); return; }
    const hasBlock = Array.from(c.children).some(k => BLOCK.indexOf(k.tagName) >= 0 || k.tagName === 'LI' || k.tagName === 'DT' || k.tagName === 'DD' || k.tagName === 'SUMMARY');
    if (hasBlock || c.tagName === 'UL' || c.tagName === 'OL' || c.tagName === 'DL') { if (c.tagName === 'DL') { const k = Array.from(c.children); for (let i = 0; i < k.length; i++) { if (k[i].tagName === 'DT') { const dd = k[i + 1] && k[i + 1].tagName === 'DD' ? k[i + 1] : null; const tb = dd && dd.querySelector('table'); out.push(k[i].innerText.trim() + ': ' + (dd ? (tb ? '' : dd.innerText.replace(/\s+/g, ' ').trim()) : '')); if (tb) tbl(tb); } } } else walk(c); }
    else { const t = c.innerText ? c.innerText.replace(/\s+/g, ' ').trim() : ''; if (t) out.push(t); }
  }); };
  walk(root0); return out.map(clean).filter(x => x.length > 1);
}
function chunks(lines) { const res = []; lines.forEach(l => { const parts = l.split(/(?<=[.;:!?])\s+/); let cur = ''; parts.forEach(p => { if ((cur + ' ' + p).length > 190 && cur) { res.push(cur); cur = p; } else cur = (cur ? cur + ' ' : '') + p; }); if (cur) res.push(cur); }); return res; }
function voices() { return ok() ? speechSynthesis.getVoices() : []; }
function pickVoice() { const S = APP.S.speech || {}; const vs = voices(); return vs.find(v => v.voiceURI === S.voice) || vs.find(v => /en-IN/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || vs[0] || null; }
function next() {
  if (!SP.on) return; if (SP.i >= SP.q.length) { SP.stop(); return; }
  const tok = SP.token, u = new SpeechSynthesisUtterance(SP.q[SP.i]); const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-IN'; u.rate = +((APP.S.speech || {}).rate) || 1;
  u.onend = () => { if (tok !== SP.token) return; SP.i++; updateBar(); next(); }; u.onerror = e => { if (tok !== SP.token) return; if (e.error === 'interrupted' || e.error === 'canceled') return; SP.i++; next(); };
  SP.utter = u; speechSynthesis.speak(u);
}
SP.read = function (lines) {
  if (!ok()) { APP.toast('This browser cannot read aloud (no speech synthesis).', 4000); return; }
  SP.stop(true); const q = chunks(lines); if (!q.length) { APP.toast('Nothing to read here.'); return; }
  SP.q = q; SP.i = 0; SP.on = true; SP.paused = false; SP.token++; showBar(); next();
};
SP.stop = function (silent) { SP.token++; SP.on = false; SP.paused = false; if (ok()) speechSynthesis.cancel(); if (!silent) { const b = $('#spkBar'); if (b) b.remove(); } };
SP.page = function () { const sel = String(window.getSelection ? window.getSelection() : '').trim(); if (sel.length > 3) { SP.read([clean(sel)]); return; } const v = $('#view'); SP.read(extract(v)); };
function showBar() {
  let b = $('#spkBar'); if (!b) { b = document.createElement('div'); b.id = 'spkBar'; b.className = 'noprint'; document.body.appendChild(b); }
  const S = APP.S.speech || {}; const vs = voices();
  b.innerHTML = '<b>🔊 Reading</b> <span id="spkProg" class="mut sm"></span><div class="sm" style="margin-top:6px"><button class="btn s" id="spkPause">Pause</button> <button class="btn s d" id="spkStop">Stop</button> <label>Speed <select id="spkRate">' + [0.7, 0.85, 1, 1.15, 1.3, 1.5].map(r => '<option value="' + r + '"' + (+S.rate === r || (!S.rate && r === 1) ? ' selected' : '') + '>' + r + 'x</option>').join('') + '</select></label> ' + (vs.length ? '<label>Voice <select id="spkVoice">' + vs.map(v => '<option value="' + esc(v.voiceURI) + '"' + (pickVoice() && pickVoice().voiceURI === v.voiceURI ? ' selected' : '') + '>' + esc(v.name + ' (' + v.lang + ')') + '</option>').join('') + '</select></label>' : '<span class="mut">Using the device default voice.</span>') + '</div>';
  $('#spkStop', b).onclick = () => SP.stop();
  $('#spkPause', b).onclick = e => { if (SP.paused) { speechSynthesis.resume(); SP.paused = false; e.target.textContent = 'Pause'; } else { speechSynthesis.pause(); SP.paused = true; e.target.textContent = 'Resume'; } };
  $('#spkRate', b).onchange = e => { APP.S.speech = Object.assign({}, APP.S.speech, { rate: +e.target.value }); APP.saveSettings(); const i = SP.i; SP.token++; speechSynthesis.cancel(); SP.i = i; setTimeout(next, 50); };
  const vo = $('#spkVoice', b); if (vo) vo.onchange = e => { APP.S.speech = Object.assign({}, APP.S.speech, { voice: e.target.value }); APP.saveSettings(); const i = SP.i; SP.token++; speechSynthesis.cancel(); SP.i = i; setTimeout(next, 50); };
  updateBar();
}
function updateBar() { const p = $('#spkProg'); if (p) p.textContent = Math.min(SP.i + 1, SP.q.length) + ' / ' + SP.q.length; }
APP.acts.speak = () => { if (SP.on) SP.stop(); else SP.page(); };
APP.acts.speakModal = () => { const m = Array.from(document.querySelectorAll('.modal .box')).pop(); if (m) SP.read(extract(m)); };
APP.acts.speakMsg = el => { SP.read([clean(el.closest('.ask-m').querySelector('.ask-b').innerText)]); };
APP.addSpeakButton = function () { if ($('#spkFab')) return; const b = document.createElement('button'); b.id = 'spkFab'; b.className = 'btn noprint'; b.textContent = '🔊 Listen'; b.title = 'Read this page aloud (or the text you have selected)'; b.setAttribute('data-act', 'speak'); document.body.appendChild(b); };
const _go = APP.go; APP.go = function (v, s) { SP.stop(); _go(v, s); };
const _boot = APP.boot; APP.boot = async function () { await _boot(); APP.addSpeakButton(); if (ok() && speechSynthesis.onvoiceschanged !== undefined) speechSynthesis.onvoiceschanged = () => { if (SP.on) return; }; };
window.addEventListener('beforeunload', () => { if (ok()) speechSynthesis.cancel(); });
SP.extract = extract;
})(typeof window !== 'undefined' ? window : globalThis);
