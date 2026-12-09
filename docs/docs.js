// 文件頁：賽前要準備的文件（QR code 海報、生僻字表、空白球桌圖、場次與拆桌小紙條、決賽籤、領獎簽收表、繳費證明、裁判簽到表）
// 公開的籤表資料不用登入；管理員登入後，繳費證明與裁判簽到表的資料和大會台存在同一個資料庫
import { getState, subscribe } from '../live/js/store.js';
import { derive } from '../live/js/model.js';
import { sysNav, toast } from '../live/js/ui.js';
import { FIREBASE, ROOT } from '../live/js/config.js';
import { docsView, docsClick, docsInput, docsAction, unitFees, applyDesk, useRemote, mergeStaff, cfg } from '../live/js/docs.js';
import { unitFromTeam, looseKey } from '../js/schools.js';

const base = new URL('../', import.meta.url).href;
const $ = s => document.querySelector(s);
const unitsOf = s => unitFees(s, unitFromTeam, looseKey);

function render() {
  const s = getState();
  $('#top').innerHTML = `<img src="${base}live/img/logo.png" alt="" data-brand><div><h1>${s.title || '交大盃'}</h1><div class="sub">${s.edition || ''}　文件</div></div><span class="spacer"></span><div class="top-actions">${sysNav('docs', base)}</div>`;
  const ev = ($('#docev') || {}).value, y = scrollY;
  $('#main').innerHTML = docsView(s, derive(s), { units: unitsOf(s), synced });
  if (ev && $('#docev')) $('#docev').value = ev;
  scrollTo(0, y);
}

// 管理員登入後：讀大會台的停車證、收據、裁判名單與文件設定（desk/docs），之後修改寫回資料庫（只在讀寫時連線）
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
let fb = null, synced = false;
async function sdk() {
  if (fb) return fb;
  const [{ initializeApp, getApps }, db, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-database.js`), import(`${SDK}firebase-auth.js`)]);
  const app = getApps().find(a => a.name === 'docs') || initializeApp(FIREBASE, 'docs');
  const database = db.getDatabase(app); db.goOffline(database);
  fb = { db, au, auth: au.getAuth(app), database };
  return fb;
}
const once = async fn => { const { db, database } = await sdk(); db.goOnline(database); try { return await fn(); } finally { db.goOffline(database); } };
const parse = v => { try { return typeof v === 'string' ? JSON.parse(v) : v || null; } catch (e) { return null; } };
let saveTimer = null;
const saver = c => { clearTimeout(saveTimer); saveTimer = setTimeout(() => once(() => fb.db.update(fb.db.ref(fb.database, `${ROOT}/desk`), { docs: JSON.stringify(c) })).catch(err => toast(/permission/i.test(err.message || '') ? '無法儲存：成績鎖定中或沒有權限' : `儲存失敗：${err.message}`)), 800); };
async function sync(s) {
  const { db, database } = await sdk();
  const get = p => db.get(db.ref(database, `${ROOT}/${p}`)).then(x => parse(x.val()));
  const [parking, receipt, staff, org, docs] = await once(() => Promise.all(['parking', 'desk/receipt', 'desk/staff', 'desk/staffOrg', 'desk/docs'].map(get)));
  useRemote(docs, saver);
  const n = applyDesk(unitsOf(s), parking || {}, receipt || {}, looseKey);
  const m = mergeStaff(staff || [], org || {});
  if (!docs) saver(cfg());
  synced = true;
  return { n, m };
}
async function login(s, quiet) {
  const { au, auth } = await sdk();
  if (!auth.currentUser) { if (quiet) return; await au.signInWithPopup(auth, new au.GoogleAuthProvider()); }
  const r = await sync(s);
  if (!quiet) toast(`已帶入：要收據 ${r.n} 個單位${r.m ? `，裁判 ${r.m} 位` : ''}`);
  render();
}

document.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-doc],[data-rcload],[data-shadd],[data-shdel],[data-rfparse],[data-rfdel],[data-docsec],[data-rcall]'); if (!t) return;
  const s = getState(), d = t.dataset;
  if (d.doc) { docsClick(d, s, derive(s), { units: unitsOf(s) }); return; }
  if ('rcload' in d) {
    try { await login(s, false); } catch (err) { toast(/permission/i.test(err.message || '') ? '這個帳號沒有管理員權限' : `帶入失敗：${err.message}`); }
    return;
  }
  if (docsAction(d)) render();
});
const onInput = ev => { const r = docsInput(ev.target); if (r) render(); };
document.addEventListener('change', onInput);
document.addEventListener('input', ev => { if (ev.target.matches('input:not([type=checkbox]):not([type=number]), textarea:not([data-rfpaste])')) docsInput(ev.target); });
subscribe(() => { const a = document.activeElement; if (!a || !/INPUT|SELECT|TEXTAREA/.test(a.tagName)) render(); });
render();
// 之前登入過的管理員：開頁就自動同步
sdk().then(({ au, auth }) => au.onAuthStateChanged(auth, u => { if (u && !synced) login(getState(), true).catch(() => {}); })).catch(() => {});
