// 問題與建議回報：參賽者送出的回饋存進資料庫 t13/feedback（只能新增，只有管理員讀得到）。
// 送出前先匿名登入，資料庫規則限制同一個身分 1 分鐘只能送一則。
import { FIREBASE, ROOT } from './config.js';
import { LOCAL } from './store.js';
import { esc, $ } from './ui.js';

const ICON = '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
const LAST = 'jdb-fb-last';
const MAX = 100;
let done = false;

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
let authP = null;
/** 匿名登入（只在送出時載入，平常不影響頁面） */
function anon() {
  authP = authP || (async () => {
    const [{ initializeApp }, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-auth.js`)]);
    const a = au.getAuth(initializeApp(FIREBASE, 'fb'));
    if (a.authStateReady) await a.authStateReady();
    return a.currentUser || (await au.signInAnonymously(a)).user;
  })().catch(err => { authP = null; throw err; });
  return authP.then(async u => ({ uid: u.uid, token: await u.getIdToken() }));
}

export const fbButton = () => `<button class="tbtn" data-fb title="問題與建議回報">${ICON}<span>問題與建議回報</span></button>`;

function draw() {
  const host = $('#fbm');
  host.hidden = false;
  host.innerHTML = `<div class="modal-bg fbbg"><div class="modal" style="width:min(520px,100%)"><div class="row"><h2>問題與建議回報</h2><span class="spacer"></span><button class="btn ghost sm" data-fbx aria-label="關閉" title="關閉"><svg class="icon" viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button></div>
    ${done ? '<p style="margin:8px 0 4px">我們已收到你的回饋，謝謝！</p>'
    : `<p style="margin:4px 0 8px">對於此交大盃網頁有什麼建議或是發現什麼問題嗎？</p><textarea id="fbt" rows="5" style="width:100%"></textarea><p id="fbover" class="small" style="color:var(--red);margin:4px 0 0" hidden>最多 100 字</p>
      <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn" data-fbsend>送出</button></div>`}</div></div>`;
  const t = $('#fbt'); if (t) t.focus();
}
function close() { const host = $('#fbm'); host.hidden = true; host.innerHTML = ''; done = false; }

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
        const r = await fetch(`${FIREBASE.databaseURL}/${ROOT}.json?auth=${token}`, { method: 'PATCH', body: JSON.stringify({ [`feedback/${id}`]: { ...body, u: uid }, [`fbts/${uid}`]: { '.sv': 'timestamp' } }) });
        ok = r.ok;
      } catch { /* 改用舊做法 */ }
      // 資料庫規則還沒更新時的舊做法
      if (!ok) { const r = await fetch(`${FIREBASE.databaseURL}/${ROOT}/feedback.json`, { method: 'POST', body: JSON.stringify(body) }); if (!r.ok) throw new Error(r.status); }
    }
    try { localStorage.setItem(LAST, String(Date.now())); } catch { /* 無痕模式 */ }
    done = true; draw();
  } catch { btn.disabled = false; btn.textContent = '送出失敗，請再試一次'; }
}

document.addEventListener('click', ev => {
  if (ev.target.classList.contains('fbbg')) return close();
  const b = ev.target.closest('button'); if (!b) return;
  if ('fb' in b.dataset) draw();
  else if ('fbx' in b.dataset) close();
  else if ('fbsend' in b.dataset) send(b);
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#fbm').hidden) close(); });
// 超過字數才出現提醒，並暫停送出
document.addEventListener('input', ev => {
  if (ev.target.id !== 'fbt') return;
  const over = ev.target.value.trim().length > MAX, b = document.querySelector('[data-fbsend]');
  $('#fbover').hidden = !over; if (b) b.disabled = over;
});
