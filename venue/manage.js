// 場務管理：只有管理員能用。物品分配填負責人、打勾記錄日期；教練要借的東西有「提醒教練」「再次確認」兩次勾選。
// 也可以改場佈地圖上的「場佈時間軸」各階段的內容，以及留給下一屆的備註。資料存在資料庫 venue（時間軸大家看得到，其他只有管理員看得到）。
// 只在讀寫時連線，開著這頁不佔資料庫同時連線名額。
import { FIREBASE, ADMINS } from '../live/js/config.js';
import { sysNav, staffHead } from '../live/js/sysnav.js';
import { esc, icon, toast } from '../live/js/ui.js';
import { FLOW, ITEMS, flowHtml } from './flow.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const $ = s => document.querySelector(s);
const key = email => String(email || '').toLowerCase().replace(/\./g, ',');
const base = new URL('../', import.meta.url).href;
/** 第十三屆的圍布片數 */
const LAYOUT = { long: 37, short: 14, aisle: 1 };
const st = { ready: false, user: null, admin: false, data: null, loaded: false, error: '', flowOpen: false, layOpen: false, memoOpen: false, preview: false };

const [{ initializeApp }, db, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-database.js`), import(`${SDK}firebase-auth.js`)]);
const app = initializeApp(FIREBASE);
const database = db.getDatabase(app);
const auth = au.getAuth(app);
const once = async fn => { db.goOnline(database); try { return await fn(); } finally { db.goOffline(database); } };
db.goOffline(database);
const R = p => db.ref(database, `venue${p ? `/${p}` : ''}`);
const fail = e => toast(`儲存失敗：${/permission/i.test(e.message) ? '資料庫規則尚未更新' : e.message}`);

au.onAuthStateChanged(auth, async user => {
  st.ready = true; st.user = user ? user.email : null; st.admin = !!user && ADMINS.includes(user.email); st.loaded = false;
  if (user && !st.admin) {
    try { const v = (await once(() => db.get(db.ref(database, `admins/${key(user.email)}`)))).val(); st.admin = !!v && v.until > Date.now(); } catch (e) { /* 沒有權限 */ }
  }
  render();
  if (st.admin) load();
});

async function load() {
  try { st.data = (await once(() => db.get(R()))).val() || {}; st.error = ''; }
  catch (e) { st.error = /permission/i.test(e.message) ? '無法讀取：資料庫規則尚未更新。' : `讀取失敗：${e.message}`; }
  st.loaded = true; render();
}

const items = () => Object.entries((st.data || {}).items || {}).map(([id, x]) => ({ id, ...x, who: ((st.data || {}).who || {})[id] || '' })).sort((a, b) => (a.o || 0) - (b.o || 0));
const md = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()}`; };
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** 距離日期還有幾天（沒填日期回傳 null） */
const daysTo = due => (due ? Math.round((new Date(`${due}T00:00:00`).getTime() - today()) / 864e5) : null);

function check(x, k, label) {
  return `<label class="mchk ${x[k] ? 'on' : ''}"><input type="checkbox" data-mchk="${k}" data-id="${esc(x.id)}" ${x[k] ? 'checked' : ''}>${label}${x[k] ? `<span>${md(x[k])}</span>` : ''}</label>`;
}
function itemCard(x) {
  const left = daysTo(x.due);
  const warn = x.done ? '' : x.coach && left !== null && left >= 0 && left <= 7 && !x.rem2 ? `<p class="mwarn">剩 ${left} 天，請再跟教練確認一次</p>`
    : left !== null && left < 0 ? '<p class="mwarn late">已過日期，還沒完成</p>' : x.coach && !x.rem1 ? '<p class="mwarn">記得請總召或場務提醒教練</p>' : '';
  return `<div class="mitem ${x.done ? 'done' : ''}" data-item="${esc(x.id)}">
    <div class="mrow"><input class="mt" data-f="t" value="${esc(x.t)}" placeholder="項目" maxlength="80">
      <button class="btn ghost sm" data-mdel="${esc(x.id)}" title="刪除" aria-label="刪除">${icon('trash')}</button></div>
    <div class="mgrid">
      <label>負責人<input data-f="who" value="${esc(x.who)}" maxlength="80"></label>
      <label>時間<input data-f="when" value="${esc(x.when)}" maxlength="80"></label>
      <label>日期<input type="date" data-f="due" value="${esc(x.due)}"></label>
    </div>
    <label class="mnote">備註<textarea data-f="note" rows="${Math.min(6, Math.max(2, String(x.note || '').split('\n').length))}" maxlength="500">${esc(x.note)}</textarea></label>
    <div class="mchecks"><label class="mchk coach"><input type="checkbox" data-mcoach="${esc(x.id)}" ${x.coach ? 'checked' : ''}>教練會借</label>
      ${x.coach ? check(x, 'rem1', '已提醒教練') + check(x, 'rem2', '再次確認') : ''}${check(x, 'done', '完成')}</div>
    ${warn}</div>`;
}

