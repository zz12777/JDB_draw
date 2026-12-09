// 文件頁：賽前要準備的文件一次在這裡列印
// 即時賽程 QR code 海報、生僻字表、空白球桌圖、場次與拆桌小紙條、決賽籤、領獎簽收表、繳費證明、裁判簽到表
import { esc, icon, toast } from './ui.js';
import { perCol } from './ui.js';
import { EVENT_ORDER, EVENT_FULL } from './model.js';
import { rareListOf, RARE } from './rare.js';

const base = new URL('../', import.meta.url).href; // live/
const site = new URL('../../', import.meta.url).href;
const CSS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&display=swap" rel="stylesheet">`;
const BASE_STYLE = `* { box-sizing: border-box; } body { margin: 0; font-family: 'Noto Sans TC', sans-serif; color: #14233b; background: #fff; } :root { --blue: #1e4b8f; --yellow: #f2c230; --line: #c9d3e3; }`;

/** 開新分頁並叫出列印（可另存 PDF） */
function openPrint(title, style, body) {
  const html = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>${esc(title)}</title>${CSS}<style>${BASE_STYLE}${style}</style></head><body>${body}
    <script>addEventListener('load', () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(() => print(), 300)));<\/script></body></html>`;
  window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank');
}

/** 列印檔名：黑白A4_1_第十三屆_獲獎隊伍簽收表_橫式（色彩、大小、張數、屆數、名稱） */
const fname = (s, color, size, n, name, land) => `${color}${size}_${n}_${s.edition || ''}_${name}${land ? '_橫式' : ''}`;
const fullTitle = s => String(s.annTitle || '').replace(/成績公告$/, '').trim() || `${s.edition || ''}${s.title || '交大盃'}`;

const loadScript = src => new Promise((ok, no) => { if ([...document.scripts].some(x => x.src === src)) return ok(); const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = () => no(new Error('載入失敗')); document.head.append(el); });

// ---------------- 畫面 ----------------
export function docsView(s, D, extra = {}) {
  const evs = EVENT_ORDER.filter(ev => D.events.some(e => e.name === ev));
  const c = cfg();
  const item = (ic, title, btn) => `<div class="docrow">${icon(ic)}<b>${title}</b><span class="spacer"></span>${btn}</div>`;
  const pr = k => `<button class="btn sm" data-doc="${k}">${icon('print')}列印</button>`;
  const hasLots = D.events.some(e => e.team && e.final && e.final.size);
  const list = `<div class="panel docs dlist"><h2>文件</h2>
    ${item('external', '即時賽程 QR code', pr('qr'))}
    ${item('speaker', '廣播用生僻字表', pr('rare'))}
    ${item('tables', '空白球桌圖', pr('blank'))}
    ${item('clipboard', '場次小紙條', `<select id="docev">${evs.map(ev => `<option value="${ev}">${ev}</option>`).join('')}<option value="">全部</option></select><button class="btn sm" data-doc="slips" ${evs.length ? '' : 'disabled'}>${icon('print')}列印</button>`)}
    ${item('link', '拆桌小紙條', pr('split'))}
    ${item('shuffle', '決賽籤', hasLots ? pr('lots') : '<span class="small muted">決賽籤表規劃好後產生</span>')}
    ${item('trophy', '領獎簽收表', pr('award'))}</div>`;
  // 繳費證明：依籤表算各單位的項目與金額；停車證、抬頭可以手動改，或由大會台資料帶入
  const units = extra.units || [];
  const on = units.filter(u => (c.rc[u.unit] || {}).on).length;
  // 只列要開繳費證明的單位；其他單位按「加入其他單位」才展開
  const shown = sec.rcAll ? units : units.filter(u => (c.rc[u.unit] || {}).on);
  const head = (k, title, sum, btns) => `<div class="row"><div class="row phead" data-docsec="${k}" role="button" tabindex="0" aria-expanded="${!!sec[k]}" style="flex:1;gap:8px"><h2 style="margin:0">${title}</h2><span class="small muted">${sum}</span>${icon(sec[k] ? 'chevup' : 'chevdown')}</div>${btns}</div>`;
  const rc = `<div class="panel docs">${head('rc', '繳費證明', `${on} 個單位`, `${extra.synced ? '' : `<button class="btn ghost sm" data-rcload>${icon('download')}登入並帶入大會台資料</button>`}<button class="btn sm" data-doc="rcpt" ${on ? '' : 'disabled'}>${icon('print')}列印 ${on} 張</button>`)}${sec.rc ? `
    <div class="row small" style="gap:10px;margin:8px 0;flex-wrap:wrap">${[['team', '團體'], ['single', '單打'], ['double', '雙打'], ['park', '停車證']].map(([k, l]) => `<label>${l} <input type="number" min="0" data-fee="${k}" value="${c.fee[k]}" style="width:70px"></label>`).join('')}
      <label style="flex:1;min-width:260px">活動名稱 <input data-rcname value="${esc(c.eventName || `${fullTitle(s)}全國大專校院桌球錦標賽`)}" style="width:100%"></label></div>
    <div class="small" style="margin:0 0 8px;padding:6px 10px;background:#fff6d6;border-left:4px solid var(--yellow);border-radius:6px">報名費依籤表計算，例外（男單只繳正取、退費等）請直接改「報名費」，列印前請核對</div>
    ${units.length ? `${shown.length ? `<div style="overflow-x:auto"><table class="list small"><thead><tr><th></th><th>單位</th><th>抬頭</th><th>項目</th><th>報名費</th><th>停車證</th><th>總金額</th></tr></thead><tbody>
      ${shown.map(u => { const r = c.rc[u.unit] || {}; return `<tr><td><input type="checkbox" data-rcon="${esc(u.unit)}" ${r.on ? 'checked' : ''}></td><td class="nowrap">${esc(u.unit)}</td><td><input data-rchead="${esc(u.unit)}" value="${esc(r.head || '')}" placeholder="${esc(u.unit)}" style="width:150px"></td>
        <td>${EVENT_ORDER.filter(ev => u.evs.has(ev)).map(ev => `${ev}${u.evs.get(ev) > 1 ? `×${u.evs.get(ev)}` : ''}`).join('、')}</td><td><input type="number" min="0" data-rcamt="${esc(u.unit)}" value="${r.amt != null && r.amt !== '' ? Number(r.amt) : ''}" placeholder="${u.amount}" class="${r.amt != null && r.amt !== '' ? 'chg' : ''}" style="width:76px"></td><td><input type="number" min="0" data-rcpark="${esc(u.unit)}" value="${Number(r.park) || 0}" style="width:56px"></td><td class="nowrap">${(r.amt != null && r.amt !== '' ? Number(r.amt) : u.amount) + (Number(r.park) || 0) * c.fee.park}</td></tr>`; }).join('')}</tbody></table></div>` : ''}
      <button class="btn ghost sm" data-rcall style="margin-top:8px">${icon(sec.rcAll ? 'chevup' : 'plus')}${sec.rcAll ? '只看要開的單位' : '加入其他單位'}</button>` : '<p class="small muted">尚未匯入籤表。</p>'}` : ''}</div>`;
  // 裁判簽到表：班次與名單
  const dn = (s.dates || []).length || 2;
  const ref = `<div class="panel docs">${head('ref', '裁判簽到表', `${c.refs.filter(r => r.name).length} 位`, `<button class="btn sm" data-doc="refsign" ${c.refs.some(r => r.name) ? '' : 'disabled'}>${icon('print')}列印</button>`)}${sec.ref ? `
    <h3>班次</h3><table class="list small"><thead><tr><th>日期</th><th>時段</th><th>每位</th><th></th></tr></thead><tbody>
      ${c.shifts.map((x, i) => `<tr><td><select data-shday="${i}">${Array.from({ length: dn }, (_, d) => `<option value="${d}" ${x.day === d ? 'selected' : ''}>${esc(dayText(s, d))}</option>`).join('')}</select></td><td><input data-sht="${i}" value="${esc(x.t)}" style="width:110px"></td><td><input type="number" min="0" data-shpay="${i}" value="${x.pay}" style="width:70px"> 元</td><td><button class="btn ghost sm px" data-shdel="${i}" aria-label="刪除" title="刪除">${icon('close')}</button></td></tr>`).join('')}
      <tr><td colspan="4"><button class="btn ghost sm" data-shadd>${icon('plus')}班次</button></td></tr></tbody></table>
    <h3>名單</h3><div class="pastebox"><textarea data-rfpaste rows="2" placeholder="王小明 李大華 陳一"></textarea><button class="btn sm" data-rfparse>解析</button></div>
    ${c.refs.length ? `<table class="list small"><thead><tr><th>系名</th><th>姓名</th>${c.shifts.map(x => `<th>${esc(dateShort(s, x.day))}<br><span class="muted">${esc(x.t)}</span></th>`).join('')}<th>電話</th><th></th></tr></thead><tbody>
      ${c.refs.map((r, i) => `<tr><td><input data-rfdept="${i}" value="${esc(r.dept || '')}" style="width:60px"></td><td><input data-rfname="${i}" value="${esc(r.name)}" style="width:90px"></td>${c.shifts.map((_, j) => `<td style="text-align:center"><input type="checkbox" data-rfon="${i}|${j}" ${(r.on || []).includes(j) ? 'checked' : ''}></td>`).join('')}<td><input data-rfphone="${i}" value="${esc(r.phone || '')}" inputmode="tel" style="width:110px"></td><td><button class="btn ghost sm px" data-rfdel="${i}" aria-label="刪除" title="刪除">${icon('close')}</button></td></tr>`).join('')}</tbody></table>` : ''}` : ''}</div>`;
  return list + rc + ref;
}

/** 文件頁的輸入框：改了就存到這台電腦；回傳 true 表示要重畫 */
export function docsInput(t) {
  const d = t.dataset, c = cfg(); let re = false;
  if (d.fee) { c.fee[d.fee] = Number(t.value) || 0; re = true; }
  else if (d.rcname != null) c.eventName = t.value;
  else if (d.rcon) { c.rc[d.rcon] = { ...(c.rc[d.rcon] || {}), on: t.checked }; re = true; }
  else if (d.rchead) c.rc[d.rchead] = { ...(c.rc[d.rchead] || {}), head: t.value.trim() };
  else if (d.rcpark) { c.rc[d.rcpark] = { ...(c.rc[d.rcpark] || {}), park: Number(t.value) || 0 }; re = true; }
  else if (d.rcamt) { c.rc[d.rcamt] = { ...(c.rc[d.rcamt] || {}), amt: t.value === '' ? null : Number(t.value) }; re = true; }
  else if (d.shday) c.shifts[d.shday].day = Number(t.value);
  else if (d.sht) c.shifts[d.sht].t = t.value;
  else if (d.shpay) c.shifts[d.shpay].pay = Number(t.value) || 0;
  else if (d.rfdept) c.refs[d.rfdept].dept = t.value;
  else if (d.rfname) c.refs[d.rfname].name = t.value.trim();
  else if (d.rfphone) c.refs[d.rfphone].phone = t.value.trim();
  else if (d.rfon) { const [i, j] = d.rfon.split('|').map(Number); const on = new Set(c.refs[i].on || []); if (t.checked) on.add(j); else on.delete(j); c.refs[i].on = [...on].sort(); }
  else return null;
  saveCfg(c); return re;
}
/** 文件頁的按鈕（不含列印）；回傳 true 表示有處理 */
export function docsAction(d) {
  if (d.docsec) { sec[d.docsec] = !sec[d.docsec]; return true; }
  if ('rcall' in d) { sec.rcAll = !sec.rcAll; return true; }
  const c = cfg();
  if ('shadd' in d) c.shifts.push({ day: 1, t: '', pay: 0 });
  else if (d.shdel) { const i = Number(d.shdel); c.shifts.splice(i, 1); c.refs.forEach(r => { r.on = (r.on || []).filter(j => j !== i).map(j => (j > i ? j - 1 : j)); }); }
  else if ('rfparse' in d) {
    const ta = document.querySelector('[data-rfpaste]'); const names = String((ta && ta.value) || '').split(/[\s\/／、，,;；|]+/).map(x => x.trim()).filter(Boolean);
    if (!names.length) { toast('沒有讀到姓名'); return true; }
    names.forEach(n => { if (!c.refs.some(r => r.name === n)) c.refs.push({ dept: '香山', name: n, on: c.shifts.map((_, j) => j) }); });
    toast(`加入 ${names.length} 位`);
  } else if (d.rfdel) c.refs.splice(Number(d.rfdel), 1);
  else return false;
  saveCfg(c); return true;
}
/** 大會台的停車證與收據帶入：要收據的單位打勾，抬頭、停車證張數一起帶入 */
export function applyDesk(units, parking, receipt, looseKey) {
  const c = cfg(), pk = new Map(Object.entries(parking || {}).map(([k, n]) => [looseKey(k), Number(n) || 0])), rk = new Map(Object.entries(receipt || {}).map(([k, x]) => [looseKey(k), x || {}]));
  let n = 0;
  units.forEach(u => {
    const k = looseKey(u.unit), r = rk.get(k), cur = c.rc[u.unit] || {};
    const head = r && r.note ? (String(r.note).match(/抬頭[:：]\s*([^\s；;　]+)/) || [])[1] || '' : '';
    c.rc[u.unit] = { ...cur, park: pk.get(k) ?? cur.park ?? 0, ...(r && r.need ? { on: true } : {}), ...(head ? { head } : {}) };
    if (r && r.need) n++;
  });
  saveCfg(c); return n;
}

// ---------------- 即時賽程 QR code：中間放交大盃 logo，旁邊印網址，避免被換成假的 ----------------
async function qrPoster(s) {
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js');
  const url = `${site}live/`;
  const q = window.qrcode(0, 'H'); q.addData(url); q.make();
  const n = q.getModuleCount(), cells = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) cells.push(`M${c} ${r}h1v1h-1z`);
  const L = n * 0.26, o = (n - L) / 2; // logo 佔中間約四分之一（容錯等級 H 可蓋住 30%）
  // 中間的圖和首頁一樣：有上傳新版視覺就用新圖
  let logo = `${base}img/logo.png`; try { const b = JSON.parse(localStorage.getItem('jdb-brand') || 'null'); if (b && b.logo) logo = b.logo; } catch (e) { /* 用預設圖 */ }
  const svg = `<svg viewBox="-4 -4 ${n + 8} ${n + 8}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${cells.join('')}" fill="#000"/>
    <rect x="${o - 0.8}" y="${o - 0.8}" width="${L + 1.6}" height="${L + 1.6}" rx="1.6" fill="#fff"/><image href="${logo}" x="${o}" y="${o}" width="${L}" height="${L}"/></svg>`;
  const shown = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  openPrint(fname(s, '黑白', 'A4', 1, '即時賽程QRcode'), `@page { size: A4 portrait; margin: 0; } .pg { width: 210mm; height: 297mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 18mm; }
    body { color: #000; } .ed { font-size: 24pt; font-weight: 700; } h1 { font-size: 72pt; margin: 2mm 0 10mm; letter-spacing: 8pt; line-height: 1.15; }
    .qr { width: 150mm; height: 150mm; border: 1.2mm solid #000; border-radius: 6mm; padding: 4mm; } .qr svg { width: 100%; height: 100%; }
    .url { margin-top: 8mm; font-size: 28pt; font-weight: 700; letter-spacing: 1pt; }`,
  `<div class="pg"><div class="ed">${esc(`${s.edition || ''}${s.title || '交大盃'}`)}</div><h1>即時賽程</h1><div class="qr">${svg}</div><div class="url">${esc(shown)}</div></div>`);
}

// ---------------- 生僻字表 ----------------
function rareSheet(s, list, RARE) {
  const rows = list.map(x => `<tr><td>${esc(x.ev)}</td><td>${esc(x.no)}</td><td>${esc(x.full).replace(new RegExp(`[${x.chars.join('')}]`, 'gu'), c => `<b>${c}</b>`)}</td><td>${x.chars.map(c => `<b>${c}</b> 讀「${esc(RARE[c])}」`).join('<br>')}</td></tr>`).join('');
  openPrint(fname(s, '黑白', 'A4', Math.max(1, Math.ceil(list.length / 25)), '廣播用生僻字表'), `@page { size: A4 portrait; margin: 12mm; } h1 { font-size: 18pt; color: var(--blue); margin: 0 0 4mm; } table { width: 100%; border-collapse: collapse; font-size: 12pt; }
    th, td { border: 1px solid var(--line); padding: 2mm 3mm; text-align: left; vertical-align: top; } th { background: #eef3fa; } td b { color: #b4231b; } tr { page-break-inside: avoid; }`,
  `<h1>${esc(`${s.edition || ''}${s.title || '交大盃'}`)} 廣播用生僻字表</h1>${list.length ? `<table><thead><tr><th>項目</th><th>場次</th><th>全稱</th><th>讀音</th></tr></thead><tbody>${rows}</tbody></table>` : '<p>籤表裡沒有生僻字。</p>'}`);
}

// ---------------- 空白球桌圖：和球桌狀態一樣的排列，給場控手寫分配 ----------------
function blankTables(s) {
  const n = s.tables || 24, per = perCol(n), cols = Math.ceil(n / per);
  const cell = t => { const r = Math.ceil(t / per), c = t - (r - 1) * per; return `<div class="t" style="grid-row:${per + 1 - c};grid-column:${r}"><span>${t}</span></div>`; };
  const board = `<div class="bd" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${per},1fr) 7mm">${Array.from({ length: n }, (_, i) => cell(i + 1)).join('')}<div class="dk" style="grid-row:${per + 1};grid-column:1/-1">大會台</div></div>`;
  openPrint(fname(s, '黑白', 'A4', 2, '空白球桌圖', true), `@page { size: A4 landscape; margin: 8mm; } .pg { height: 190mm; display: flex; flex-direction: column; page-break-after: always; } .pg:last-child { page-break-after: auto; }
    .hd { display: flex; gap: 10mm; font-size: 12pt; margin-bottom: 3mm; } .hd span { border-bottom: 1px solid #14233b; min-width: 40mm; }
    .bd { flex: 1; display: grid; gap: 2.5mm; } .t { border: 1.2px solid #14233b; border-radius: 2mm; position: relative; } .t span { position: absolute; top: 1mm; left: 2mm; font-weight: 700; font-size: 12pt; } .dk { background: var(--blue); color: #fff; text-align: center; letter-spacing: 4pt; font-size: 11pt; border-radius: 1.5mm; display: flex; align-items: center; justify-content: center; }`,
  [1, 2].map(() => `<div class="pg"><div class="hd">時段 <span></span> 項目 <span></span></div>${board}</div>`).join(''));
}

// ---------------- 小紙條：A4 一張 4 欄 × 8 列 ----------------
const SLIP_STYLE = `@page { size: A4 portrait; margin: 0; } .sh { width: 210mm; height: 297mm; display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(8, 1fr); page-break-after: always; }
  .sh:last-child { page-break-after: auto; } .s { border: 0.3mm dashed #9aa7bb; padding: 3mm 4mm; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; }
  .ev, .no { font-size: 15pt; font-weight: 700; color: #14233b; line-height: 1.2; } .ln { font-size: 12pt; display: flex; align-items: flex-end; gap: 1.5mm; white-space: nowrap; }
  .ln i { flex: 1; border-bottom: 0.3mm solid #14233b; height: 6mm; } .ring { width: 9mm; height: 9mm; border: 0.4mm solid #14233b; border-radius: 50%; display: inline-block; }`;
const sheets = slips => { const out = []; for (let i = 0; i < slips.length; i += 32) { const part = slips.slice(i, i + 32); while (part.length < 32) part.push('<div class="s"></div>'); out.push(`<div class="sh">${part.join('')}</div>`); } return out.join(''); };

/** 每場一張：項目、場次印好，派桌後手寫桌次 */
function matchSlips(s, D, ev) {
  const list = D.events.filter(e => !ev || e.name === ev).sort((a, b) => EVENT_ORDER.indexOf(a.name) - EVENT_ORDER.indexOf(b.name))
    .flatMap(e => e.matches.slice().sort((a, b) => (a.stage === 'F') - (b.stage === 'F') || a.num - b.num));
  if (!list.length) { toast('沒有場次'); return; }
  const slips = list.map(m => `<div class="s"><div class="ev">${esc(EVENT_FULL[m.ev] || m.ev)}</div><div class="no">${esc(m.no)}</div><div class="ln">第<i></i>桌</div></div>`);
  openPrint(fname(s, '黑白', 'A4', Math.ceil(slips.length / 32), `場次小紙條${ev ? `_${ev}` : ''}`), SLIP_STYLE, sheets(slips));
}
/** 拆桌：手寫項目、場次、點次；「原本」寫這場原來的桌次，圈圈寫要去的桌（例：原本 3、4 桌 → 去 ⑤） */
function splitSlips(s) {
  const one = '<div class="s"><div class="ln">項目<i></i>場次<i></i></div><div class="ln">第<i style="flex:0 0 8mm"></i>點</div><div class="ln">原本<i></i>桌 → 去 <span class="ring"></span></div></div>';
  openPrint(fname(s, '黑白', 'A4', 1, '拆桌小紙條'), SLIP_STYLE, sheets(Array(32).fill(one)));
}

/** 按鈕：回傳 true 表示有處理 */
export function docsClick(d, s, D, extra) {
  if (!d.doc) return false;
  const k = d.doc;
  if (k === 'qr') qrPoster(s).catch(err => toast(`失敗：${err.message}`));
  else if (k === 'rare') rareSheet(s, rareListOf(D), RARE);
  else if (k === 'blank') blankTables(s);
  else if (k === 'slips') matchSlips(s, D, (document.getElementById('docev') || {}).value || '');
  else if (k === 'split') splitSlips(s);
  else if (k === 'lots') finalLots(s, D);
  else if (k === 'award') awardSheet(s);
  else if (k === 'rcpt') receipts(s, D, { units: (extra || {}).units, eventName: cfg().eventName });
  else if (k === 'refsign') refSheet(s);
  return true;
}

// ---------------- 設定（只存在這台電腦的瀏覽器）：費用、繳費證明、裁判簽到 ----------------
const CFG_KEY = 'jdb-docs';
const DEF_CFG = () => ({
  fee: { team: 2400, single: 300, double: 350, park: 50 },
  prize: { team: [3000, 2000, 1000, 1000], ind: [1000, 800, 300, 300] },
  rc: {}, // 單位 → { on, head, park }
  shifts: [{ day: 0, t: '8:10~17:30', pay: 1600 }, { day: 1, t: '8:10-12:30', pay: 800 }, { day: 1, t: '8:10-16:30', pay: 1500 }],
  refs: [], // [{ dept, name, on: [班次索引] }]
});
// 登入管理員後改存在資料庫（大會台 desk/docs），換電腦也一樣；沒登入時先存在這台電腦
let CFG = null, remote = null;
export function cfg() {
  if (!CFG) { try { CFG = { ...DEF_CFG(), ...JSON.parse(localStorage.getItem(CFG_KEY) || '{}') }; } catch (e) { CFG = DEF_CFG(); } }
  return JSON.parse(JSON.stringify(CFG));
}
export function saveCfg(c) {
  CFG = JSON.parse(JSON.stringify(c));
  try { localStorage.setItem(CFG_KEY, JSON.stringify(CFG)); } catch (e) { /* 無法暫存 */ }
  if (remote) remote(CFG);
}
/** 登入後：用資料庫的設定，之後的修改都寫回資料庫 */
export function useRemote(v, saver) { if (v) CFG = { ...DEF_CFG(), ...v }; remote = saver; }
/** 大會台的裁判名單（香山）帶進簽到表：還沒有的人加進來，預設所有班次 */
export function mergeStaff(staff, org) {
  const c = cfg(); let n = 0;
  (staff || []).filter(x => (org || {})[x] === '香山').forEach(x => { if (!c.refs.some(r => r.name === x)) { c.refs.push({ dept: '香山', name: x, on: c.shifts.map((_, j) => j) }); n++; } });
  if (n) saveCfg(c);
  return n;
}

const WD = '日一二三四五六';
const sec = { rc: false, ref: false, rcAll: false }; // 文件頁：哪些區塊展開
/** 12/5(六) */
const dateShort = (s, i) => { const d = (s.dates || [])[i]; if (!d) return `第${'一二三'[i] || i + 1}天`; const x = new Date(`${d}T00:00`); return `${x.getMonth() + 1}/${x.getDate()}(${WD[x.getDay()]})`; };
const dayText = (s, i) => { const d = (s.dates || [])[i]; if (!d) return `第${'一二三'[i] || i + 1}天`; const x = new Date(`${d}T00:00`); return `第${'一二三'[i] || i + 1}天 ${x.getMonth() + 1}/${x.getDate()}(${WD[x.getDay()]})`; };

// ---------------- 決賽籤：冠軍籤深色、亞軍籤淺色，各團體項目不同顏色 ----------------
const LOT_COLOR = { 男團: ['#0d4ea6', '#cddcf2'], 女團: ['#1d5a2e', '#d9ead3'], 社團: ['#f5bc00', '#fff1cc'] };
function finalLots(s, D) {
  const evs = ['男團', '女團', '社團'].map(n => D.events.find(e => e.name === n)).filter(e => e && e.final && e.final.size);
  if (!evs.length) { toast('還沒有團體賽決賽籤表'); return; }
  const cells = evs.flatMap(e => Array.from({ length: e.final.size }, (_, i) => ({ ev: e.name, n: i + 1, k: e.final.mark.get(i + 1) })));
  const rows = 13, cols = Math.ceil(cells.length / rows);
  const cell = (x, i) => { const [dk, lt] = LOT_COLOR[x.ev]; const champ = x.k === '冠'; return `<div class="c" style="grid-row:${i % rows + 1};grid-column:${Math.floor(i / rows) + 1};background:${champ ? dk : lt};color:${champ && x.ev !== '社團' ? '#fff' : '#111'}"><span class="e">${x.ev}</span>${x.n}</div>`; };
  openPrint(fname(s, '彩色', 'A3', 1, '決賽籤'), `@page { size: A3 portrait; margin: 12mm; } * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .g { display: grid; grid-template-columns: repeat(${cols}, 1fr); grid-template-rows: repeat(${rows}, 27mm); gap: 1.5mm; } .c { position: relative; display: flex; align-items: center; justify-content: center; font-size: 28pt; font-weight: 700; font-family: 'Times New Roman', serif; }
    .c .e { position: absolute; top: 1mm; left: 2mm; font-size: 8pt; font-family: 'Noto Sans TC', sans-serif; font-weight: 500; opacity: .8; }`,
  `<div class="g">${cells.map(cell).join('')}</div>`);
}

// ---------------- 領獎簽收表 ----------------
const AWARD_ROWS = [['男單', '男子單打'], ['女單', '女子單打'], ['男雙', '男子雙打'], ['女雙', '女子雙打'], ['男團', '男子團體'], ['女團', '女子團體'], ['社團', '社會團體']];
function awardSheet(s) {
  const c = cfg();
  const money = n => `獎金新台幣${n}元`;
  const rows = AWARD_ROWS.map(([ev, label]) => { const p = /團$/.test(ev) ? c.prize.team : c.prize.ind; return `<tr><th>${label}</th>${p.map(n => `<td><span>${money(n)}</span></td>`).join('')}</tr>`; }).join('');
  openPrint(fname(s, '黑白', 'A4', 1, '獲獎隊伍簽收表', true), `@page { size: A4 landscape; margin: 10mm; } body { color: #000; } table { width: 100%; height: 172mm; border-collapse: collapse; table-layout: fixed; }
    th, td { border: 0.35mm solid #000; } caption { font-size: 18pt; padding: 2mm 0; border: 0.35mm solid #000; border-bottom: 0; } thead th { font-weight: 400; font-size: 13pt; height: 10mm; }
    tbody th { width: 24mm; font-weight: 400; font-size: 13pt; } td { position: relative; } td span { position: absolute; right: 2mm; bottom: 1.5mm; font-size: 7.5pt; }`,
  `<table><caption>${esc(fullTitle(s))}　獲獎隊伍簽收表</caption><thead><tr><th></th><th>冠軍</th><th>亞軍</th><th>季軍</th><th>季軍</th></tr></thead><tbody>${rows}</tbody></table>`);
}

// ---------------- 繳費證明：一張 A4 放 6 張 ----------------
const EV_LABEL = { 男團: '大專男團', 女團: '大專女團', 社團: '社會組團體', 男單: '大專男單', 女單: '大專女單', 男雙: '大專男雙', 女雙: '大專女雙' };
/** 每個單位報名的項目與金額（依籤表） */
export function unitFees(state, unitOf, looseKey) {
  const c = cfg(), out = new Map();
  (state.events || []).forEach(e => {
    const list = e.groups ? e.groups.flatMap(g => g.teams || []).filter(Boolean).map(n => ({ unit: unitOf(n) || n })) : Object.values(e.byPos || {}).filter(x => x && x.name).map(x => ({ unit: String(x.school || '').split(/[\/／]/)[0] || x.name }));
    const fee = /團$/.test(e.name) ? c.fee.team : /雙$/.test(e.name) ? c.fee.double : c.fee.single;
    list.forEach(x => {
      const k = looseKey(x.unit); if (!out.has(k)) out.set(k, { unit: x.unit, evs: new Map(), amount: 0 });
      const o = out.get(k); o.evs.set(e.name, (o.evs.get(e.name) || 0) + 1); o.amount += fee;
    });
  });
  return [...out.values()].sort((a, b) => a.unit.localeCompare(b.unit, 'zh-Hant'));
}
function receipts(s, D, extra) {
  const c = cfg(), units = (extra.units || []).filter(u => (c.rc[u.unit] || {}).on);
  if (!units.length) { toast('請先勾選要開繳費證明的單位'); return; }
  const date = (s.dates || [])[0] ? (() => { const [y, m, d] = s.dates[0].split('-'); return `${m}/${d}/${y}`; })() : '';
  const full = extra.eventName || `${fullTitle(s)}全國大專校院桌球錦標賽`;
  const one = u => {
    const r = c.rc[u.unit] || {}, park = Number(r.park) || 0, evs = EVENT_ORDER.filter(ev => u.evs.has(ev)).map(ev => EV_LABEL[ev]).join(', '), amt = r.amt != null && r.amt !== '' ? Number(r.amt) : u.amount;
    return `<div class="rc"><div class="in"><h3>繳費證明</h3><p>活動名稱：${esc(full)}</p><p>茲收到：${esc(r.head || u.unit)}</p><p class="gap">參賽項目：${esc(evs)}</p><p>金額：新台幣 ${amt} 元</p><p>停車證張數：${park} 張</p>
      <p class="gap">總金額：新台幣 ${amt + park * c.fee.park} 元</p><p class="gap">日期：${date}</p><p class="seal">（主辦單位章）</p></div></div>`;
  };
  const pages = []; for (let i = 0; i < units.length; i += 6) pages.push(`<div class="pg">${units.slice(i, i + 6).map(one).join('')}</div>`);
  openPrint(fname(s, '黑白', 'A4', pages.length, '繳費證明'), `@page { size: A4 portrait; margin: 8mm; } body { color: #000; } .pg { height: 280mm; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: repeat(3, 1fr); gap: 4mm; page-break-after: always; } .pg:last-child { page-break-after: auto; }
    .rc { border: 1.2mm double #8b1d1d; padding: 1.2mm; } .in { border: 0.4mm solid #8b1d1d; height: 100%; padding: 3mm 4mm; font-size: 10.5pt; line-height: 1.5; display: flex; flex-direction: column; }
    .in h3 { text-align: center; font-size: 13pt; margin: 0 0 1.5mm; font-weight: 500; } .in p { margin: 0; } .in .gap { margin-top: 1.5mm; } .in .seal { margin-top: auto; text-align: center; }`,
  pages.join(''));
}

// ---------------- 裁判簽到表 ----------------
function refSheet(s) {
  const c = cfg(), sh = c.shifts, rows = c.refs.filter(r => r.name);
  if (!rows.length) { toast('請先輸入裁判名單'); return; }
  const cnt = sh.map((_, i) => rows.filter(r => (r.on || []).includes(i)).length);
  // 每個班次一行：＊12/5(六) 8:10~17:30 14位 1600元
  const notes = sh.map((x, i) => `＊${dateShort(s, x.day)} ${x.t} ${cnt[i]}位 ${x.pay}元`);
  const ph = rows.some(r => r.phone), pad = Math.max(3, 17 - rows.length);
  // 不來的班次：格子畫一條斜線劃掉（用線條，印黑白也看得到）
  const X = '<svg class="st" viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="0" y1="100" x2="100" y2="0"/></svg>';
  const body = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.dept || '')}</td><td>${esc(r.name)}</td>${sh.map((_, j) => ((r.on || []).includes(j) ? '<td></td>' : `<td class="x">${X}</td>`)).join('')}${ph ? `<td class="rm">${esc(r.phone || '')}</td>` : ''}</tr>`).join('')
    + Array.from({ length: pad }, (_, i) => `<tr><td>${rows.length + i + 1}</td><td></td><td></td>${sh.map(() => '<td></td>').join('')}${ph ? '<td></td>' : ''}</tr>`).join('');
  openPrint(fname(s, '黑白', 'A4', 1, '裁判簽到表'), `@page { size: A4 portrait; margin: 12mm; } body { color: #000; } h1 { text-align: center; font-size: 18pt; font-weight: 500; margin: 0 0 2mm; }
    .nt { font-size: 10.5pt; line-height: 1.6; margin-bottom: 2mm; } .nt b { font-weight: 700; } table { width: 100%; border-collapse: collapse; font-size: 11pt; }
    th, td { border: 0.35mm solid #000; text-align: center; height: 9mm; padding: 0 1mm; } th { font-weight: 500; font-size: 10pt; line-height: 1.25; height: auto; padding: 1mm; } th small { display: block; font-size: 9pt; color: #333; }
    td.x { position: relative; } td.x .st { position: absolute; inset: 0; width: 100%; height: 100%; } td.x .st line { stroke: #000; stroke-width: 1.2; vector-effect: non-scaling-stroke; }
    td.rm { font-size: 9.5pt; } .no { width: 9mm; } .dp { width: 13mm; } .nm { width: 22mm; }`,
  `<h1>${esc(fullTitle(s))}裁判簽到表</h1><div class="nt">${notes.map(esc).join('<br>')}<br><b>＊簽到在框框最前面打勾即可，領完錢簽全名</b></div>
    <table><thead><tr><th class="no">編號</th><th class="dp">系名</th><th class="nm">姓名</th>${sh.map((x, i) => `<th>${esc(dateShort(s, x.day))}<small>${esc(x.t)}</small><small>共${cnt[i]}名</small></th>`).join('')}${ph ? '<th style="width:30mm">備註</th>' : ''}</tr></thead><tbody>${body}</tbody></table>`);
}
