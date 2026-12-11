// 問題與建議回報：參賽者送出的回饋存進資料庫 feedback（不分屆、只能新增，只有管理員讀得到）。
// 送出前先匿名登入，資料庫規則限制同一個身分 1 分鐘只能送一則。
// 管理員在首頁回覆並勾選公開的，存在 fbpub，視窗下方大家都看得到。
import { FIREBASE } from './config.js';
import { anon } from './anon.js';
import { LOCAL } from './store.js';
import { esc, $ } from './ui.js';

const ICON = '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
const LAST = 'jdb-fb-last';
const MAX = 100;
let done = false;

export const fbButton = () => `<button class="tbtn" data-fb title="問題與建議回報">${ICON}<span>問題與建議回報</span></button>`;

let pub = null;
/** 公開的問答（用 REST 讀一次，不開即時連線） */
function loadPub() {
  fetch(`${FIREBASE.databaseURL}/fbpub.json`).then(r => (r.ok ? r.json() : null)).then(v => {
    pub = Object.values(v || {}).sort((a, b) => b.ts - a.ts);
    const el = document.getElementById('fbpub'); if (el) el.innerHTML = pubHtml();
  }).catch(() => {});
}
let pubOpen = false;
const fmtT = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const CHEV = up => `<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="${up ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4'}" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;
/** 公開的回饋：點開「紀錄」才顯示；回饋標時間，主辦方回應用藍框區分 */
const pubHtml = () => (pub && pub.length ? `<button class="fbrec" data-fbrec aria-expanded="${pubOpen}">紀錄（${pub.length}）${CHEV(pubOpen)}</button>
  ${pubOpen ? pub.map(x => `<div class="fbq"><div class="qh">${fmtT(x.ts)}</div><div class="q">${esc(x.t)}</div>${x.r ? `<div class="a"><div class="ah">主辦方回應</div>${esc(x.r)}</div>` : ''}</div>`).join('') : ''}` : '');
function host() {
  let h = $('#fbm');
  if (!h) { h = document.createElement('div'); h.id = 'fbm'; document.body.appendChild(h); }
  return h;
}

function draw() {
  const h = host();
  h.hidden = false;
  h.innerHTML = `<div class="modal-bg fbbg"><div class="modal" style="width:min(520px,100%)"><div class="row"><h2>問題與建議回報</h2><span class="spacer"></span><button class="btn ghost sm" data-fbx aria-label="關閉" title="關閉"><svg class="icon" viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button></div>
    ${done ? '<p style="margin:8px 0 4px">我們已收到你的回饋，謝謝！</p>'
    : `<p style="margin:4px 0 8px">對於本屆交大盃流程、系統介面等有什麼建議，或是發現什麼問題嗎？</p><textarea id="fbt" rows="5" style="width:100%"></textarea><p id="fbover" class="small" style="color:var(--red);margin:4px 0 0" hidden>最多 100 字</p>
      <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn" data-fbsend>送出</button></div>`}<div id="fbpub">${pubHtml()}</div></div></div>`;
  const t = $('#fbt'); if (t) t.focus();
}
function close() { const h = host(); h.hidden = true; h.innerHTML = ''; done = false; }

async function send(btn) {
  const t = ($('#fbt').value || '').trim();
  if (!t || t.length > MAX) return;
  let last = 0; try { last = Number(localStorage.getItem(LAST)) || 0; } catch { /* 無痕模式 */ }
  if (Date.now() - last < 60000) { done = true; draw(); return; }
  btn.disabled = true;
  try {
    if (!LOCAL) {
      const body = { t, p: location.pathname + location.hash, ts: { '.sv': 'timestamp' } };
      let ok = false;
      try {
        const { uid, token } = await anon();
        const id = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
        const r = await fetch(`${FIREBASE.databaseURL}/.json?auth=${token}`, { method: 'PATCH', body: JSON.stringify({ [`feedback/${id}`]: { ...body, u: uid }, [`fbts/${uid}`]: { '.sv': 'timestamp' } }) });
        ok = r.ok;
      } catch { /* 下面一起處理 */ }
      if (!ok) throw new Error('fail');
    }
    try { localStorage.setItem(LAST, String(Date.now())); } catch { /* 無痕模式 */ }
    done = true; draw();
  } catch { btn.disabled = false; btn.textContent = '送出失敗，請再試一次'; }
}

document.addEventListener('click', ev => {
  if (ev.target.classList.contains('fbbg')) return close();
  const b = ev.target.closest('button'); if (!b) return;
  if ('fb' in b.dataset) { draw(); loadPub(); }
  else if ('fbrec' in b.dataset) { pubOpen = !pubOpen; const el = document.getElementById('fbpub'); if (el) el.innerHTML = pubHtml(); }
  else if ('fbx' in b.dataset) close();
  else if ('fbsend' in b.dataset) send(b);
});
document.addEventListener('keydown', ev => { const h = $('#fbm'); if (ev.key === 'Escape' && h && !h.hidden) close(); });
// 超過字數才出現提醒，並暫停送出
document.addEventListener('input', ev => {
  if (ev.target.id !== 'fbt') return;
  const over = ev.target.value.trim().length > MAX, b = document.querySelector('[data-fbsend]');
  $('#fbover').hidden = !over; if (b) b.disabled = over;
});