function render() {
  $('#top').innerHTML = `${staffHead('場務管理', '', base)}<span class="spacer"></span>
    <div class="top-actions">${st.admin ? sysNav('manage', base) : ''}${st.user ? `<div class="top-group"><a href="#" data-signout title="${esc(st.user)}">登出</a></div>` : ''}</div>`;
  if (!st.ready) return;
  if (!st.admin) {
    $('#main').innerHTML = `<div class="login"><img src="${base}live/img/logo.png?v=2" alt=""><h2>場務管理</h2>
      ${st.user ? `<p style="color:var(--red)">${esc(st.user)} 沒有管理員權限，或權限已到期。</p><button class="btn ghost" data-signout>改用其他帳號</button>`
        : '<p>僅限管理員登入</p><button class="btn" data-signin>以 Google 帳號登入</button>'}</div>`;
    return;
  }
  if (!st.loaded) { $('#main').innerHTML = '<div class="panel"><p class="muted">讀取中。</p></div>'; return; }
  if (st.error) { $('#main').innerHTML = `<div class="panel"><p style="color:var(--red)">${esc(st.error)}</p></div>`; return; }
  const list = items(), d = st.data || {}, flow = d.flow || FLOW;
  const doneN = list.filter(x => x.done).length;
  $('#main').innerHTML = `<div class="panel"><div class="row"><h2 style="margin:0">物品分配</h2><span class="muted small">${list.length ? `完成 ${doneN} / ${list.length}` : ''}</span><span class="spacer"></span>
      ${list.length ? '' : `<button class="btn ghost sm" data-mseed>${icon('copy')}載入第十三屆項目</button>`}<button class="btn sm" data-madd>${icon('plus')}新增</button></div>
    ${list.length ? `<div class="mlist">${list.map(itemCard).join('')}</div>` : '<p class="muted">還沒有項目。</p>'}</div>
    <div class="panel"><div class="row phead" data-mflow role="button" tabindex="0" aria-expanded="${st.flowOpen}"><h2 style="margin:0">場佈時間軸</h2><span class="spacer"></span>${icon(st.flowOpen ? 'chevup' : 'chevdown')}</div>
      ${st.flowOpen ? `<p class="small muted" style="margin:8px 0">## 階段　### 小標　- 一點　空兩格 - 細項</p>
      <div class="row" style="gap:6px;margin-bottom:8px"><button class="btn ghost sm ${st.preview ? '' : 'on'}" data-mprev="0">編輯</button><button class="btn ghost sm ${st.preview ? 'on' : ''}" data-mprev="1">預覽</button><span class="spacer"></span>
        ${d.flow ? '<button class="btn ghost sm" data-mflowreset>還原第十三屆內容</button>' : ''}</div>
      ${st.preview ? `<div class="vnote">${flowHtml(($('#mflow') || {}).value || flow)}</div>` : ''}<textarea id="mflow" rows="22" style="width:100%;font-size:14px;${st.preview ? 'display:none' : ''}" maxlength="8000">${esc(flow)}</textarea>` : ''}</div>
    <div class="panel"><div class="row phead" data-mopen="layOpen" role="button" tabindex="0" aria-expanded="${st.layOpen}"><h2 style="margin:0">圍布與間距</h2><span class="spacer"></span>${icon(st.layOpen ? 'chevup' : 'chevdown')}</div>
      ${st.layOpen ? `<div class="mlay" style="margin-top:10px">${[['long', '一長條 8 桌'], ['short', '一橫排 3 桌'], ['aisle', '中間走道']].map(([k, t]) => `<label>${t}<span><input type="number" min="0" step="${k === 'aisle' ? 0.5 : 1}" id="ml_${k}" value="${(d.layout || {})[k] ?? LAYOUT[k]}">片</span></label>`).join('')}</div>` : ''}</div>
    <div class="panel"><div class="row phead" data-mopen="memoOpen" role="button" tabindex="0" aria-expanded="${st.memoOpen}"><h2 style="margin:0">給下一屆的備註</h2><span class="spacer"></span>${icon(st.memoOpen ? 'chevup' : 'chevdown')}</div>
      ${st.memoOpen ? `<textarea id="mmemo" rows="6" style="width:100%;margin-top:10px" maxlength="3000" placeholder="借還流程、聯絡窗口、今年遇到的問題">${esc(d.memo || '')}</textarea>` : ''}</div>`;
}

