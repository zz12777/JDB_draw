// 交大盃籌辦首頁：只有管理員能看。管理員為兩個交大盃信箱，以及由它們加入、尚未到期的帳號。
import { moveOld } from '../live/js/privkeys.js';
import { FIREBASE, ADMINS, ROOT, CUR_ED, REG_ROOT, ARCHIVED } from '../live/js/config.js';
import { toCn } from '../js/util.js';
import { esc, icon, toast, sysNav, staffHead } from '../live/js/ui.js';
import { mergeHistory } from '../live/js/history.js';
import { newsInit, newsPanel, newsClick, newsToggle, newsInput, newsFile } from './news.js';
import { siteInit, sitePanel, trafficPanel, siteToggle, siteClick, siteInput } from './siteadmin.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const $ = s => document.querySelector(s);
const key = email => String(email || '').toLowerCase().replace(/\./g, ',');
// 網站根目錄（不論本頁放在哪一層）
const base = new URL('../', import.meta.url).href;
const URLS = {
  draw: `${base}draw/`,
  desk: `${base}live/desk.html`,
  ref: `${base}live/ref.html`,
  checkin: `${base}live/checkin.html`,
  pub: `${base}live/`,
  lineup: `${base}live/lineup.html`,
};
const st = { ready: false, user: null, base: false, admin: false, until: null, list: {}, error: '' };

