// 文件頁：賽前要準備的文件（QR code 海報、生僻字表、空白球桌圖、場次與拆桌小紙條、決賽籤、領獎簽收表、繳費證明、裁判簽到表）
// 只有管理員能用；登入後，繳費證明與裁判簽到表的資料和大會台存在同一個資料庫
import { getState, subscribe, useHold } from '../live/js/store.js';
import { derive } from '../live/js/model.js';
import { sysNav, staffHead, toast, esc } from '../live/js/ui.js';
import { FIREBASE, ROOT, ADMINS } from '../live/js/config.js';
import { docsView, docsClick, docsInput, docsAction, unitFees, applyDesk, useRemote, mergeStaff, cfg } from '../live/js/docs.js';
import { unitFromTeam, looseKey } from '../js/schools.js';

const base = new URL('../', import.meta.url).href;
const $ = s => document.querySelector(s);
const unitsOf = s => unitFees(s, unitFromTeam, looseKey);

const gate = { ready: false, user: null, admin: false };
function render() {
  const s = getState();
  $('#top').innerHTML = `${staffHead('文件', esc(s.edition || ''), base)}<span class="spacer"></span><div class="top-actions">${gate.admin ? sysNav('docs', base) : ''}${gate.user ? `<div class="top-group"><a href="#" data-gsignout title="${esc(gate.user)}">登出</a></div>` : ''}</div>`;
  if (!gate.admin) {
    $('#main').innerHTML = !gate.ready ? '<div class="panel"><p class="muted">確認登入狀態中。</p></div>' : `<div class="login"><img src="${base}live/img/logo.png?v=2" alt=""><h2>文件</h2>
      ${gate.user ? `<p style="color:var(--red)">${esc(gate.user)} 沒有管理員權限，或權限已到期。</p><button class="btn ghost" data-gsignout>改用其他帳號</button>`
        : '<p>僅限管理員登入</p><button class="btn" data-gsignin>以 Google 帳號登入</button>'}</div>`;
    return;
  }
  const ev = ($('#docev') || {}).value, y = scrollY;
  $('#main').innerHTML = docsView(s, derive(s), { units: unitsOf(s), synced });
  if (ev && $('#docev')) $('#docev').value = ev;
  scrollTo(0, y);
}

// 管理員登入後：讀大會台的停車證、繳費證明、裁判名單與文件設定（desk/docs），之後修改寫回資料庫（只在讀寫時連線）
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
  const [parking, receipt, staff, org, docs, hev, hsched] = await once(() => Promise.all(['parking', 'desk/receipt', 'desk/staff', 'desk/staffOrg', 'desk/docs', 'desk/events', 'desk/sched'].map(p => (p === 'desk/events' || p === 'desk/sched' ? db.get(db.ref(database, `${ROOT}/${p}`)).then(x => x.val()) : get(p)))));
  // 賽程還沒公開時，籤表與時間表只在管理員區
  if (hev != null || hsched != null) { useHold(hev, hsched); s = getState(); }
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
  if (!quiet) toast(`已帶入：要繳費證明 ${r.n} 個單位${r.m ? `，裁判 ${r.m} 位` : ''}`);
  render();
}

document.addEventListener('click', async ev => {
  const g = ev.target.closest('[data-gsignin],[data-gsignout]');
  if (g) {
    ev.preventDefault(); const { au, auth } = await sdk();
    if ('gsignin' in g.dataset) au.signInWithPopup(auth, new au.GoogleAuthProvider()).catch(err => toast(`登入失敗：${err.message}`));
    else au.signOut(auth);
    return;
  }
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
// 登入狀態：管理員才顯示文件，並自動同步大會台的資料
const akey = e => String(e || '').toLowerCase().replace(/\./g, ',');
sdk().then(({ au, auth, db, database }) => au.onAuthStateChanged(auth, async u => {
  gate.ready = true; gate.user = u ? u.email : null; gate.admin = !!u && ADMINS.includes(u.email);
  if (u && !gate.admin) { try { const v = (await once(() => db.get(db.ref(database, `admins/${akey(u.email)}`)))).val(); gate.admin = !!v && v.until > Date.now(); } catch (e) { /* 沒有權限 */ } }
  render();
  if (gate.admin && !synced) login(getState(), true).catch(() => {});
})).catch(() => { gate.ready = true; render(); });
