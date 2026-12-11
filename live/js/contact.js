// 聯繫我們：公開頁面底部的按鈕，想做自己賽務系統的人留下信箱（必填）與稱呼、需求（選填），存進資料庫 contact（只有管理員讀得到）。
// 送出前先匿名登入，資料庫規則限制同一個身分 1 分鐘只能送一則。
import { FIREBASE } from './config.js';
import { anon } from './anon.js';

const LOCAL = /[?&](local|demo)\b/.test(location.search);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const MAIL = '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3.5" width="12" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2.5 4.5l5.5 4.2 5.5-4.2" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
let done = false;

function host() {
  let h = document.getElementById('ctm');
  if (!h) { h = document.createElement('div'); h.id = 'ctm'; document.body.appendChild(h); }
  return h;
}
function draw() {
  host().innerHTML = `<div class="modal-bg ctbg"><div class="modal" style="width:min(520px,100%)"><div class="row"><h2>聯繫我們</h2><span class="spacer"></span><button class="btn ghost sm" data-ctx aria-label="關閉" title="關閉">${X}</button></div>
    ${done ? '<p style="margin:8px 0 4px">已收到，我們會再用信箱跟你聯繫，謝謝！</p>' : `<p style="margin:4px 0 12px">比賽報名、抽籤、當天賽務、即時成績，也想要做一個屬於自己的賽務系統嗎？</p>
    <div class="ctf"><label for="ctn">怎麼稱呼你？</label><input id="ctn" maxlength="30" autocomplete="name">
    <label for="ctmail">聯絡 mail<span class="req">*</span></label><input id="ctmail" type="email" maxlength="100" autocomplete="email">
    <label for="ctd">需求簡單說明</label><textarea id="ctd" rows="4" maxlength="500" placeholder="什麼賽事、想要的功能⋯"></textarea></div>
    <p id="cterr" class="small" style="color:var(--red);margin:6px 0 0" hidden></p>
    <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn" data-ctsend>送出</button></div>`}</div></div>`;
  const n = document.getElementById('ctn'); if (n) n.focus();
}
function close() { host().innerHTML = ''; done = false; }
function err(t) { const e = document.getElementById('cterr'); e.textContent = t; e.hidden = !t; }

async function send(btn) {
  const n = document.getElementById('ctn').value.trim(), m = document.getElementById('ctmail').value.trim(), d = document.getElementById('ctd').value.trim();
  if (!m) return err('請填寫聯絡 mail');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) return err('信箱格式不正確');
  err(''); btn.disabled = true;
  try {
    if (!LOCAL) {
      const { uid, token } = await anon();
      const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const body = { ...(n ? { n: n.slice(0, 30) } : {}), m: m.slice(0, 100), ...(d ? { d: d.slice(0, 500) } : {}), p: location.pathname.slice(0, 200), u: uid, ts: { '.sv': 'timestamp' } };
      const r = await fetch(`${FIREBASE.databaseURL}/.json?auth=${token}`, { method: 'PATCH', body: JSON.stringify({ [`contact/${id}`]: body, [`cts/${uid}`]: { '.sv': 'timestamp' } }) });
      if (!r.ok) throw new Error(r.status);
    }
    done = true; draw();
  } catch { btn.disabled = false; err('送出失敗，請稍後再試'); }
}

/** 頁首按鈕：信封圖示加「聯繫我們」，手機只留圖示 */
export const contactButton = (cls = 'tbtn') => `<button class="${cls}" data-ct title="聯繫我們" aria-label="聯繫我們">${MAIL}<span class="ctl">聯繫我們</span></button>`;

/** 在頁面最下方放「對賽事系統感興趣？聯繫我們」 */
export function mountContact() {
  if (document.querySelector('.ctfoot')) return;
  const f = document.createElement('footer'); f.className = 'ctfoot';
  f.innerHTML = `<span>對賽事系統感興趣？</span><button class="btn ghost sm" data-ct>${MAIL}聯繫我們</button>`;
  const main = document.getElementById('main');
  (main && main.parentNode === document.body) ? main.after(f) : document.body.appendChild(f);
}

document.addEventListener('click', ev => {
  if (ev.target.classList && ev.target.classList.contains('ctbg')) return close();
  const b = ev.target.closest('button'); if (!b) return;
  if ('ct' in b.dataset) draw();
  else if ('ctx' in b.dataset) close();
  else if ('ctsend' in b.dataset) send(b);
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && document.querySelector('.ctbg')) close(); });
