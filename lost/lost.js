// 失物招領管理：只有管理員能用。手機拍照加一行描述上傳；可標示已領取、刪除、修改領取說明。
// 只在讀寫時連線，開著這頁不佔資料庫同時連線名額。
import { FIREBASE, ADMINS } from '../live/js/config.js';
import { esc, icon, toast, sysNav } from '../live/js/ui.js';
import { lostItems, lostCard, LOST_NOTE } from '../live/js/lost.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const $ = s => document.querySelector(s);
const key = email => String(email || '').toLowerCase().replace(/\./g, ',');
const base = new URL('../', import.meta.url).href;
const st = { ready: false, user: null, admin: false, data: null, loaded: false, error: '', busy: '', pic: null, desc: '', noteOpen: false };

const [{ initializeApp }, db, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-database.js`), import(`${SDK}firebase-auth.js`)]);
const app = initializeApp(FIREBASE);
const database = db.getDatabase(app);
const auth = au.getAuth(app);
const once = async fn => { db.goOnline(database); try { return await fn(); } finally { db.goOffline(database); } };
db.goOffline(database);
const R = p => db.ref(database, `lost${p ? `/${p}` : ''}`);

au.onAuthStateChanged(auth, async user => {
  st.ready = true; st.user = user ? user.email : null; st.admin = !!user && ADMINS.includes(user.email); st.loaded = false;
  if (user && !st.admin) {
    try { const v = (await once(() => db.get(db.ref(database, `admins/${key(user.email)}`)))).val(); st.admin = !!v && v.until > Date.now(); } catch (e) { /* 沒有權限 */ }
  }
  render();
  if (st.admin) load();
});

async function load() {
  try { st.data = (await once(() => db.get(R()))).val(); st.error = ''; }
  catch (e) { st.error = /permission/i.test(e.message) ? '無法讀取：資料庫規則尚未更新。' : `讀取失敗：${e.message}`; }
  st.loaded = true; render();
}

function render() {
  $('#top').innerHTML = `<img src="${base}live/img/logo.png" alt="" data-brand><div><h1>交大盃</h1><div class="sub">失物招領</div></div><span class="spacer"></span>
    <div class="top-actions">${st.admin ? sysNav('lost', base) : ''}${st.user ? `<div class="top-group"><a href="#" data-signout title="${esc(st.user)}">登出</a></div>` : ''}</div>`;
  if (!st.ready) return;
  if (!st.admin) {
    $('#main').innerHTML = `<div class="login"><img src="${base}live/img/logo.png" alt="" data-brand><h2>失物招領</h2>
      ${st.user ? `<p style="color:var(--red)">${esc(st.user)} 沒有管理員權限，或權限已到期。</p><button class="btn ghost" data-signout>改用其他帳號</button>`
        : '<p>僅限管理員登入</p><button class="btn" data-signin>以 Google 帳號登入</button>'}</div>`;
    return;
  }
  const d = st.data || {}, all = lostItems(d, true);
  const add = `<div class="panel ladd"><h2 style="margin-top:0">新增</h2>
    ${st.pic ? `<img class="lprev" src="${st.pic}" alt="">` : ''}
    <input id="ld" class="lin" maxlength="100" placeholder="描述，例如：黑色水壺，第 5 桌撿到" value="${esc(st.desc)}">
    <div class="row" style="gap:8px;margin-top:10px"><label class="btn ${st.pic ? 'ghost' : 'yellow'}">${icon('camera')}${st.pic ? '重拍' : '拍照'}<input type="file" accept="image/*" hidden id="lf"></label>
      <span class="spacer"></span><button class="btn yellow" data-lup ${st.pic && !st.busy ? '' : 'disabled'}>${icon('upload')}${st.busy || '上傳'}</button></div></div>`;
  const note = `<details class="panel flat" ${st.noteOpen ? 'open' : ''} id="lnd"><summary><b>領取說明</b></summary>
    <textarea id="ln" rows="4" maxlength="300" class="lin" style="width:100%;margin-top:8px">${esc(d.note || LOST_NOTE)}</textarea>
    <div class="row"><span class="spacer"></span><button class="btn sm" data-lnote>儲存</button></div></details>`;
  const list = !st.loaded ? '<p class="muted">讀取中。</p>' : st.error ? `<p style="color:var(--red)">${esc(st.error)}</p>`
    : all.length ? `<div class="lgrid">${all.map(x => lostCard(x, true)).join('')}</div>` : '<p class="muted">目前沒有失物。</p>';
  $('#main').innerHTML = `${add}${note}<div class="panel"><h2 style="margin-top:0">已上傳 ${all.length ? `<span class="muted small">${all.filter(x => !x.got).length} 件待領</span>` : ''}</h2>${list}</div>`;
}

/** 照片縮成最寬 1000 像素的 JPEG（手機都支援），太大再縮小，減少資料庫用量 */
async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
  for (const [W, q] of [[1000, 0.72], [800, 0.6], [600, 0.5]]) {
    const w = Math.min(W, bmp.width), h = Math.round(bmp.height * w / bmp.width);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    const url = c.toDataURL('image/jpeg', q);
    if (url.length < 350000) return url;
  }
  throw new Error('照片太大');
}

async function upload() {
  if (!st.pic || st.busy) return;
  st.desc = ($('#ld') || {}).value || st.desc;
  st.busy = '上傳中'; render();
  try {
    await once(() => db.push(R('items'), { img: st.pic, t: st.desc.trim().slice(0, 100), ts: db.serverTimestamp() }));
    st.pic = null; st.desc = ''; toast('已上傳');
  } catch (e) { toast(`上傳失敗：${/permission/i.test(e.message) ? '資料庫規則尚未更新' : e.message}`); }
  st.busy = ''; await load();
}

document.addEventListener('change', async ev => {
  if (ev.target.id !== 'lf' || !ev.target.files[0]) return;
  st.desc = ($('#ld') || {}).value || st.desc;
  try { st.pic = await shrink(ev.target.files[0]); } catch (e) { toast(`讀取照片失敗：${e.message}`); }
  render(); const d = $('#ld'); if (d && !d.value) d.focus();
});
document.addEventListener('input', ev => { if (ev.target.id === 'ld') st.desc = ev.target.value; });
document.addEventListener('toggle', ev => { if (ev.target.id === 'lnd') st.noteOpen = ev.target.open; }, true);
document.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-signin],[data-signout],[data-lup],[data-lgot],[data-ldel],[data-lnote]'); if (!t) return;
  ev.preventDefault();
  const d = t.dataset;
  if ('signin' in d) au.signInWithPopup(auth, new au.GoogleAuthProvider()).catch(err => toast(`登入失敗：${err.message}`));
  else if ('signout' in d) au.signOut(auth);
  else if ('lup' in d) upload();
  else if (d.lgot) {
    const x = ((st.data || {}).items || {})[d.lgot]; if (!x) return;
    try { await once(() => db.set(R(`items/${d.lgot}/got`), x.got ? null : db.serverTimestamp())); } catch (e) { toast(`失敗：${e.message}`); }
    load();
  } else if (d.ldel) {
    if (!confirm('刪除這件失物？刪除後無法復原。')) return;
    try { await once(() => db.remove(R(`items/${d.ldel}`))); toast('已刪除'); } catch (e) { toast(`失敗：${e.message}`); }
    load();
  } else if ('lnote' in d) {
    const v = $('#ln').value.trim();
    try { await once(() => db.set(R('note'), v && v !== LOST_NOTE ? v.slice(0, 300) : null)); toast('已儲存'); } catch (e) { toast(`失敗：${e.message}`); }
    load();
  }
});
