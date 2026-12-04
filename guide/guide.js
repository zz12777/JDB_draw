// 系統功能總覽與注意事項：只有管理員能看。內容（文字與截圖）存在資料庫 guide，不放進程式庫，
// 因為裡面有工作人員姓名、裁判連結等內部資訊。管理員上傳整理好的 zip（.md 加 img 資料夾）即可更新。
import { FIREBASE, ADMINS } from '../live/js/config.js';
import { esc, icon, toast, sysNav } from '../live/js/ui.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const $ = s => document.querySelector(s);
const key = email => String(email || '').toLowerCase().replace(/\./g, ',');
const base = new URL('../', import.meta.url).href;
// 章節標題對應的頁面，標題旁放開啟按鈕
const PAGES = [['抽籤系統', 'draw/'], ['大會台', 'live/desk.html'], ['簽到處', 'live/checkin.html'], ['裁判紀錄區', 'live/ref.html'], ['即時賽程', 'live/'], ['線上點單', 'live/lineup.html'], ['首頁', '']];
const st = { ready: false, user: null, admin: false, data: null, loaded: false, error: '', busy: '' };

const [{ initializeApp }, db, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-database.js`), import(`${SDK}firebase-auth.js`)]);
const app = initializeApp(FIREBASE);
const database = db.getDatabase(app);
const auth = au.getAuth(app);
// 只在讀寫時連線，讀完就斷開，開著這頁不佔資料庫同時連線名額
const once = async fn => { db.goOnline(database); try { return await fn(); } finally { db.goOffline(database); } };
db.goOffline(database);

au.onAuthStateChanged(auth, async user => {
  st.ready = true; st.user = user ? user.email : null; st.admin = !!user && ADMINS.includes(user.email); st.data = null; st.loaded = false; st.error = '';
  if (user && !st.admin) {
    try { const v = (await once(() => db.get(db.ref(database, `admins/${key(user.email)}`)))).val(); st.admin = !!v && v.until > Date.now(); } catch (e) { /* 沒有權限 */ }
  }
  render();
  if (st.admin) load();
});

async function load() {
  try { st.data = (await once(() => db.get(db.ref(database, 'guide')))).val(); }
  catch (e) { st.error = /permission/i.test(e.message) ? '無法讀取：資料庫規則尚未更新。' : `讀取失敗：${e.message}`; }
  st.loaded = true; render();
}

const fmt = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const imgKey = n => n.replace(/^.*\//, '').replace(/[.#$/[\]]/g, '_');

function render() {
  $('#top').innerHTML = `<img src="${base}live/img/logo.png" alt="" data-brand><div><h1>交大盃</h1><div class="sub">功能總覽</div></div><span class="spacer"></span>
    <div class="top-actions">${st.admin ? sysNav('guide', base) : ''}${st.user ? `<div class="top-group"><a href="#" data-signout title="${esc(st.user)}">登出</a></div>` : ''}</div>`;
  if (!st.ready) return;
  if (!st.admin) {
    $('#main').innerHTML = `<div class="login"><img src="${base}live/img/logo.png" alt="" data-brand><h2>功能總覽</h2>
      ${st.user ? `<p style="color:var(--red)">${esc(st.user)} 沒有管理員權限，或權限已到期。</p><button class="btn ghost" data-signout>改用其他帳號</button>`
        : '<p>僅限管理員登入</p><button class="btn" data-signin>以 Google 帳號登入</button>'}</div>`;
    return;
  }
  const d = st.data;
  const bar = `<div class="row gbar"><span class="small muted">${d && d.at ? `${fmt(d.at)} 更新` : ''}</span><span class="spacer"></span>
    ${st.busy ? `<span class="small muted">${esc(st.busy)}</span>` : `<label class="btn ghost sm" title="上傳 zip 或 md">${icon('upload')}更新內容<input type="file" accept=".zip,.md" hidden id="gf"></label>`}</div>`;
  if (!st.loaded) { $('#main').innerHTML = `${bar}<div class="panel"><p class="muted">讀取中。</p></div>`; return; }
  if (st.error) { $('#main').innerHTML = `${bar}<div class="panel"><p style="color:var(--red)">${esc(st.error)}</p></div>`; return; }
  if (!d || !d.md) { $('#main').innerHTML = `${bar}<div class="panel"><p class="muted">尚未上傳內容。</p></div>`; return; }
  $('#main').innerHTML = `${bar}<div class="gwrap"><nav class="gtoc panel" id="toc"></nav><article class="panel gdoc" id="doc"></article></div>`;
  draw(d);
}

/** 文字轉成網頁：截圖換成資料庫裡的圖、網址變成連結、章節標題旁放開啟頁面的按鈕、左側目錄 */
function draw(d) {
  const imgs = d.img || {};
  const renderer = new marked.Renderer();
  renderer.html = t => esc(typeof t === 'string' ? t : t.text || '');
  renderer.image = (href, title, text) => { const h = typeof href === 'object' ? href : { href, title, text }; const src = imgs[imgKey(h.href || '')]; return src ? `<img src="${src}" alt="${esc(h.text || '')}" loading="lazy">` : ''; };
  const doc = $('#doc');
  doc.innerHTML = marked.parse(d.md, { renderer, gfm: true });
  // 網址變成連結
  const walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (/nctu-ttc\.tw|https?:\/\//.test(walker.currentNode.nodeValue) && !walker.currentNode.parentElement.closest('a')) nodes.push(walker.currentNode);
  nodes.forEach(n => {
    const span = document.createElement('span');
    span.innerHTML = esc(n.nodeValue).replace(/(https?:\/\/[^\s)）」，、]+|nctu-ttc\.tw[\w./?=&#-]*)/g, u => `<a href="${u.startsWith('http') ? u : `https://${u}`}" target="_blank" rel="noopener">${u}</a>`);
    n.replaceWith(...span.childNodes);
  });
  doc.querySelectorAll('a[href^="http"]').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
  // 章節與目錄
  // 大章（h2）與小節（h3）都編上錨點；對應到某個頁面的標題旁放開啟按鈕
  const hs = [...doc.querySelectorAll('h2, h3')];
  hs.forEach((h, i) => {
    h.id = `s${i + 1}`;
    const name = h.textContent.replace(/^[一二三四五六七八九十]+、/, '').trim();
    const pg = PAGES.find(([t]) => name.startsWith(t));
    if (pg) h.insertAdjacentHTML('beforeend', ` <a class="btn ghost sm gopen" href="${base}${pg[1]}" target="_blank" rel="noopener" title="開啟${esc(pg[0])}">${icon('external')}</a>`);
  });
  const label = h => esc(h.childNodes[0].textContent.trim());
  const items = [];
  hs.forEach(h => { if (h.tagName === 'H2') items.push({ h, sub: [] }); else if (items.length) items[items.length - 1].sub.push(h); });
  $('#toc').innerHTML = `<details${innerWidth > 800 ? ' open' : ''}><summary><b>目錄</b></summary><ul>${items.map(x => `<li><a href="#${x.h.id}">${label(x.h)}</a>${x.sub.length ? `<ul>${x.sub.map(h => `<li><a href="#${h.id}">${label(h)}</a></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul></details>`;
  if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
}

// ---------------- 更新內容 ----------------
/** 截圖縮成最寬 1400 像素的 webp，減少資料庫用量 */
async function shrink(blob) {
  const bmp = await createImageBitmap(blob);
  const w = Math.min(1400, bmp.width), h = Math.round(bmp.height * w / bmp.width);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  return c.toDataURL('image/webp', 0.8);
}
async function upload(file) {
  try {
    if (/\.md$/i.test(file.name)) {
      st.busy = '上傳中';  render();
      const text = await file.text();
      await once(() => db.update(db.ref(database, 'guide'), { md: text, at: db.serverTimestamp(), by: st.user }));
    } else {
      st.busy = '讀取 zip'; render();
      const zip = await JSZip.loadAsync(file);
      const files = Object.values(zip.files).filter(f => !f.dir && !/(^|\/)(__MACOSX|\.)/.test(f.name));
      const md = files.find(f => /\.md$/i.test(f.name));
      if (!md) throw new Error('zip 裡沒有 .md 檔');
      const img = {};
      const pics = files.filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f.name));
      for (let i = 0; i < pics.length; i++) { st.busy = `處理截圖 ${i + 1}/${pics.length}`; render(); img[imgKey(pics[i].name)] = await shrink(await pics[i].async('blob')); }
      st.busy = '上傳中'; render();
      const text = await md.async('string');
      await once(() => db.set(db.ref(database, 'guide'), { md: text, img, at: db.serverTimestamp(), by: st.user }));
    }
    st.busy = ''; toast('已更新'); await load();
  } catch (e) { st.busy = ''; render(); toast(`更新失敗：${/permission/i.test(e.message) ? '資料庫規則尚未更新' : e.message}`); }
}

document.addEventListener('change', ev => { if (ev.target.id === 'gf' && ev.target.files[0]) upload(ev.target.files[0]); });
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-signin],[data-signout]'); if (!t) return;
  ev.preventDefault();
  if ('signin' in t.dataset) au.signInWithPopup(auth, new au.GoogleAuthProvider()).catch(err => toast(`登入失敗：${err.message}`));
  else au.signOut(auth);
});
