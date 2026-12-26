// 交接：只有管理員能用。總召設定本屆幹部（一個職位可以多人），幹部在這裡寫交接，寫完的和歷屆的交接都在下方看得到。
// 本屆以後的交接存在資料庫 handover/e屆數；第九到第十二屆的整理由管理員匯入 handover/past（固定不改）。
// 交接內容可能有抽籤、調籤等內部做法，所以全部只放在資料庫、只有管理員讀得到，不寫進公開的程式碼。
// 只在讀寫時連線，開著這頁不佔資料庫同時連線名額。
import { FIREBASE, ADMINS, CUR_ED } from '../live/js/config.js';
import { sysNav, staffHead } from '../live/js/sysnav.js';
import { esc, icon, toast } from '../live/js/ui.js';
import { toCn } from '../js/util.js';
import { flowCols } from '../venue/flow.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const $ = s => document.querySelector(s);
const key = email => String(email || '').toLowerCase().replace(/\./g, ',');
const base = new URL('../', import.meta.url).href;
const ROLES = ['總召', '執秘', '總務', '文書', '場務', '球經'];
const TIP = '可以參考之前的交接撰寫，但每屆狀況可能略有不同，也加入這屆籌辦遇到的問題、沒想到的事情、想要讓下一屆知道的事情吧！';
const st = { ready: false, user: null, admin: false, data: null, loaded: false, error: '', edit: null, base: 0, ved: null, vi: 0 };
const edName = n => `第${toCn(n)}屆`;

const [{ initializeApp }, db, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-database.js`), import(`${SDK}firebase-auth.js`)]);
const app = initializeApp(FIREBASE);
const database = db.getDatabase(app);
const auth = au.getAuth(app);
const once = async fn => { db.goOnline(database); try { return await fn(); } finally { db.goOffline(database); } };
db.goOffline(database);
const R = p => db.ref(database, `handover${p ? `/${p}` : ''}`);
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

/** 某一屆的幹部（資料庫），依順序 */
const rolesOf = ed => Object.entries((st.data || {})[`e${ed}`] || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => (a.o || 0) - (b.o || 0));
/** 所有看得到的交接：資料庫裡寫了內容的屆數 + 第九到第十二屆 */
function allEds() {
  const out = [];
  Object.keys(st.data || {}).filter(k => /^e\d+$/.test(k)).map(k => Number(k.slice(1))).sort((a, b) => b - a).forEach(ed => {
    const docs = rolesOf(ed).filter(x => (x.t || '').trim()).map(x => ({ r: x.r, n: x.n, t: x.t, ts: x.ts }));
    if (docs.length) out.push({ ed, docs });
  });
  // 往年的幹部姓名存在資料庫 handover/names（e10總召：姓名），不放在程式裡
  const nm = (st.data || {}).names || {};
  const past = (st.data || {}).past || {};
  Object.keys(past).map(k => Number(k.slice(1))).sort((a, b) => b - a).forEach(ed => { if (!out.some(e => e.ed === ed)) out.push({ ed, docs: Object.values(past[`e${ed}`] || {}).map(x => ({ ...x, n: nm[`e${ed}${x.r}`] })) }); });
  return out;
}
const md = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()}`; };
/** 交接內文轉 HTML；{{代號|文字}} 有匯入連結時變成連結 */
const docHtml = t => `<div class="hdoc">${flowCols(t).map(c => c.h).join('').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\{\{([^|}]+)\|([^}]*)\}\}/g, (all, k, txt) => { const u = ((st.data || {}).links || {})[k]; return u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${txt}</a>` : txt; }).replace(/\{\{img:([^}]+)\}\}/g, (all, k) => { const src = ((st.data || {}).img || {})[k]; return src ? `<img class="himg" src="${src}" alt="" loading="lazy">` : '<span class="muted small">（圖片）</span>'; }) || '<p class="muted">還沒寫內容。</p>'}</div>`;

function curPanel() {
  const list = rolesOf(CUR_ED);
  return `<div class="panel"><div class="row"><h2 style="margin:0">${edName(CUR_ED)}幹部</h2><span class="spacer"></span>
      ${list.length ? '' : `<button class="btn ghost sm" data-hseed>${icon('copy')}載入常用職位</button>`}<button class="btn sm" data-hadd>${icon('plus')}新增幹部</button></div>
    ${list.length ? `<div class="hroles">${list.map(x => `<div class="hrole" data-rid="${esc(x.id)}">
      <input class="hr" data-f="r" value="${esc(x.r)}" placeholder="職位" maxlength="20">
      <input class="hn" data-f="n" value="${esc(x.n)}" placeholder="姓名，多位用、分開" maxlength="80">
      <span class="hst ${x.t ? 'ok' : ''}">${x.t ? `${md(x.ts)} 儲存` : '未寫'}</span>
      <button class="btn ghost sm" data-hedit="${esc(x.id)}" title="${x.t ? '修改' : '撰寫'}" aria-label="${x.t ? '修改' : '撰寫'}">${icon('edit')}</button>
      <button class="btn ghost sm" data-hdel="${esc(x.id)}" title="刪除" aria-label="刪除">${icon('trash')}</button></div>`).join('')}</div>`
      : '<p class="muted">還沒設定幹部。</p>'}</div>`;
}
/** 第一次撰寫時先放好的格式，替換文字就知道會怎麼呈現 */
const TEMPLATE = `### 準備期
- 這段時間要做的事，**重要的字可以粗體**
  - 細節或注意事項