const [{ initializeApp }, db, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-database.js`), import(`${SDK}firebase-auth.js`)]);
const app = initializeApp(FIREBASE);
const database = db.getDatabase(app);
const auth = au.getAuth(app);
let off = null;

au.onAuthStateChanged(auth, async user => {
  st.ready = true; st.user = user ? user.email : null; st.error = '';
  st.base = !!user && ADMINS.includes(user.email);
  st.admin = st.base; st.until = null;
  if (off) { off(); off = null; }
  if (user && !st.base) {
    // 有期限的管理員只查一次就斷線，不佔資料庫同時連線名額
    try { db.goOnline(database); const v = (await db.get(db.ref(database, `admins/${key(user.email)}`))).val(); if (v && v.until > Date.now()) { st.admin = true; st.until = v.until; } } catch (e) { /* 沒有權限 */ } finally { db.goOffline(database); }
  }
  if (st.base) db.goOnline(database);
  if (st.admin) loadMsgs();
  if (st.base) moveNames().catch(err => toast(`裁判姓名移轉失敗：${/permission/i.test(err.message) ? '資料庫規則尚未更新' : err.message}`));
  if (st.base) off = db.onValue(db.ref(database, 'admins'), s => { st.list = s.val() || {}; render(); }, err => { st.error = /permission/i.test(err.message) ? '無法讀取管理員名單：資料庫規則尚未更新。請把 live/database.rules.json 的內容貼到 Firebase 的 Realtime Database 規則並發布。' : err.message; render(); });
  render();
});

const fmtDate = ts => { const d = new Date(ts); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
/** 連結卡片；need：'admin' 要管理員登入（鎖頭）、'pass' 要裁判密碼（鑰匙） */
const NEED = { admin: ['lock', '需管理員登入'], pass: ['key', '需裁判密碼'] };
const link = (title, url, qr, need) => `<div class="lnk"><div><b>${title}${need ? `<span class="need" title="${NEED[need][1]}" aria-label="${NEED[need][1]}">${icon(NEED[need][0])}</span>` : ''}</b><code>${esc(url)}</code></div>
  <div class="row" style="gap:6px">${qr ? `<button class="btn ghost sm" data-qr="${esc(url)}">QR code</button>` : ''}<button class="btn ghost sm" data-copy="${esc(url)}" title="複製網址" aria-label="複製網址">${icon('copy')}</button><a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">開啟</a></div></div>`;

// 分頁：籌辦、官網、回饋、設定；記住上次停在哪個分頁
const ATABS = [['prep', '籌辦'], ['site', '官網'], ['msg', '回饋'], ['set', '設定']];
let atab = (() => { try { const v = localStorage.getItem('jdb-admin-tab'); return ATABS.some(([k]) => k === v) ? v : 'prep'; } catch (e) { return 'prep'; } })();
/** 回饋分頁的黃色數字：還沒回覆的問題與建議回報 */
const unread = () => (msg.fb || []).filter(x => !x.old && !((msg.meta || {})[x.id] || {}).r).length;
function render() {
  $('#top').innerHTML = `${staffHead('管理首頁', '', base)}<span class="spacer"></span>
    <div class="top-actions">${st.admin ? sysNav('home', base) : ''}${st.user ? `<div class="top-group"><a href="#" data-signout title="${esc(st.user)}">登出</a></div>` : ''}</div>`;
  if (!st.ready) return;
  if (!st.admin) {
    $('#main').innerHTML = `<div class="login"><img src="${base}live/img/logo.png?v=2" alt=""><h2>交大盃</h2>
      ${st.user ? `<p style="color:var(--red)">${esc(st.user)} 沒有管理員權限，或權限已到期。</p><button class="btn ghost" data-signout>改用其他帳號</button>`
        : '<p>僅限管理員登入</p><button class="btn" data-signin>以 Google 帳號登入</button>'}</div>`;
    return;
  }
  const tabs = ATABS.map(([k, t]) => `<button class="${atab === k ? 'on' : ''}" data-atab="${k}">${t}${k === 'msg' && unread() ? `<span class="tbadge">${unread()}</span>` : ''}</button>`).join('');
  let body = '';
  if (atab === 'prep') body = `
    <p class="legend small muted"><span>${icon('lock')}需管理員登入</span><span>${icon('key')}需裁判密碼</span></p>
    <div class="sys">
      <div class="panel wide"><span class="when">開放報名到截止</span><h2>報名</h2>
        <ul>
          <li>參賽隊伍以 Google 帳號線上報名、回報匯款</li>
          <li>管理員在報名管理看名額、候補遞補、繳費對帳</li>
          <li>截止後匯出名單給抽籤系統</li>
          <li>換屆時報名資料自動分開</li>
        </ul>
        <div class="links row2">${link('報名系統', base + 'reg/', true)}${link('報名管理', base + 'reg/admin.html', false, 'admin')}</div></div>
      <div class="panel"><span class="when">報名截止後到賽前</span><h2>賽前準備</h2>
        <ul>
          <li>匯入報名名單，整理各項目名單</li>
          <li>名單校正，統一校名寫法、檢查重複報名</li>
          <li>下載參賽名單 Word、重疊名單 Excel</li>
          <li>籤表規劃</li>
          <li>抽籤，同校盡量分開</li>
          <li>下載完成籤表 Excel，自動檢查同校相遇</li>
          <li>產生點單 Word 與 PDF</li>
          <li>估算並下載賽程時間表 Excel</li>
          <li>猛將資料庫可查詢歷屆名次</li>
          <li>文件：QR code、生僻字表、小紙條、繳費證明、簽到表</li>
          <li>場佈地圖：立體場地、圍布與桌距</li>
          <li>場務管理：物品分配、教練借還提醒、給下一屆的備註</li>
          <li>交接：設定本屆幹部，幹部撰寫交接，查看歷屆交接</li>
        </ul>
        <p class="small muted">抽籤系統資料只存在使用中的電腦，換電腦前請先在系統內儲存專案檔。</p>
        <div class="links">${link('抽籤系統', URLS.draw, false, 'admin')}${link('文件', base + 'docs/', false, 'admin')}${link('場佈地圖', base + 'venue/')}${link('場務管理', base + 'venue/manage.html', false, 'admin')}${link('交接', base + 'handover/', false, 'admin')}</div></div>

      <div class="panel"><span class="when">比賽當日</span><h2>當日賽務系統</h2>
        <ul>
          <li>匯入最終籤表、參賽名單、賽程時間表</li>
          <li>輪次表產生，記錄前輪是否完賽、點單收發情形</li>
          <li>輸入桌次即記錄開打時間並產生廣播稿</li>
          <li>依紙本點單登錄排點</li>
          <li>裁判以手機記錄每局比分、回報未到</li>
          <li>大會核對後確認成績與排名</li>
          <li>包含球桌情形、決賽抽籤、可擔任裁判名單與次數</li>
          <li>成績公告，賽後成績鎖定</li>
          <li>賽程：大會台按公開後參賽者才看得到籤表、時間表、秩序冊；比賽當天即時桌況/廣播、成績公告</li>
          <li>線上點單：各隊聯絡人登入填寫，分配桌次時帶入排點</li>
        </ul>
        <p class="small muted">資料存在雲端資料庫，多台電腦與手機即時同步。大會台與簽到處需以管理員帳號登入；線上點單由各隊聯絡人信箱登入。</p>
        <div class="links"><div class="lgrp">工作人員</div>${link('大會台', URLS.desk, false, 'admin')}${link('裁判紀錄區', URLS.ref, false, 'pass')}${link('簽到處', URLS.checkin, false, 'admin')}${link('失物招領管理', base + 'lost/admin.html', false, 'admin')}
          <div class="lgrp">給參賽者</div>${link('賽程', URLS.pub, true)}${link('線上點單', URLS.lineup, true)}</div></div>
    </div>

    <div class="panel"><h2>流程</h2><div class="flow">
      <div><b>報名</b><span>報名系統線上報名、回報匯款，報名管理對帳與候補遞補，截止後匯出名單</span></div>
      <div><b>名單與抽籤</b><span>抽籤系統完成名單校正、規劃與抽籤</span></div>
      <div><b>賽前準備</b><span>籤表、點單、時間表、參賽名單；文件列印；場務分配物品，場佈依場佈地圖</span></div>
      <div><b>比賽當日</b><span>大會台匯入資料後分配桌次，裁判手機記分，賽程頁即時同步</span></div>
      <div><b>賽後</b><span>公布成績並鎖定，更新猛將資料庫，總召提醒幹部寫交接；隔年三月封存換屆</span></div>
    </div></div>

    <div class="panel"><h2>相關資源</h2><div class="res">
      <a href="${base}" target="_blank" rel="noopener"><b>交大盃官網</b><span>公告、報名、賽程、歷屆成績</span></a>
      <a href="https://drive.google.com/drive/folders/0B_KMKWo0zKnPVE1VeHpnc1ZBM1E?resourcekey=0-P_QbL-eiKH57OAcQ0aN30Q&amp;usp=sharing" target="_blank" rel="noopener"><b>歷屆交大盃雲端資料夾</b><span>請用女桌或交大盃信箱帳號開啟</span></a>
      <a href="${base}guide/"><b>系統功能總覽與注意事項</b><span>各頁面功能、當日流程與注意事項</span></a>
      <a href="https://docs.google.com/spreadsheets/d/1oXrar8-PJ2dkPQxfqPcpRjuZymbHljeCh486AXuX5Cc/edit?usp=sharing" target="_blank" rel="noopener"><b>猛將資料庫試算表</b><span>歷屆名次，請用女桌或交大盃信箱開啟編輯</span></a>
      <a href="https://docs.google.com/presentation/d/1aShjDmIyPohnXjChnB2U_LsyDY85MJUb/edit?usp=sharing&amp;ouid=101657985704309911789&amp;rtpof=true&amp;sd=true" target="_blank" rel="noopener"><b>團體賽互咬計算簡報</b><span>預賽同勝場的名次算法</span></a>
      <a href="https://console.firebase.google.com/project/nctu-ttc/overview" target="_blank" rel="noopener"><b>Firebase 主控台</b><span>當日系統的資料庫與登入設定</span></a>
      <a href="https://github.com/nctu-ttc/nctu-cup" target="_blank" rel="noopener"><b>程式碼</b><span>GitHub 上的官網與賽事系統</span></a>
    </div></div>

`;
  else if (atab === 'site') body = `<div class="row" style="margin:0 0 12px"><a class="btn ghost sm" href="${base}" target="_blank" rel="noopener">看官網</a></div>${sitePanel()}${newsPanel()}${trafficPanel()}`;
  else if (atab === 'msg') body = `${msgPanel()}${contactPanel()}`;
  else body = `${st.until ? `<p class="small muted">你的管理員權限到 ${fmtDate(st.until)} 為止。</p>` : ''}
    <div class="panel"><div class="row"><h2 style="margin:0">賽程 QR code</h2><span class="spacer"></span><button class="btn ghost sm" data-qr="${esc(URLS.pub)}">產生</button></div></div>
    ${st.base ? adminPanel() + archPanel() : ''}`;
  $('#main').innerHTML = `<nav class="tabs atabs">${tabs}</nav>${body}`;
}

// ---------------- 問題與建議回報、聯繫我們 ----------------
/** 刪除前跳出確認視窗，顯示要刪的內容 */
function askDel(title, text) {
  return new Promise(res => {
    const h = document.createElement('div');
    h.innerHTML = `<div class="modal-bg"><div class="modal" style="width:min(440px,100%)"><h2>${esc(title)}</h2>
      ${text ? `<p style="white-space:pre-wrap;background:#f4f6fa;border-radius:6px;padding:8px 10px;margin:8px 0">${esc(text)}</p>` : ''}
      <p class="small" style="color:var(--red);margin:0 0 12px">刪除後無法復原。</p>
      <div class="row"><span class="spacer"></span><button class="btn ghost" data-dno>取消</button><button class="btn danger-solid" data-dyes>${icon('trash')}刪除</button></div></div></div>`;
    document.body.appendChild(h);
    const done = v => { h.remove(); res(v); };
    h.addEventListener('click', ev => { if (ev.target.closest('[data-dyes]')) done(true); else if (ev.target.closest('[data-dno]') || ev.target.classList.contains('modal-bg')) done(false); });
  });
}
// 即時賽程、線上點單送來的回饋（feedback；第十三屆以前的在 t13/feedback）與聯繫我們（contact）。
// 回覆與勾選公開存在 fbmeta，公開的另存一份到 fbpub，給即時賽程的「問題與建議回報」視窗顯示。
const msg = { fb: null, meta: {}, ct: null, ctOpen: false, fbOpen: false, admOpen: false };
const phead = (k, title, open) => `<div class="row phead" data-popen="${k}" role="button" tabindex="0" aria-expanded="${open}"><h2 style="margin:0">${title}</h2><span class="spacer"></span>${icon(open ? 'chevup' : 'chevdown')}</div>`;
/** 有期限的管理員讀寫完就斷線，不佔資料庫同時連線名額 */
async function once(fn) {
  if (!st.base) db.goOnline(database);
  try { return await fn(); } finally { if (!st.base) db.goOffline(database); }
}
const val = p => db.get(db.ref(database, p)).then(x => x.val() || {}).catch(() => ({}));
async function loadMsgs() {
  const [fb, old, meta, ct] = await once(() => Promise.all([val('feedback'), val('t13/feedback'), val('fbmeta'), val('contact')]));
  msg.fb = [...Object.entries(fb).map(([id, x]) => ({ id, ...x })), ...Object.entries(old).map(([id, x]) => ({ id, old: true, ...x }))].sort((a, b) => b.ts - a.ts);
  msg.meta = meta; msg.ct = Object.entries(ct).map(([id, x]) => ({ id, ...x })).sort((a, b) => b.ts - a.ts);
  render();
}
const fmtDT = t => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function msgPanel() {
  if (!msg.fb) return '<div class="panel"><h2>問題與建議回報</h2><p class="small muted">讀取中</p></div>';
  const head = phead('fbOpen', `問題與建議回報（${msg.fb.length}）`, msg.fbOpen);
  if (!msg.fbOpen) return `<div class="panel">${head}</div>`;
  return `<div class="panel">${head}
    ${msg.fb.length ? msg.fb.map(x => { const m = msg.meta[x.id] || {};
      return `<div class="fbi"><div class="row"><span class="small muted">${fmtDT(x.ts)}</span><span class="spacer"></span>
        <label class="small"><input type="checkbox" data-fbpub="${esc(x.id)}" ${m.pub ? 'checked' : ''}>公開</label>
        <button class="btn ghost sm" data-fbdel="${esc(x.id)}" title="刪除" aria-label="刪除">${icon('trash')}</button></div>
        <div class="fbt">${esc(x.t)}</div>
        <textarea rows="2" maxlength="500" data-fbr="${esc(x.id)}" placeholder="回覆">${esc(m.r || '')}</textarea></div>`; }).join('') : '<p class="small muted">還沒有回饋。</p>'}</div>`;
}
function contactPanel() {
  if (!msg.ct) return '';
  const head = phead('ctOpen', `聯繫我們（${msg.ct.length}）`, msg.ctOpen);
  if (!msg.ctOpen) return `<div class="panel">${head}</div>`;
  return `<div class="panel">${head}${msg.ct.length ? `<table class="list" style="margin-top:10px"><tbody>${msg.ct.map(x => `<tr><td class="small nowrap">${fmtDT(x.ts)}</td><td class="nowrap">${x.n ? `${esc(x.n)}<br>` : ''}<a class="small" href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=${encodeURIComponent(x.m)}" target="_blank" rel="noopener">${esc(x.m)}</a></td><td style="white-space:pre-wrap">${esc(x.d)}</td><td><button class="btn ghost sm" data-ctdel="${esc(x.id)}" title="刪除" aria-label="刪除">${icon('trash')}</button></td></tr>`).join('')}</tbody></table>` : '<p class="small muted">還沒有人留言。</p>'}</div>`;
}
/** 早期裁判姓名、場務負責人和公開資料放在一起，搬到只有管理員讀得到的位置；每屆只要搬一次 */
async function moveNames() {
  const KEY = 'jdb-moved-names'; let done = [];
  try { done = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { /* 當成還沒搬 */ }
  const get = q => db.get(db.ref(database, q)).then(x => x.val()), put = up => db.update(db.ref(database), up);
  let n = 0;
  for (const root of [...new Set([ROOT, ...ARCHIVED.map(e => `t${e}`)])].filter(x => !done.includes(x))) {
    const [m, rf, lock] = await Promise.all([get(`${root}/pub/m`), get(`${root}/rf`), get(`${root}/lock`)]);
    const up = moveOld(root, m, rf);
    if (up) {
      // 成績鎖定時不能寫入：暫時解除，搬完馬上鎖回去
      if (lock) await put({ [`${root}/lock`]: false });
      try { await put(up); } finally { if (lock) await put({ [`${root}/lock`]: true }); }
      n++;
    }
    done.push(root);
  }
  if (!done.includes('venue')) {
    const up = {};
    Object.entries((await get('venue/items')) || {}).forEach(([id, x]) => { if (x && x.who) { up[`venue/items/${id}/who`] = null; up[`venue/who/${id}`] = x.who; } });
    if (Object.keys(up).length) { await put(up); n++; }
    done.push('venue');
  }
  try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) { /* 下次再檢查一次 */ }
  if (n) toast('裁判姓名與場務負責人已改為只有管理員看得到');
}
/** 存回覆與公開：fbmeta 給管理員，fbpub 給大家看 */
async function saveFb(id) {
  const x = msg.fb.find(f => f.id === id); if (!x) return;
  const pub = !!(document.querySelector(`[data-fbpub="${CSS.escape(id)}"]`) || {}).checked;
  const r = ((document.querySelector(`[data-fbr="${CSS.escape(id)}"]`) || {}).value || '').trim().slice(0, 500);
  msg.meta[id] = { pub, ...(r ? { r } : {}) };
  try {
    await once(() => db.update(db.ref(database), { [`fbmeta/${id}`]: msg.meta[id], [`fbpub/${id}`]: pub ? { t: x.t, ts: x.ts, ...(r ? { r } : {}) } : null }));
    toast(pub ? '已存，賽程頁看得到' : '已存');
  } catch (err) { toast(/permission/i.test(err.message) ? '儲存失敗：資料庫規則尚未更新' : `儲存失敗：${err.message}`); }
}

function adminPanel() {
  const rows = Object.entries(st.list).sort((a, b) => a[1].until - b[1].until);
  const def = new Date(Date.now() + 30 * 864e5);
  const iso = `${def.getFullYear()}-${String(def.getMonth() + 1).padStart(2, '0')}-${String(def.getDate()).padStart(2, '0')}`;
  if (!msg.admOpen) return `<div class="panel adm">${phead('admOpen', '管理員', false)}</div>`;
  return `<div class="panel adm">${phead('admOpen', '管理員', true)}
    <p class="small muted">管理員可以登入本頁、大會台、簽到處頁面。</p>
    <div class="row" style="margin-bottom:12px"><input type="email" id="ne" placeholder="Google 帳號信箱"><input type="text" id="nn" placeholder="暱稱（選填）" style="width:140px"><label class="small">到期日 <input type="date" id="nd" value="${iso}"></label><button class="btn" data-add>加入</button></div>
    ${st.error ? `<p class="small" style="color:var(--red)">${esc(st.error)}</p>` : ''}
    <table class="list"><thead><tr><th>信箱</th><th>暱稱</th><th>到期日</th><th>加入者</th><th></th></tr></thead><tbody>
      ${ADMINS.map(e => `<tr><td>${esc(e)}</td><td class="small muted">${e === 'nctugtt@gmail.com' ? '女桌' : e === 'nctuttc@gmail.com' ? '交大盃' : ''}</td><td class="exp">常設</td><td></td><td></td></tr>`).join('')}
      ${rows.map(([k, v]) => { const over = v.until <= Date.now();
        return `<tr><td>${esc(v.email)}</td><td><input type="text" data-nick="${esc(k)}" value="${esc(v.name || '')}" placeholder="暱稱" style="width:110px"></td><td class="exp ${over ? 'over' : ''}">${fmtDate(v.until)}${over ? '（已到期）' : ''}</td><td class="small muted">${esc(v.by || '')}</td>
          <td class="nowrap" style="text-align:right"><button class="btn ghost sm" data-extend="${esc(k)}">延長 30 天</button> <button class="btn ghost sm danger" data-remove="${esc(k)}">移除</button></td></tr>`; }).join('')}
    </tbody></table></div>`;
}

// ---------------- 封存與換屆 ----------------
// 成績鎖定後才能按：下載整屆備份 → 文件頁設定帶到下一屆 → 清除個資 → 資料庫 cur 換到下一屆。
// 賽程、成績、籤表留在原位置唯讀，即時賽程網址加 ?ed=13 還看得到；失物招領、回報、歷屆名次不動。
const CLEAR = ['sign', 'checkin', 'teamacl', 'myteams', 'refauth', 'reftry', 'online'];
const arch = { open: false, lock: null, busy: false, step: '' };
const edName = n => `第${toCn(n)}屆`;
newsInit({ db, database, once, render, toast, icon, esc, askDel, base, mergeHistory, edName });
siteInit({ db, database, once, render, toast, icon, esc, base, askDel });
async function loadLock() {
  const v = await once(() => db.get(db.ref(database, `${ROOT}/lock`)).then(x => x.val()).catch(() => null));
  arch.lock = v === true; render();
}
function archPanel() {
  const head = phead('archOpen', '封存與換屆', !!msg.archOpen);
  if (!msg.archOpen) return `<div class="panel">${head}</div>`;
  if (arch.lock === null && !arch.busy) { arch.lock = false; loadLock(); }
  const n = CUR_ED;
  return `<div class="panel">${head}
    <p style="margin:8px 0 4px">目前：<b>${edName(n)}</b>　報名系統：${edName(Number(REG_ROOT.slice(1)))}${ARCHIVED.length ? `　已封存：${ARCHIVED.map(edName).join('、')}` : ''}</p>
    <ol class="small" style="margin:6px 0 10px;padding-left:20px;line-height:1.8">
      <li>下載${edName(n)}完整備份到電腦</li>
      <li>文件頁的設定帶到${edName(n + 1)}</li>
      <li>清除裁判簽名、報到紀錄、線上點單信箱、裁判登入紀錄、場務負責人與勾選</li>
      <li>賽程、大會台、線上點單換成${edName(n + 1)}</li></ol>
    <div class="row"><button class="btn danger-solid" data-arch ${arch.lock && !arch.busy ? '' : 'disabled'}>${icon('lock')}封存${edName(n)}</button>
      <span class="small muted">建議賽後隔年三月進行</span></div>
    ${arch.lock ? '' : `<p class="small" style="color:var(--red);margin:8px 0 0">大會台「成績鎖定」後才能封存。</p>`}
    ${arch.step ? `<p class="small" style="margin:8px 0 0">${esc(arch.step)}</p>` : ''}</div>`;
}
/** 確認視窗：要輸入「封存」才能按 */
function askArch(n) {
  return new Promise(res => {
    const h = document.createElement('div');
    h.innerHTML = `<div class="modal-bg"><div class="modal" style="width:min(460px,100%)"><h2>封存${edName(n)}？</h2>
      <p style="margin:8px 0">會先下載備份檔，請存到交大盃雲端硬碟。清除的個資無法從網站復原，只能從備份檔找回。</p>
      <label class="small">輸入「封存」確認 <input id="archok" autocomplete="off" style="width:100%;margin-top:4px"></label>
      <div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn ghost" data-ano>取消</button><button class="btn danger-solid" data-ayes disabled>${icon('lock')}封存</button></div></div></div>`;
    document.body.appendChild(h);
    const done = v => { h.remove(); res(v); };
    h.querySelector('#archok').addEventListener('input', ev => { h.querySelector('[data-ayes]').disabled = ev.target.value.trim() !== '封存'; });
    h.addEventListener('click', ev => { if (ev.target.closest('[data-ayes]')) done(true); else if (ev.target.closest('[data-ano]') || ev.target.classList.contains('modal-bg')) done(false); });
    h.querySelector('#archok').focus();
  });
}
async function runArch() {
  const n = CUR_ED, from = `t${n}`, to = `t${n + 1}`;
  if (!(await askArch(n))) return;
  arch.busy = true;
  const step = t => { arch.step = t; render(); };
  try {
    step('下載備份中');
    const all = await once(() => db.get(db.ref(database, from)).then(x => x.val()));
    if (!all) throw new Error('讀不到資料');
    const d = new Date(), ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ root: from, at: d.toISOString(), data: all }, null, 1)], { type: 'application/json' }));
    a.download = `交大盃${edName(n)}_封存_${ymd}.json`; document.body.appendChild(a); a.click(); a.remove();
    step('清除個資與換屆中');
    const up = {};
    CLEAR.forEach(k => { up[`${from}/${k}`] = null; });
    if (all.desk && all.desk.docs) up[`${to}/desk/docs`] = all.desk.docs;
    // 場務管理：負責人與打勾清掉，項目、時間、備註留給下一屆
    const vit = await once(() => db.get(db.ref(database, 'venue/items')).then(x => x.val() || {}).catch(() => ({})));
    Object.keys(vit).forEach(id => ['rem1', 'rem2', 'done', 'due'].forEach(f => { up[`venue/items/${id}/${f}`] = null; }));
    up['venue/who'] = null;
    await once(() => db.update(db.ref(database), up));
    const curNow = await once(() => db.get(db.ref(database, 'cur')).then(x => x.val() || {}));
    const next = { live: to, reg: `r${n + 1}`, arch: { ...(curNow.arch || {}), [n]: Date.now() } };
    await once(() => db.set(db.ref(database, 'cur'), next));
    try { localStorage.setItem('jdb-cur', JSON.stringify(next)); } catch (e) { /* 無法暫存 */ }
    step(`完成，已換到${edName(n + 1)}`); toast(`已封存${edName(n)}`);
    setTimeout(() => location.reload(), 1500);
  } catch (err) {
    arch.busy = false; step(`封存失敗：${/permission/i.test(err.message) ? '資料庫規則尚未更新' : err.message}`);
  }
}

