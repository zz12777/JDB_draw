// 大會台「文件」分頁：比賽要用的文件一次在這裡下載或列印
// 秩序冊（PDF）、即時賽程 QR code 海報、廣播用生僻字表、空白球桌圖、場次小紙條、拆桌小紙條
import { esc, icon, toast } from './ui.js';
import { perCol } from './ui.js';
import { EVENT_ORDER, EVENT_FULL } from './model.js';
import { BOOK } from './book.js';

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

const loadScript = src => new Promise((ok, no) => { if ([...document.scripts].some(x => x.src === src)) return ok(); const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = () => no(new Error('載入失敗')); document.head.append(el); });

// ---------------- 畫面 ----------------
export function docsView(s, D) {
  const evs = EVENT_ORDER.filter(ev => D.events.some(e => e.name === ev));
  const item = (ic, title, btn) => `<div class="docrow">${icon(ic)}<b>${title}</b><span class="spacer"></span>${btn}</div>`;
  return `<div class="panel docs"><h2>文件</h2>
    ${item('book', '秩序冊', `<button class="btn sm" data-doc="book">${icon('download')}下載 PDF</button>`)}
    ${item('external', '即時賽程 QR code', `<button class="btn sm" data-doc="qr">${icon('print')}列印</button>`)}
    ${item('speaker', '廣播用生僻字表', `<button class="btn sm" data-doc="rare">${icon('print')}列印</button>`)}
    ${item('tables', '空白球桌圖', `<button class="btn sm" data-doc="blank">${icon('print')}列印</button>`)}
    ${item('clipboard', '場次小紙條', `<select id="docev">${evs.map(ev => `<option value="${ev}">${ev}</option>`).join('')}<option value="">全部</option></select><button class="btn sm" data-doc="slips" ${evs.length ? '' : 'disabled'}>${icon('print')}列印</button>`)}
    ${item('link', '拆桌小紙條', `<button class="btn sm" data-doc="split">${icon('print')}列印</button>`)}
  </div>`;
}

// ---------------- 秩序冊：每頁圖片組成 PDF ----------------
async function bookPdf(s) {
  toast('製作秩序冊 PDF 中');
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  for (let i = 1; i <= BOOK.pages; i++) {
    const img = new Image(); img.src = `${base}book/${String(i).padStart(2, '0')}.webp`;
    await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
    if (i > 1) pdf.addPage();
    pdf.addImage(c.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, 210, 297);
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(pdf.output('blob')); a.download = `${s.edition || ''}${s.title || '交大盃'}秩序冊.pdf`; document.body.append(a); a.click(); a.remove();
}

// ---------------- 即時賽程 QR code：中間放交大盃 logo，旁邊印網址，避免被換成假的 ----------------
async function qrPoster(s) {
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js');
  const url = `${site}live/`;
  const q = window.qrcode(0, 'H'); q.addData(url); q.make();
  const n = q.getModuleCount(), cells = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) cells.push(`M${c} ${r}h1v1h-1z`);
  const L = n * 0.26, o = (n - L) / 2; // logo 佔中間約四分之一（容錯等級 H 可蓋住 30%）
  const svg = `<svg viewBox="-4 -4 ${n + 8} ${n + 8}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${cells.join('')}" fill="#14233b"/>
    <rect x="${o - 0.8}" y="${o - 0.8}" width="${L + 1.6}" height="${L + 1.6}" rx="1.6" fill="#fff"/><image href="${base}img/logo.png" x="${o}" y="${o}" width="${L}" height="${L}"/></svg>`;
  const shown = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  openPrint(`即時賽程 QR code`, `@page { size: A4 portrait; margin: 0; } .pg { width: 210mm; height: 297mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 18mm; }
    .ed { font-size: 22pt; font-weight: 700; color: var(--blue); } h1 { font-size: 44pt; margin: 4mm 0 10mm; color: var(--blue); letter-spacing: 4pt; }
    .qr { width: 150mm; height: 150mm; border: 2mm solid var(--yellow); border-radius: 6mm; padding: 4mm; } .qr svg { width: 100%; height: 100%; }
    .url { margin-top: 8mm; font-size: 26pt; font-weight: 700; letter-spacing: 1pt; } .note { margin-top: 4mm; font-size: 13pt; color: #4a5a75; }`,
  `<div class="pg"><div class="ed">${esc(`${s.edition || ''}${s.title || '交大盃'}`)}</div><h1>即時賽程</h1><div class="qr">${svg}</div><div class="url">${esc(shown)}</div><div class="note">掃描後請確認網址為 ${esc(shown.split('/')[0])}</div></div>`);
}

// ---------------- 生僻字表 ----------------
function rareSheet(s, list, RARE) {
  const rows = list.map(x => `<tr><td>${esc(x.ev)}</td><td>${esc(x.no)}</td><td>${esc(x.full).replace(new RegExp(`[${x.chars.join('')}]`, 'gu'), c => `<b>${c}</b>`)}</td><td>${x.chars.map(c => `<b>${c}</b> 讀「${esc(RARE[c])}」`).join('<br>')}</td></tr>`).join('');
  openPrint('廣播用生僻字表', `@page { size: A4 portrait; margin: 12mm; } h1 { font-size: 18pt; color: var(--blue); margin: 0 0 4mm; } table { width: 100%; border-collapse: collapse; font-size: 12pt; }
    th, td { border: 1px solid var(--line); padding: 2mm 3mm; text-align: left; vertical-align: top; } th { background: #eef3fa; } td b { color: #b4231b; } tr { page-break-inside: avoid; }`,
  `<h1>${esc(`${s.edition || ''}${s.title || '交大盃'}`)} 廣播用生僻字表</h1>${list.length ? `<table><thead><tr><th>項目</th><th>場次</th><th>全稱</th><th>讀音</th></tr></thead><tbody>${rows}</tbody></table>` : '<p>籤表裡沒有生僻字。</p>'}`);
}