- 另一件事
### 比賽當天
- 要做的事
### 這屆遇到的問題
- 發生什麼事、怎麼處理
### 想讓下一屆知道的事
- 沒想到的事情、可以更好的地方`;
function editPanel() {
  const x = rolesOf(CUR_ED).find(r => r.id === st.edit); if (!x) return '';
  const draft = st.draft !== undefined ? st.draft : (x.t || TEMPLATE);
  return `<div class="panel howrite"><div class="row"><h2 style="margin:0">${edName(CUR_ED)} ${esc(x.r)}交接</h2><span class="muted small">${esc(x.n || '')}</span><span class="spacer"></span>
      <button class="btn ghost sm hbold" data-hbold title="粗體 Ctrl+B" aria-label="粗體"><b>B</b></button><button class="btn ghost sm" data-hlink title="連結：先選取要呈現的文字" aria-label="連結">${icon('link')}</button><label class="btn ghost sm" title="插入圖片，也可以直接貼上" aria-label="插入圖片">${icon('camera')}<input type="file" accept="image/*" hidden id="himg"></label><button class="btn sm" data-hsave>${icon('check')}儲存</button><button class="btn ghost sm" data-hclose aria-label="關閉" title="關閉">${icon('close')}</button></div>
    <p class="htip">${TIP}</p>
    <div class="hgrid"><div><div class="hlab">撰寫</div><textarea id="htext" rows="26" maxlength="20000">${esc(draft)}</textarea></div>
      <div><div class="hlab">呈現</div><div class="hprev" id="hprev">${docHtml(draft)}</div></div></div></div>`;
}
function pastPanel() {
  const eds = allEds();
  const noLinks = ['past', 'links', 'names', 'img'].some(k => !Object.keys((st.data || {})[k] || {}).length);
  const head = `<div class="row"><h2 style="margin:0">歷屆交接</h2><span class="spacer"></span>${noLinks ? `<label class="btn ghost sm">${icon('upload')}匯入往年資料<input type="file" accept=".json,application/json" hidden id="hlinks"></label>` : ''}</div>`;
  // 還沒有任何交接時也要顯示，才找得到匯入按鈕
  if (!eds.length) return `<div class="panel">${head}<p class="muted">還沒有交接。往年的交接請按右上角匯入。</p></div>`;
  const cur = eds.find(e => e.ed === st.ved) || eds[0]; st.ved = cur.ed;
  const d = cur.docs[st.vi] || cur.docs[0];
  return `<div class="panel">${head}<div style="height:10px"></div>
    <div class="pills">${eds.map(e => `<button class="${e.ed === cur.ed ? 'on' : ''}" data-hved="${e.ed}">${edName(e.ed)}</button>`).join('')}</div>
    <div class="pills hrpills">${cur.docs.map((x, i) => `<button class="${x === d ? 'on' : ''}" data-hvi="${i}">${esc(x.r)}</button>`).join('')}</div>
    ${d ? `<div class="hview"><h3>${edName(cur.ed)} ${esc(d.r)}${d.n ? `<span class="muted small">${esc(d.n)}</span>` : ''}</h3>${docHtml(d.t)}</div>` : ''}</div>`;
}

function render() {
  $('#top').innerHTML = `${staffHead('交接', '', base)}<span class="spacer"></span>
    <div class="top-actions">${st.admin ? sysNav('handover', base) : ''}${st.user ? `<div class="top-group"><a href="#" data-signout title="${esc(st.user)}">登出</a></div>` : ''}</div>`;
  if (!st.ready) return;
  if (!st.admin) {
    $('#main').innerHTML = `<div class="login"><img src="${base}live/img/logo.png?v=2" alt=""><h2>交接</h2>
      ${st.user ? `<p style="color:var(--red)">${esc(st.user)} 沒有管理員權限，或權限已到期。</p><button class="btn ghost" data-signout>改用其他帳號</button>`
        : '<p>僅限管理員登入</p><button class="btn" data-signin>以 Google 帳號登入</button>'}</div>`;
    return;
  }
  if (!st.loaded) { $('#main').innerHTML = '<div class="panel"><p class="muted">讀取中。</p></div>'; return; }
  if (st.error) { $('#main').innerHTML = `<div class="panel"><p style="color:var(--red)">${esc(st.error)}</p></div>`; return; }
  $('#main').innerHTML = curPanel() + editPanel() + pastPanel();
}

const node = () => { const d = st.data = st.data || {}; return (d[`e${CUR_ED}`] = d[`e${CUR_ED}`] || {}); };
/** 選取的文字前後加 **，變成粗體；再按一次取消 */
function bold() {
  const ta = $('#htext'); if (!ta) return;
  const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, sel = v.slice(a, b);
  let out, na, nb;
  if (/^\*\*[\s\S]*\*\*$/.test(sel)) { out = sel.slice(2, -2); na = a; nb = a + out.length; }
  else if (v.slice(a - 2, a) === '**' && v.slice(b, b + 2) === '**') { st.draft = v.slice(0, a - 2) + sel + v.slice(b + 2); ta.value = st.draft; ta.setSelectionRange(a - 2, b - 2); return refresh(); }
  else { out = `**${sel || '粗體'}**`; na = a + 2; nb = a + out.length - 2; }
  st.draft = v.slice(0, a) + out + v.slice(b); ta.value = st.draft; ta.focus(); ta.setSelectionRange(na, nb); refresh();
}
/** 選取的文字加上連結，寫成 [文字](網址) */
function addLink() {
  const ta = $('#htext'); if (!ta) return;
  const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, sel = v.slice(a, b).trim() || '連結';
  let u = (prompt(`「${sel}」要連到哪個網址？`, 'https://') || '').trim();
  if (!u || u === 'https://') return;
  if (!/^https?:\/\//.test(u)) u = `https://${u}`;
  const out = `[${sel}](${u})`;
  st.draft = v.slice(0, a) + out + v.slice(b); ta.value = st.draft; ta.focus(); ta.setSelectionRange(a + out.length, a + out.length); refresh();
}
const refresh = () => { const p = $('#hprev'); if (p) p.innerHTML = docHtml(st.draft); };
document.addEventListener('keydown', ev => { if (ev.target.id === 'htext' && (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'b') { ev.preventDefault(); bold(); } });
// 直接貼上圖片（截圖後 Ctrl+V），插在游標的位置
document.addEventListener('paste', ev => {
  if (ev.target.id !== 'htext') return;
  const f = [...(ev.clipboardData || {}).items || []].find(i => i.type.startsWith('image/'));
  if (!f) return;
  ev.preventDefault();
  addImg(f.getAsFile()).catch(e => toast(`插入失敗：${/permission/i.test(e.message) ? '資料庫規則尚未更新' : e.message}`));
});
/** 圖片縮成最寬 1200 像素的 JPEG，存到 handover/img，內文插入 {{img:代號}} */
async function addImg(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
  let url = '';
  for (const [W, q] of [[1200, 0.78], [900, 0.7], [700, 0.6]]) {
    const w = Math.min(W, bmp.width), h = Math.round(bmp.height * w / bmp.width), c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(bmp, 0, 0, w, h); url = c.toDataURL('image/jpeg', q); if (url.length < 500000) break;
  }
  if (url.length >= 600000) throw new Error('圖片太大');
  const k = `e${CUR_ED}_${st.edit}_${Date.now().toString(36)}`;
  await once(() => db.set(R(`img/${k}`), url));
  (st.data.img = st.data.img || {})[k] = url;
  const ta = $('#htext'), mark = `{{img:${k}}}`;
  const v = ta.value, i = ta.selectionStart ?? v.length;
  const line = (i > 0 && v[i - 1] !== '\n' ? '\n' : '') + `- ${mark}\n`;
  st.draft = v.slice(0, i) + line + v.slice(i);
  ta.value = st.draft; refresh();
  toast('已插入圖片，記得儲存');
}
document.addEventListener('change', async ev => {
  if (ev.target.id === 'himg' && ev.target.files[0]) { try { await addImg(ev.target.files[0]); } catch (e) { toast(`插入失敗：${/permission/i.test(e.message) ? '資料庫規則尚未更新' : e.message}`); } ev.target.value = ''; return; }
  if (ev.target.id === 'hlinks' && ev.target.files[0]) {
    try {
      const v = JSON.parse(await ev.target.files[0].text());
      const good = k => !/[.#$/[\]]/.test(k);
      // 檔案格式：{ links: { 代號: 網址 }, names: { e10總召: 姓名 } }；舊格式整份都是連結
      const links = Object.fromEntries(Object.entries(v.links || (v.names ? {} : v)).filter(([k, u]) => typeof u === 'string' && u.startsWith('https://') && good(k)));
      const names = Object.fromEntries(Object.entries(v.names || {}).filter(([k, n]) => typeof n === 'string' && n.length <= 80 && good(k)));
      const past = Object.fromEntries(Object.entries(v.past || {}).filter(([k, a]) => /^e\d+$/.test(k) && Array.isArray(a)).map(([k, a]) => [k, a.filter(x => x && typeof x.r === 'string' && typeof x.t === 'string').map(x => ({ r: x.r.slice(0, 20), t: x.t.slice(0, 20000) }))]));
      const img = Object.fromEntries(Object.entries(v.images || {}).filter(([k, u]) => typeof u === 'string' && u.startsWith('data:image/') && u.length <= 600000 && good(k)));
      if (![links, names, img, past].some(o => Object.keys(o).length)) throw new Error('檔案裡沒有資料');
      const up = {}; if (Object.keys(links).length) up.links = links; if (Object.keys(names).length) up.names = names;
      for (const [k, u] of Object.entries(img)) up[`img/${k}`] = u;
      if (Object.keys(past).length) up.past = past;
      await once(() => db.update(R(), up)); if (up.past) st.data.past = up.past; if (up.links) st.data.links = up.links; if (up.names) st.data.names = up.names; st.data.img = { ...(st.data.img || {}), ...img };
      toast(`已匯入 ${Object.keys(past).length} 屆交接、${Object.keys(links).length} 個連結、${Object.keys(names).length} 位幹部、${Object.keys(img).length} 張圖`); render();
    } catch (e) { toast(`匯入失敗：${e.message}`); }
    return;
  }
  const t = ev.target, row = t.closest('[data-rid]'); if (!row || !t.dataset.f) return;
  const id = row.dataset.rid, x = node()[id]; if (!x) return;
  const v = t.value.trim().slice(0, t.dataset.f === 'r' ? 20 : 80);
  if (t.dataset.f === 'r' && !v) { t.value = x.r; return; }
  try { await once(() => db.set(R(`e${CUR_ED}/${id}/${t.dataset.f}`), v || null)); x[t.dataset.f] = v || undefined; if (st.edit === id) render(); } catch (e) { fail(e); }
});
document.addEventListener('input', ev => { if (ev.target.id !== 'htext') return; st.draft = ev.target.value; const p = $('#hprev'); if (p) p.innerHTML = docHtml(st.draft); });
document.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-hlink],[data-hbold],[data-signin],[data-signout],[data-hseed],[data-hadd],[data-hdel],[data-hedit],[data-hclose],[data-hsave],[data-hved],[data-hvi]'); if (!t) return;
  ev.preventDefault();
  const d = t.dataset, n = node();
  if ('signin' in d) au.signInWithPopup(auth, new au.GoogleAuthProvider()).catch(err => toast(`登入失敗：${err.message}`));
  else if ('signout' in d) au.signOut(auth);
  else if ('hbold' in d) bold();
  else if ('hlink' in d) addLink();
  else if ('hseed' in d) {
    const up = {}; ROLES.forEach((r, i) => { up[`r${i + 1}`] = { r, o: i + 1 }; });
    try { await once(() => db.update(R(`e${CUR_ED}`), up)); Object.assign(n, up); render(); } catch (e) { fail(e); }
  } else if ('hadd' in d) {
    const o = Math.max(0, ...Object.values(n).map(x => x.o || 0)) + 1, v = { r: '新職位', o };
    try { const r = await once(() => db.push(R(`e${CUR_ED}`), v)); n[r.key] = v; render(); const el = document.querySelector(`[data-rid="${r.key}"] .hr`); if (el) el.select(); } catch (e) { fail(e); }
  } else if (d.hdel) {
    const x = n[d.hdel]; if (!x || !confirm(`刪除「${x.r}」${x.t ? '和已寫的交接' : ''}？刪除後無法復原。`)) return;
    try { await once(() => db.remove(R(`e${CUR_ED}/${d.hdel}`))); delete n[d.hdel]; if (st.edit === d.hdel) st.edit = null; render(); } catch (e) { fail(e); }
  } else if (d.hedit) {
    if (st.edit && st.draft !== undefined && st.edit !== d.hedit && !confirm('目前的交接還沒儲存，確定換一個？')) return;
    st.edit = d.hedit; st.draft = undefined; st.base = (n[d.hedit] || {}).ts || 0; render();
    const el = $('.howrite'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if ('hclose' in d) {
    if (st.draft !== undefined && st.draft !== (n[st.edit] || {}).t && !confirm('還沒儲存，確定關閉？')) return;
    st.edit = null; st.draft = undefined; render();
  } else if ('hsave' in d) {
    const x = n[st.edit]; if (!x) return;
    const v = (st.draft !== undefined ? st.draft : x.t || TEMPLATE).trim();
    try {
      // 同一個職位可能有人用別的裝置也在寫：儲存前看資料庫是不是被改過
      const now = (await once(() => db.get(R(`e${CUR_ED}/${st.edit}/ts`)))).val() || 0;
      if (now && now !== st.base && !confirm(`這份交接在 ${md(now)} ${new Date(now).toTimeString().slice(0, 5)} 被其他裝置更新過，儲存會蓋掉對方的內容。確定儲存？`)) return;
      const ts = Date.now();
      await once(() => db.update(R(`e${CUR_ED}/${st.edit}`), { t: v || null, ts: v ? ts : null }));
      x.t = v || undefined; x.ts = v ? ts : undefined; st.base = x.ts || 0; st.draft = undefined; toast('已儲存'); render();
    } catch (e) { fail(e); }
  } else if (d.hved) { st.ved = Number(d.hved); st.vi = 0; render(); }
  else if (d.hvi) { st.vi = Number(d.hvi); render(); }
});
window.addEventListener('beforeunload', ev => { if (st.edit && st.draft !== undefined && st.draft !== (node()[st.edit] || {}).t) { ev.preventDefault(); ev.returnValue = ''; } });