document.addEventListener('input', ev => {
  if (newsInput(ev.target)) return;
  if (siteInput(ev.target)) return;
});
document.addEventListener('change', async ev => {
  if (await newsFile(ev.target)) return;
  if (ev.target.dataset && (ev.target.dataset.fbpub || ev.target.dataset.fbr)) { saveFb(ev.target.dataset.fbpub || ev.target.dataset.fbr); return; }
  if (ev.target.dataset && ev.target.dataset.nick) {
    try { await db.update(db.ref(database, `admins/${ev.target.dataset.nick}`), { name: ev.target.value.trim().slice(0, 30) }); toast('已更新暱稱'); } catch (err) { toast(`更新失敗：${err.message}`); }
    return;
  }
});

// ---------------- 公開頁 QR code ----------------
function qrCanvas(url, size) {
  const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
  const n = qr.getModuleCount(), quiet = 4, cell = Math.floor(size / (n + quiet * 2));
  const c = document.createElement('canvas'); c.width = c.height = cell * (n + quiet * 2);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#14233b';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect((k + quiet) * cell, (r + quiet) * cell, cell, cell);
  return c;
}
function showQr(url) {
  let host = document.getElementById('vmodal');
  if (!host) { host = document.createElement('div'); host.id = 'vmodal'; document.body.appendChild(host); }
  if (!window.qrcode) { toast('QR code 元件載入失敗，請重新整理'); return; }
  const png = qrCanvas(url, 1024).toDataURL('image/png');
  host.innerHTML = `<div class="modal-bg"><div class="modal" style="width:min(420px,100%);text-align:center">
    <div class="row"><h2>即時賽程 QR code</h2><span class="spacer"></span><button class="btn ghost sm" data-qrclose aria-label="關閉" title="關閉">${icon('close')}</button></div>
    <img src="${png}" alt="" style="width:260px;height:260px;margin:12px auto 6px;display:block">
    <p class="small muted" style="word-break:break-all">${esc(url)}</p>
    <a class="btn" href="${png}" download="交大盃即時賽程QRcode.png">${icon('download')}下載圖片</a></div></div>`;
}