/** 改一個欄位：只存那個欄位，不重畫（避免打字中被打斷） */
async function saveField(id, f, v) {
  const x = ((st.data || {}).items || {})[id]; if (!x) return;
  const val = String(v || '').trim();
  if (f === 't' && !val) { render(); return; } // 項目名稱不能空白
  // 負責人不公開，和場佈地圖看得到的項目分開放
  if (f === 'who') { const w = st.data.who = st.data.who || {}; if (val) w[id] = val; else delete w[id]; } else x[f] = val || undefined;
  try { await once(() => db.set(R(f === 'who' ? `who/${id}` : `items/${id}/${f}`), val || null)); } catch (e) { fail(e); }
}

/** 圍布片數、時間軸、給下一屆的備註：離開欄位就自動儲存 */
async function autoSave(t) {
  const data = st.data || {};
  if (t.id === 'mmemo') {
    const v = t.value.trim();
    try { await once(() => db.set(R('memo'), v || null)); data.memo = v; toast('已自動儲存'); } catch (e) { fail(e); }
  } else if (t.id === 'mflow') {
    const v = t.value.trim();
    try { await once(() => db.set(R('flow'), v && v !== FLOW ? v : null)); data.flow = v && v !== FLOW ? v : undefined; toast('已自動儲存，場佈地圖會顯示新內容'); } catch (e) { fail(e); }
  } else if (t.id.startsWith('ml_')) {
    const v = {}; for (const k of ['long', 'short', 'aisle']) { const n = Number($(`#ml_${k}`).value); if (!(n >= 0) || (k !== 'aisle' && !(n > 0))) { toast('片數不正確'); return; } v[k] = n; }
    try { await once(() => db.set(R('layout'), v)); data.layout = v; toast('已自動儲存，場佈地圖會用新的片數'); } catch (e) { fail(e); }
  }
}

document.addEventListener('change', async ev => {
  const t = ev.target, card = t.closest('[data-item]');
  if (t.id === 'mmemo' || t.id === 'mflow' || (t.id || '').startsWith('ml_')) { autoSave(t); return; }
  if (card && t.dataset.f) { await saveField(card.dataset.item, t.dataset.f, t.value); if (t.dataset.f === 'due') render(); return; }
  const id = t.dataset.id || t.dataset.mcoach; if (!id) return;
  const x = ((st.data || {}).items || {})[id]; if (!x) return;
  const f = t.dataset.mchk || 'coach', v = f === 'coach' ? (t.checked || null) : (t.checked ? Date.now() : null);
  try { await once(() => db.set(R(`items/${id}/${f}`), v)); if (v) x[f] = v; else delete x[f]; } catch (e) { fail(e); t.checked = !t.checked; }
  render();
});
document.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-signin],[data-signout],[data-madd],[data-mseed],[data-mdel],[data-mflow],[data-mopen],[data-mflowreset],[data-mprev]'); if (!t) return;
  ev.preventDefault();
  const d = t.dataset, data = st.data || {};
  if ('signin' in d) au.signInWithPopup(auth, new au.GoogleAuthProvider()).catch(err => toast(`登入失敗：${err.message}`));
  else if ('signout' in d) au.signOut(auth);
  else if ('madd' in d) {
    const o = Math.max(0, ...items().map(x => x.o || 0)) + 1;
    try { const r = await once(() => db.push(R('items'), { t: '新項目', o })); (data.items = data.items || {})[r.key] = { t: '新項目', o }; st.data = data; render(); } catch (e) { fail(e); }
  } else if ('mseed' in d) {
    const up = {}; ITEMS.forEach((x, i) => { const id = `i${String(i + 1).padStart(2, '0')}`, { who, ...r } = x; up[`items/${id}`] = { ...r, o: i + 1 }; if (who) up[`who/${id}`] = who; });
    try { await once(() => db.update(R(), up)); toast('已載入'); } catch (e) { fail(e); }
    load();
  } else if (d.mdel) {
    const x = (data.items || {})[d.mdel]; if (!x || !confirm(`刪除「${x.t}」？刪除後無法復原。`)) return;
    try { await once(() => db.update(R(), { [`items/${d.mdel}`]: null, [`who/${d.mdel}`]: null })); delete data.items[d.mdel]; render(); toast('已刪除'); } catch (e) { fail(e); }
  } else if ('mflow' in d) { st.flowOpen = !st.flowOpen; render(); }
  else if (d.mopen) { st[d.mopen] = !st[d.mopen]; render(); }
  else if (d.mprev !== undefined) {
    const v = ($('#mflow') || {}).value; if (v !== undefined) data.flowDraft = v;
    st.preview = d.mprev === '1'; render(); if ($('#mflow') && data.flowDraft !== undefined) $('#mflow').value = data.flowDraft;
  } else if ('mflowreset' in d) {
    if (!confirm('還原成第十三屆的內容？目前改過的內容會被取代。')) return;
    try { await once(() => db.set(R('flow'), null)); delete data.flow; delete data.flowDraft; toast('已還原'); render(); } catch (e) { fail(e); }
  }
});