// ---------------- 空白球桌圖：和球桌狀態一樣的排列，給場控手寫分配 ----------------
function blankTables(s) {
  const n = s.tables || 24, per = perCol(n), cols = Math.ceil(n / per);
  const cell = t => { const r = Math.ceil(t / per), c = t - (r - 1) * per; return `<div class="t" style="grid-row:${per + 1 - c};grid-column:${r}"><span>${t}</span></div>`; };
  const board = `<div class="bd" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${per},1fr) 7mm">${Array.from({ length: n }, (_, i) => cell(i + 1)).join('')}<div class="dk" style="grid-row:${per + 1};grid-column:1/-1">大會台</div></div>`;
  openPrint('空白球桌圖', `@page { size: A4 landscape; margin: 8mm; } .pg { height: 190mm; display: flex; flex-direction: column; page-break-after: always; } .pg:last-child { page-break-after: auto; }
    .hd { display: flex; gap: 10mm; font-size: 12pt; margin-bottom: 3mm; } .hd span { border-bottom: 1px solid #14233b; min-width: 40mm; }
    .bd { flex: 1; display: grid; gap: 2.5mm; } .t { border: 1.2px solid #14233b; border-radius: 2mm; position: relative; } .t span { position: absolute; top: 1mm; left: 2mm; font-weight: 700; font-size: 12pt; } .dk { background: var(--blue); color: #fff; text-align: center; letter-spacing: 4pt; font-size: 11pt; border-radius: 1.5mm; display: flex; align-items: center; justify-content: center; }`,
  [1, 2].map(() => `<div class="pg"><div class="hd">時段 <span></span> 項目 <span></span></div>${board}</div>`).join(''));
}

// ---------------- 小紙條：A4 一張 4 欄 × 8 列 ----------------
const SLIP_STYLE = `@page { size: A4 portrait; margin: 0; } .sh { width: 210mm; height: 297mm; display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(8, 1fr); page-break-after: always; }
  .sh:last-child { page-break-after: auto; } .s { border: 0.3mm dashed #9aa7bb; padding: 3mm 4mm; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; }
  .ev { font-size: 10pt; color: #4a5a75; } .no { font-size: 20pt; font-weight: 700; color: var(--blue); line-height: 1.1; } .ln { font-size: 12pt; display: flex; align-items: flex-end; gap: 1.5mm; white-space: nowrap; }
  .ln i { flex: 1; border-bottom: 0.3mm solid #14233b; height: 6mm; } .ring { width: 9mm; height: 9mm; border: 0.4mm solid #14233b; border-radius: 50%; display: inline-block; }`;
const sheets = slips => { const out = []; for (let i = 0; i < slips.length; i += 32) { const part = slips.slice(i, i + 32); while (part.length < 32) part.push('<div class="s"></div>'); out.push(`<div class="sh">${part.join('')}</div>`); } return out.join(''); };

/** 每場一張：項目、場次印好，派桌後手寫桌次 */
function matchSlips(D, ev) {
  const list = D.events.filter(e => !ev || e.name === ev).sort((a, b) => EVENT_ORDER.indexOf(a.name) - EVENT_ORDER.indexOf(b.name))
    .flatMap(e => e.matches.slice().sort((a, b) => (a.stage === 'F') - (b.stage === 'F') || a.num - b.num));
  if (!list.length) { toast('沒有場次'); return; }
  const slips = list.map(m => `<div class="s"><div class="ev">${esc(EVENT_FULL[m.ev] || m.ev)}</div><div class="no">${esc(m.no)}</div><div class="ln">第<i></i>桌</div></div>`);
  openPrint(`場次小紙條 ${ev || '全部'}`, SLIP_STYLE, sheets(slips));
}
/** 拆桌：手寫項目、場次、點次；「原本」寫這場原來的桌次，圈圈寫要去的桌（例：原本 3、4 桌 → 去 ⑤） */
function splitSlips() {
  const one = '<div class="s"><div class="ln">項目<i></i>場次<i></i></div><div class="ln">第<i style="flex:0 0 8mm"></i>點</div><div class="ln">原本<i></i>桌 → 去 <span class="ring"></span></div></div>';
  openPrint('拆桌小紙條', SLIP_STYLE, sheets(Array(32).fill(one)));
}

/** 按鈕：回傳 true 表示有處理 */
export function docsClick(d, s, D, extra) {
  if (!d.doc) return false;
  const k = d.doc;
  if (k === 'book') bookPdf(s).catch(err => toast(`下載失敗：${err.message}`));
  else if (k === 'qr') qrPoster(s).catch(err => toast(`失敗：${err.message}`));
  else if (k === 'rare') rareSheet(s, extra.rareList(), extra.RARE);
  else if (k === 'blank') blankTables(s);
  else if (k === 'slips') matchSlips(D, (document.getElementById('docev') || {}).value || '');
  else if (k === 'split') splitSlips();
  return true;
}