document.addEventListener('click', async ev => {
  const po = ev.target.closest('[data-popen]'); if (po) { const k = po.dataset.popen; msg[k] = !msg[k]; if (k === 'newsOpen') newsToggle(msg[k]); siteToggle(k, msg[k]); render(); return; }
  const t = ev.target.closest('button, a[data-signout]');
  if (!t) return;
  const d = t.dataset;
  if (await newsClick(t)) return;
  if (await siteClick(t)) return;
  if ('arch' in d) { runArch(); return; }
  if (d.atab) { atab = d.atab; try { localStorage.setItem('jdb-admin-tab', atab); } catch (e) { /* 無痕 */ } render(); scrollTo(0, 0); return; }
  if (d.qr) { showQr(d.qr); return; }
  if (d.fbdel) {
    const x = msg.fb.find(f => f.id === d.fbdel); if (!x || !(await askDel('刪除這則回報？', x.t))) return;
    try { await once(() => db.update(db.ref(database), { [`${x.old ? 't13/' : ''}feedback/${x.id}`]: null, [`fbmeta/${x.id}`]: null, [`fbpub/${x.id}`]: null })); msg.fb = msg.fb.filter(f => f !== x); render(); toast('已刪除'); }
    catch (err) { toast(x.old ? '刪除失敗：第十三屆成績鎖定中' : `刪除失敗：${err.message}`); }
    return;
  }
  if (d.ctdel) {
    const c = msg.ct.find(v => v.id === d.ctdel); if (!c || !(await askDel('刪除這則聯繫？', [c.n, c.m, c.d].filter(Boolean).join('\n')))) return;
    try { await once(() => db.remove(db.ref(database, `contact/${d.ctdel}`))); msg.ct = msg.ct.filter(c => c.id !== d.ctdel); render(); toast('已刪除'); } catch (err) { toast(`刪除失敗：${err.message}`); }
    return;
  }
  if ('qrclose' in d) { document.getElementById('vmodal').innerHTML = ''; return; }
  if ('signin' in d) au.signInWithPopup(auth, new au.GoogleAuthProvider()).catch(err => toast(`登入失敗：${err.message}`));
  else if ('signout' in d) { ev.preventDefault(); au.signOut(auth); }
  else if (d.copy) { try { await navigator.clipboard.writeText(d.copy); toast('已複製網址'); } catch (e) { toast('無法複製，請手動選取'); } }
  else if ('add' in d) {
    const email = $('#ne').value.trim().toLowerCase(), date = $('#nd').value, name = ($('#nn') || {}).value ? $('#nn').value.trim().slice(0, 30) : '';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('請輸入正確的信箱'); return; }
    if (ADMINS.includes(email)) { toast('這個帳號已經是常設管理員'); return; }
    if (!date) { toast('請選擇到期日'); return; }
    const until = new Date(`${date}T23:59:59`).getTime();
    if (until <= Date.now()) { toast('到期日要在今天之後'); return; }
    try { await db.set(db.ref(database, `admins/${key(email)}`), { email, until, by: st.user, at: Date.now(), ...(name ? { name } : {}) }); toast(`已加入 ${email}，到期日 ${fmtDate(until)}`); }
    catch (err) { toast(/permission/i.test(err.message) ? '加入失敗：資料庫規則尚未更新，請先發布新版規則' : `加入失敗：${err.message}`); }
  } else if (d.extend) {
    const v = st.list[d.extend]; const until = Math.max(v.until, Date.now()) + 30 * 864e5;
    try { await db.update(db.ref(database, `admins/${d.extend}`), { until }); toast(`已延長至 ${fmtDate(until)}`); } catch (err) { toast(`失敗：${err.message}`); }
  } else if (d.remove) {
    try { await db.remove(db.ref(database, `admins/${d.remove}`)); toast('已移除'); } catch (err) { toast(`失敗：${err.message}`); }
  }
});
render();
