// 文件頁：賽前要準備的文件（QR code 海報、生僻字表、空白球桌圖、場次與拆桌小紙條、決賽籤、領獎簽收表、繳費證明、裁判簽到表）
// 公開的籤表資料不用登入；繳費證明要帶入大會台的停車證與收據時才用管理員帳號登入讀一次
import { getState, subscribe } from '../live/js/store.js';
import { derive } from '../live/js/model.js';
import { sysNav, toast } from '../live/js/ui.js';
import { FIREBASE, ROOT } from '../live/js/config.js';
import { docsView, docsClick, docsInput, docsAction, unitFees, applyDesk } from '../live/js/docs.js';
import { unitFromTeam, looseKey } from '../js/schools.js';

const base = new URL('../', import.meta.url).href;
const $ = s => document.querySelector(s);
const unitsOf = s => unitFees(s, unitFromTeam, looseKey);

function render() {
  const s = getState();
  $('#top').innerHTML = `<img src="${base}live/img/logo.png" alt="" data-brand><div><h1>${s.title || '交大盃'}</h1><div class="sub">${s.edition || ''}　文件</div></div><span class="spacer"></span><div class="top-actions">${sysNav('docs', base)}</div>`;
  const ev = ($('#docev') || {}).value, y = scrollY;
  $('#main').innerHTML = docsView(s, derive(s), { units: unitsOf(s) });
  if (ev && $('#docev')) $('#docev').value = ev;
  scrollTo(0, y);
}

/** 管理員登入後讀一次大會台的停車證與收據（讀完就斷線） */
async function loadDesk() {
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const [{ initializeApp, getApps }, db, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-database.js`), import(`${SDK}firebase-auth.js`)]);
  const app = getApps().find(a => a.name === 'docs') || initializeApp(FIREBASE, 'docs');
  const auth = au.getAuth(app);
  if (!auth.currentUser) await au.signInWithPopup(auth, new au.GoogleAuthProvider());
  const database = db.getDatabase(app);
  try {
    const [p, r] = await Promise.all([db.get(db.ref(database, `${ROOT}/parking`)), db.get(db.ref(database, `${ROOT}/desk/receipt`))]);
    const parse = v => { try { return typeof v === 'string' ? JSON.parse(v) : v || {}; } catch (e) { return {}; } };
    return { parking: parse(p.val()), receipt: parse(r.val()) };
  } finally { db.goOffline(database); }
}

document.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-doc],[data-rcload],[data-shadd],[data-shdel],[data-rfparse],[data-rfdel]'); if (!t) return;
  const s = getState(), d = t.dataset;
  if (d.doc) { docsClick(d, s, derive(s), { units: unitsOf(s) }); return; }
  if ('rcload' in d) {
    try { const x = await loadDesk(); const n = applyDesk(unitsOf(s), x.parking, x.receipt, looseKey); toast(`已帶入，要收據的單位 ${n} 個`); render(); }
    catch (err) { toast(/permission/i.test(err.message || '') ? '這個帳號沒有管理員權限' : `帶入失敗：${err.message}`); }
    return;
  }
  if (docsAction(d)) render();
});
const onInput = ev => { const r = docsInput(ev.target); if (r) render(); };
document.addEventListener('change', onInput);
document.addEventListener('input', ev => { if (ev.target.matches('input:not([type=checkbox]):not([type=number]), textarea:not([data-rfpaste])')) docsInput(ev.target); });
subscribe(() => { const a = document.activeElement; if (!a || !/INPUT|SELECT|TEXTAREA/.test(a.tagName)) render(); });
render();
