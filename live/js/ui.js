// 三個頁面共用的畫面元件
import { sideText, EVENT_FULL, fmtTime, matchStats } from './model.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const ICONS = {
  eye: '<path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z" fill="none"/><circle cx="8" cy="8" r="2" fill="none"/>',
  eyeoff: '<path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z" fill="none"/><circle cx="8" cy="8" r="2" fill="none"/><path d="M2.5 13.5l11-11" fill="none"/>',
  link: '<path d="M6.8 9.2l2.4-2.4M7.2 4.8l1.1-1.1a2.4 2.4 0 0 1 3.4 3.4l-1.1 1.1M8.8 11.2l-1.1 1.1a2.4 2.4 0 0 1-3.4-3.4l1.1-1.1" fill="none"/>',
  bag: '<path d="M3.5 5.5h9l-.8 8h-7.4z" fill="none"/><path d="M6 5.5V4.5a2 2 0 0 1 4 0v1" fill="none"/>',
  camera: '<path d="M2 5.5h3l1.2-1.8h3.6L11 5.5h3v7.5H2z" fill="none"/><circle cx="8" cy="9.2" r="2.3" fill="none"/>',
  trash: '<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" fill="none"/>',
  board: '<rect x="1.8" y="3" width="12.4" height="9" rx="1" fill="none"/><path d="M8 3v9M4 6h1.6v3H4zM10.4 6H12v3h-1.6zM5 12.5v1.5M11 12.5v1.5" fill="none"/>',
  bell: '<path d="M4 11.5V7a4 4 0 0 1 8 0v4.5l1 1H3z" fill="none"/><path d="M6.8 13.8a1.3 1.3 0 0 0 2.4 0" fill="none"/>',
  whistle: '<circle cx="5.5" cy="10" r="3.5" fill="none"/><path d="M8.5 7.6 14 5.5V9l-5 .5M5.5 10h.01" fill="none"/><path d="M3 3.5l1.5 1.5M6 2.5v1.8" fill="none"/>',
  shuffle: '<path d="M2 4.5h2.5c3 0 4 7 7 7H14M2 11.5h2.5c1.2 0 2-1.1 2.7-2.3M9.3 6.8C10 5.6 10.8 4.5 12 4.5h2M12.5 3l1.5 1.5L12.5 6M12.5 10l1.5 1.5-1.5 1.5" fill="none"/>',
  gear: '<path d="M6.9 1.8h2.2l.3 1.7 1.3.6 1.4-1 1.6 1.6-1 1.4.6 1.3 1.7.3v2.2l-1.7.3-.6 1.3 1 1.4-1.6 1.6-1.4-1-1.3.6-.3 1.7H6.9l-.3-1.7-1.3-.6-1.4 1-1.6-1.6 1-1.4-.6-1.3-1.7-.3V6.9l1.7-.3.6-1.3-1-1.4 1.6-1.6 1.4 1 1.3-.6z" fill="none"/><circle cx="8" cy="8" r="2" fill="none"/>',
  clipboard: '<rect x="3" y="3" width="10" height="11" rx="1" fill="none"/><path d="M6 2h4v2H6zM5.5 7.5h5M5.5 10h5" fill="none"/>',
  bracket: '<path d="M2 3.5h4v4H2M2 12.5h4v-5M6 5.5h4v5H6M10 8h4" fill="none"/>',
  clock: '<circle cx="8" cy="8" r="6" fill="none"/><path d="M8 4.5V8l2.5 1.5" fill="none"/>',
  plus: '<path d="M8 3v10M3 8h10" fill="none"/>',
  medal: '<circle cx="8" cy="10" r="3.8" fill="none"/><path d="M5.6 7 3.5 1.8h3L8 5.2M10.4 7l2.1-5.2h-3L8 5.2" fill="none"/>',
  book: '<path d="M8 4.5C6.5 3.3 4.5 3 2.5 3.2v9c2-.2 4 .1 5.5 1.3 1.5-1.2 3.5-1.5 5.5-1.3v-9C11.5 3 9.5 3.3 8 4.5zM8 4.5v9" fill="none"/>',
  trophy: '<path d="M5 2.5h6v3.5a3 3 0 0 1-6 0zM5 3.5H2.8v1a2.2 2.2 0 0 0 2.4 2.2M11 3.5h2.2v1a2.2 2.2 0 0 1-2.4 2.2M8 9v3M5.5 13.5h5" fill="none"/>',
  tables: '<rect x="2" y="2.5" width="5" height="4.5" rx="0.8" fill="none"/><rect x="9" y="2.5" width="5" height="4.5" rx="0.8" fill="none"/><rect x="2" y="9" width="5" height="4.5" rx="0.8" fill="none"/><rect x="9" y="9" width="5" height="4.5" rx="0.8" fill="none"/>',
  search: '<circle cx="7" cy="7" r="4.5" fill="none"/><path d="M10.4 10.4L14 14" fill="none"/>',
  zoomIn: '<circle cx="7" cy="7" r="4.5" fill="none"/><path d="M10.4 10.4L14 14M5 7h4M7 5v4" fill="none"/>',
  zoomOut: '<circle cx="7" cy="7" r="4.5" fill="none"/><path d="M10.4 10.4L14 14M5 7h4" fill="none"/>',
  speaker: '<path d="M3 6.5v3h2.5L9 12.5v-9L5.5 6.5z"/><path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6 6 0 0 1 0 9" fill="none"/>',
  star: '<path d="M8 2l1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3 4.3 13.3l.8-4.1L2 6.3l4.2-.5z" fill="none" stroke-linejoin="round"/>',
  starOn: '<path d="M8 2l1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3 4.3 13.3l.8-4.1L2 6.3l4.2-.5z" stroke-linejoin="round"/>',
  check: '<path d="M3 8.5l3.2 3.2L13 4.8" fill="none"/>',
  lock: '<rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none"/>',
  edit: '<path d="M3 13l.6-3L10.8 2.8l2.4 2.4L6 12.4z" fill="none"/>',
  alert: '<path d="M8 2.2l6 10.8H2z" fill="none"/><path d="M8 6.5v3M8 11.3v.2" fill="none"/>',
  upload: '<path d="M8 10.5V2.5M4.8 5.7L8 2.5l3.2 3.2M2.5 10.5v2.3c0 .4.3.7.7.7h9.6c.4 0 .7-.3.7-.7v-2.3" fill="none"/>',
  print: '<path d="M4 6V2h8v4M4 12H2.5A1 1 0 0 1 1.5 11V7a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H12M4 10h8v4H4z" fill="none"/>',
  mail: '<path d="M2 4h12v8H2zM2.4 4.4L8 8.8l5.6-4.4" fill="none"/>',
  download: '<path d="M8 2.5v8M4.8 7.3L8 10.5l3.2-3.2M2.5 10.5v2.3c0 .4.3.7.7.7h9.6c.4 0 .7-.3.7-.7v-2.3" fill="none"/>',
  external: '<path d="M9 2.5h4.5V7M13.5 2.5 7.5 8.5M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3" fill="none"/>',
  copy: '<rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1" fill="none"/><path d="M10.5 5.5v-2a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v5.5a1 1 0 0 0 1 1h1.5" fill="none"/>',
  chevdown: '<path d="M4 6l4 4 4-4" fill="none"/>',
  chevup: '<path d="M4 10l4-4 4 4" fill="none"/>',
  home: '<path d="M2.5 7.5L8 3l5.5 4.5M4 6.5V13h3V9.5h2V13h3V6.5" fill="none"/>',
  chevleft: '<path d="M10 4L6 8l4 4" fill="none"/>',
  chevright: '<path d="M6 4l4 4-4 4" fill="none"/>',
  close: '<path d="M4 4l8 8M12 4l-8 8" fill="none"/>',
  list: '<path d="M5.5 4.5h8M5.5 8h8M5.5 11.5h8M2.5 4.5h.5M2.5 8h.5M2.5 11.5h.5" fill="none"/>',
  expand: '<path d="M3 6.5V3h3.5M13 6.5V3H9.5M3 9.5V13h3.5M13 9.5V13H9.5" fill="none"/>',
  info: '<circle cx="8" cy="8" r="6" fill="none"/><path d="M8 7.2v4M8 4.9v.2" fill="none"/>',
  score: '<rect x="2.5" y="3.5" width="11" height="9" rx="1" fill="none"/><path d="M8 3.5v9" fill="none"/>',
};
export const icon = n => `<svg class="icon" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none">${ICONS[n]}</svg>`;

let toastTimer;
export function toast(msg, ms = 2600) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

export const STATUS_TEXT = { wait: '等待中', ready: '可開賽', playing: '進行中', reported: '已打完', done: '已完賽' };
export const chip = m => `<span class="chip ${m.status}">${STATUS_TEXT[m.status]}</span>`;
export const mins = ts => (ts ? Math.max(0, Math.round((Date.now() - ts) / 60000)) : 0);
export const names = m => `${esc(sideText(m.A, m.team))} <span class="vs">vs</span> ${esc(sideText(m.B, m.team))}`;
export const shortEv = m => `${m.ev}${m.no}`;

/** 進行中那一點（或個人賽）的目前局數與比分文字 */
export function liveLine(m, pointIdx) {
  const cur = games => {
    const g = (games || []).filter(x => x && (x[0] !== '' && x[0] != null));
    return g.map(x => `${esc(x[0])}:${esc(x[1])}`).join('　');
  };
  if (!m.team) return cur(m.rec.g);
  const lu = m.rec.lineup || {};
  const one = i => {
    const p = (m.rec.pts || [])[i] || {};
    const r = m.result.pts[i];
    const a = lineName(lu.a, i), b = lineName(lu.b, i);
    return `第${'一二三四五'[i]}點　${a || ''} ${r.a}:${r.b} ${b || ''}${p.table ? `（第 ${p.table} 桌）` : ''}`;
  };
  if (pointIdx != null) return one(pointIdx);
  return m.result.pts.map((r, i) => (r.a + r.b > 0 || ((m.rec.pts || [])[i] || {}).table ? one(i) : '')).filter(Boolean).join('<br>');
}
export function lineName(l, i) {
  if (!l) return '';
  const v = l[i];
  return Array.isArray(v) ? v.filter(Boolean).join('／') : (v || '');
}

/**
 * 球桌地圖：大會台在下方，左排為前半桌號、右排為後半桌號，1 號桌靠近大會台。
 * opt.tag: 'button' 可點；opt.alerts: Set(桌號) 標紅
 */
/**
 * 球桌排成三排：1–8、9–16、17–24（每排由下往上，靠大會台的是 1、9、17）。
 * 桌數不是 24 時，平均分成三排。
 */
export const TABLE_COLS = 3;
export const perCol = n => Math.ceil(n / TABLE_COLS);
function tableCols(n, cell) {
  const per = perCol(n);
  return Array.from({ length: TABLE_COLS }, (_, c) => { const from = c * per + 1, to = Math.min(n, from + per - 1); return `<div class="col">${Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => cell(from + i)).join('')}</div>`; }).join('');
}
export function tableMap(state, d, opt = {}) {
  const n = state.tables || 24;
  const cell = t => {
    const x = d.tables.get(t);
    const tag = opt.tag || 'div';
    if (!x) return `<${tag} class="tcell" data-table="${t}"><span class="t">${t}</span><span class="muted">空桌</span><span></span></${tag}>`;
    const m = x.m;
    const al = opt.alerts && opt.alerts.has(m.id);
    return `<${tag} class="tcell busy ${al ? 'alert' : ''}" data-table="${t}" data-mid="${esc(m.id)}">
      <span class="t">${t}</span>
      <span class="who"><span class="ev">${esc(shortEv(m))}</span>${x.point != null ? `<span class="pt"> 第${'一二三四五'[x.point]}點</span>` : ''}<span class="nms"><br>${names(m)}${opt.refs ? `<br><span class="muted">裁判 ${esc(refOf(m, t)) || '未登記'}</span>` : ''}</span></span>
      <span class="mins"><span class="big">${m.score[0]}:${m.score[1]}</span><span class="tm"><br>${m.status === 'reported' ? '已打完' : fmtTime(m.rec.start)}</span></span></${tag}>`;
  };
  return `<div class="map ${opt.refs ? 'tall' : ''}">${tableCols(n, cell)}<div class="deskbar">大會台</div></div>`;
}

/**
 * 大張的球桌看板：位置同球桌地圖，每桌顯示項目場次、對戰雙方與比分、目前進行的點或各局比分。
 * opt.tag: 'button' 可點；opt.desk: 顯示裁判與已進行時間；opt.alerts: Set(場次 id) 標紅
 */
// 看板上的一方：校名與姓名分開，手機上校名放小字一行
const bsName = (x, team) => (team || !(x && x.school) ? `<span class="nm">${esc(sideText(x, team))}</span>` : `<span class="nm"><span class="sch">${esc(x.school)} </span><span class="pn">${esc(x.name || '')}</span></span>`);
export function board(state, d, opt = {}) {
  const n = state.tables || 24;
  const tag = opt.tag || 'div';
  const cell = t => {
    const x = d.tables.get(t);
    if (!x) return `<${tag} class="bcell ${opt.match ? 'dim' : ''}" data-table="${t}"><div class="bt"><span class="bn">${t}</span></div><div class="bempty">空桌</div></${tag}>`;
    const m = x.m;
    let line = '';
    if (m.team) {
      if (x.point != null) {
        const r = m.result.pts[x.point], lu = m.rec.lineup || {};
        line = `第${'一二三四五'[x.point]}點　${esc(lineName(lu.a, x.point))} ${r.a}:${r.b} ${esc(lineName(lu.b, x.point))}`;
      }
    } else {
      line = (m.rec.g || []).filter(g => g && g[0] !== '' && g[0] != null && g[1] !== '' && g[1] != null).map(g => `${esc(g[0])}:${esc(g[1])}`).join('　');
    }
    const extra = opt.desk ? `<span class="bx">${m.status === 'reported' ? '已打完' : `${fmtTime(m.rec.start)} 開賽`}　裁判 ${esc(refOf(m, t)) || '未登記'}</span>` : (m.status === 'reported' ? '<span class="bx">已打完</span>' : '');
    return `<${tag} class="bcell busy ${opt.alerts && opt.alerts.has(m.id) ? 'alert' : ''} ${opt.match && !opt.match(m, x.point) ? 'dim' : ''}" data-table="${t}" data-mid="${esc(m.id)}">
      <div class="bt"><span class="bn">${t}</span><span class="be">${esc(shortEv(m))}</span>${extra}</div>
      <div class="bs">${bsName(m.A, m.team)}<b>${m.score[0]}</b></div>
      <div class="bs">${bsName(m.B, m.team)}<b>${m.score[1]}</b></div>
      <div class="bduel"><span class="nm r">${esc(sideText(m.A, m.team))}</span><b>${m.score[0]} : ${m.score[1]}</b><span class="nm">${esc(sideText(m.B, m.team))}</span></div>
      ${m.status === 'reported' ? '' : `<div class="bp">${line}</div>`}</${tag}>`;
  };
  return `<div class="board">${tableCols(n, cell)}<div class="deskbar">大會台</div></div>`;
}

/**
 * 大會台用的球桌看板。寬螢幕：大會台在左，三列由上而下是 1–8、9–16、17–24；
 * 窄螢幕：同球桌地圖（大會台在下、三排）。細節點桌子看。
 */
export function deskBoard(state, d, opt = {}) {
  const n = state.tables || 24, per = perCol(n);
  // 個人賽：校名一行、姓名一行（雙打寫成 甲/乙 同一行）；團體賽：隊名一行
  const side = x => `<span class="wn">${x && x.school ? `<span class="sch">${esc(x.school)}</span>` : ''}<span class="nm">${String((x && x.name) || '').split(/\s*[\/／]\s*/).map(esc).join('/')}</span></span>`;
  const cell = t => {
    const r = Math.ceil(t / per), c = t - (r - 1) * per;
    const pos = `style="--r:${r};--c:${c}"`;
    const x = d.tables.get(t);
    if (!x) return `<button class="wcell" ${pos} data-table="${t}"><span class="bn">${t}</span><span class="bempty">空桌</span></button>`;
    const m = x.m;
    // 拆桌：標出同一場的其他桌，滑鼠移上去時同一場的桌子框起來、其他變淡
    const others = (m.tables || []).map(Number).filter(v => v !== t && d.tables.get(v) && d.tables.get(v).m.id === m.id);
    return `<button class="wcell busy ${others.length ? 'split' : ''} ${opt.alerts && opt.alerts.has(t) ? 'alert' : ''} ${m.status === 'reported' ? 'rep' : ''} ${x.idle ? 'idle' : ''}" ${pos} data-table="${t}" data-mid="${esc(m.id)}">
      <span class="bn">${t}</span><span class="be">${esc(shortEv(m))}</span>${x.point != null ? `<span class="bpt">第${'一二三四五'[x.point]}點</span>` : ''}${others.length ? `<span class="wsplit" title="同場 ${others.join('、')} 桌">${icon('link')}</span>` : ''}
      ${side(m.A)}${side(m.B)}<span class="wsc">${m.score[0]} : ${m.score[1]}</span>
      <span class="wx">${m.status === 'reported' ? '已打完' : x.idle ? '這桌的點已打完，可派其他場' : `${fmtTime(m.rec.start)} 開賽`}<br>裁判 ${esc(refOf(m, t)) || '未登記'}</span></button>`;
  };
  return `<div class="wboard" style="--half:${per}"><div class="wdesk">大會台</div>${Array.from({ length: n }, (_, i) => cell(i + 1)).join('')}</div>`;
}

/**
 * 團體賽預賽循環表：比照完成籤表，左下半寫場次，對角一條斜線，右上半寫比數（列的隊伍在前）。
 * shown(m)：要不要顯示比數；opt.mark(m)：額外加在格子上的 class
 */
export function groupTables(e, shown, opt = {}) {
  const N = Math.max(...e.groups.map(g => g.teams.length));
  return e.groups.map(g => {
    const find = (a, b) => g.matches.find(x => (x.A.name === a && x.B.name === b) || (x.A.name === b && x.B.name === a));
    const mk = m => (opt.mark ? ` ${opt.mark(m)}` : '');
    const cell = (a, b, i, j) => {
      const m = find(a, b);
      if (!m) return '<td></td>';
      if (i > j) return `<td class="lk no${mk(m)}" data-mid="${esc(m.id)}">${esc(m.no)}</td>`;
      if (!shown(m)) return `<td class="${mk(m).trim()}"></td>`;
      const mine = m.A.name === a;
      return `<td class="lk sc${mk(m)}" data-mid="${esc(m.id)}">${m.score[mine ? 0 : 1]}:${m.score[mine ? 1 : 0]}</td>`;
    };
    const st = t => g.table.rows.find(r => r.team === t);
    const tag = t => (g.rank.c === t ? '<span class="chip ready rk">冠</span>' : g.rank.r === t ? '<span class="chip reported rk">亞</span>' : '');
    const pad = n => '<td></td>'.repeat(n);
    const nmw = Math.max(4, ...g.teams.map(t => [...String(t)].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.55), 0))) + 2.6 + (g.rank.c || g.rank.r ? 1.6 : 0);
    return `<div class="grpw"><table class="grp" style="--nmw:${nmw.toFixed(1)}em;--nc:${N}"><thead><tr><th class="hd">${g.letter} 組${opt.explain && g.table.all && g.table.rows.some(r => r.tie) ? ` <button class="btn ghost sm tiebtn" data-tiegrp="${esc(e.name)}|${esc(g.letter)}" title="名次怎麼算" aria-label="名次怎麼算">${icon('info')}</button>` : ''}</th>${Array.from({ length: N }, (_, i) => `<th>${g.teams[i] ? `${i + 1}<span class="tn"> ${esc(g.teams[i])}</span>` : ''}</th>`).join('')}<th class="wl">勝</th><th class="wl">敗</th></tr></thead><tbody>
      ${g.teams.map((t, i) => `<tr><td class="nm"><span class="ix">${i + 1}</span>${esc(t)}${tag(t)}</td>${g.teams.map((u, j) => (i === j ? '<td class="diag"></td>' : cell(t, u, i, j))).join('')}${pad(N - g.teams.length)}<td>${st(t).w}</td><td>${st(t).l}</td></tr>`).join('')}</tbody></table></div>`;
  }).join('');
}

/**
 * 廣播列表（大會台與即時賽程共用）：最新的在最上面，項目用顏色標籤，桌次放大。
 * calls：[{ ts, mid, tables, text }]；D：derive 的結果
 */
export function callList(calls, D, opt = {}) {
  // opt.keep：照傳入的順序，不反轉（大會台要把待廣播的放最上面）
  const list = (opt.keep ? (calls || []).slice() : (calls || []).slice().reverse()).map(c => ({ c, m: D.byId.get(c.mid) }))
    .filter(x => !opt.filter || opt.filter(x)).slice(0, opt.max || 8);
  return list.map(({ c, m }, i) => {
    const tb = (c.tables && c.tables.length ? c.tables : m ? m.tables : []) || [];
    // 第一行：時間、項目、場次、桌次；第二行：對戰雙方（手機與電腦同一種排法）
    // 大會台：廣播講完按「已廣播」，按鈕消失、卡片變白並顯示廣播時間；還沒廣播的卡片都是黃色
    const desk = !!opt.undo, done = desk && c.done;
    const doneBtn = !desk ? '' : done ? `<div class="small bcok">${fmtTime(c.done)} 已廣播</div>`
      : `<button class="btn ghost sm" data-calldone="${c.ts}">${icon('speaker')}已廣播</button>`;
    return `<div class="bci ${desk ? (done ? 'done' : 'todo') : i ? '' : 'new'}"><div class="bch"><span class="bct">${fmtTime(c.ts)}</span>${m ? `<span class="evtag ev-${esc(m.ev)}">${esc(m.ev)}</span><span class="bcm">${esc(m.no)}</span>` : ''}
      <span class="bctb">${tb.length && !c.recall ? `第 <b>${tb.map((t, j) => `<span>${t}${j < tb.length - 1 ? '、' : ''}</span>`).join('')}</b> 桌` : ''}</span>${opt.undo ? `<button class="btn ghost sm" data-uncall="${c.ts}" title="收回這則廣播">收回</button>` : ''}</div>
      <div class="bcv${doneBtn ? ' bcact' : ''}"><span>${c.recall ? `<span class="recall">未到廣播</span>${esc(c.who || '')} 請盡速到<mark class="tbhl">第 ${tb.join('、')} 桌</mark>出場比賽` : m ? `<span class="bcs">${esc(sideText(m.A, m.team))}</span><span class="vs">vs</span><span class="bcs">${esc(sideText(m.B, m.team))}</span>` : esc(c.text)}</span>${doneBtn}</div></div>`;
  }).join('');
}

/** 某場在某桌的裁判姓名 */
export function refOf(m, t) {
  const r = m.rec;
  if (r.refs && r.refs[t]) return r.refs[t];
  const p = (r.pts || []).find(x => x && Number(x.table) === Number(t) && x.ref);
  return p ? p.ref : (r.ref || '');
}

/**
 * 管理頁面共用的「切換系統」：首頁、抽籤系統、大會台，目前所在的那個加底線。
 * root：從本頁到網站根目錄的相對路徑
 */
export function sysNav(cur, root, blank = false) {
  // 大會台和抽籤系統不會同時使用，大會台不放抽籤系統的連結
  const items = [['home', '首頁', ''], ['draw', '抽籤系統', 'draw/'], ['desk', '大會台', 'live/desk.html'], ['guide', '功能總覽', 'guide/'], ['docs', '文件', 'docs/'], ['venue', '場佈地圖', 'venue/'], ['lost', '失物招領', 'lost/']].filter(([k]) => !(cur === 'desk' && k === 'draw'));
  return `<nav class="top-nav" aria-label="切換系統">${items.map(([k, t, p]) => `<a class="${k === cur ? 'on' : ''}" href="${root}${p}"${blank && k !== cur ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`).join('')}</nav>`;
}
/** 標題列。opt.nav：要顯示切換系統時填目前系統；links：本頁專用連結；opt.account：登出按鈕 */
/** 頁首連結的圖示，和「問題與建議回報」按鈕一致 */
const LINK_ICON = { 即時賽程: 'bracket', 線上點單: 'clipboard' };
export function header(state, role, links = [], opt = {}) {
  const group = list => (list.length ? `<div class="top-group">${list.join('')}</div>` : '');
  return `<img src="img/logo.png" alt="" data-brand><div><h1>${esc(state.title || '交大盃')}</h1><div class="sub">${esc(state.edition || '')}${role ? `　${role}` : ''}</div></div>
    <span class="spacer"></span><div class="top-actions">${opt.nav ? sysNav(opt.nav, '../', opt.newTab) : ''}${group([...(opt.extra ? [opt.extra] : []), ...links.map(l => `<a href="${l[1]}${location.search}"${opt.newTab ? ' target="_blank" rel="noopener"' : ''}>${LINK_ICON[l[0]] ? icon(LINK_ICON[l[0]]) : ''}${l[0]}</a>`)])}${group(opt.account ? [opt.account] : [])}</div>`;
}
export { EVENT_FULL };

/** 裁判交接紀錄：第 5 桌 10:02 王小明 → 10:30 李大華 */
export function refLogHtml(rec, fmt) {
  const log = (rec && rec.reflog) || [];
  if (!log.length) return '';
  const by = new Map();
  log.forEach(x => { if (!by.has(x.t)) by.set(x.t, []); by.get(x.t).push(x); });
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([t, l]) => `<div class="reflog">第 ${esc(t)} 桌裁判：${l.map(x => `<span>${fmt(x.ts)} ${esc(x.n)}</span>`).join(' → ')}</div>`).join('');
}

/**
 * 資料更新時的重畫：手指或滑鼠按下到放開之間先不重畫，放開後再補畫。
 * 不然按鈕在按下時被換掉，這一下點擊會失效（觸控板按壓時間較長，特別明顯）。
 */
let pressing = false;
const owed = new Map(); // 同一個重畫函式只補畫一次
document.addEventListener('pointerdown', () => { pressing = true; }, true);
const release = () => { if (!pressing) return; pressing = false; setTimeout(() => { if (!pressing && !selecting()) flush(); }, 60); };
document.addEventListener('pointerup', release, true);
document.addEventListener('pointercancel', release, true);
// 選取文字時也先不重畫（重畫會把選取清掉，複製不到），取消選取後再補畫
const selecting = () => { try { const x = getSelection(); return !!x && !x.isCollapsed && String(x).trim() !== ''; } catch (e) { return false; } };
const flush = () => { const l = [...owed]; owed.clear(); l.forEach(([fn, a]) => fn(...a)); };
document.addEventListener('selectionchange', () => { if (!pressing && owed.size && !selecting()) setTimeout(() => { if (!pressing && !selecting()) flush(); }, 60); });
export const whenFree = fn => (...a) => { if (pressing || selecting()) owed.set(fn, a); else fn(...a); };

/** 預設顯示的項目：第二天先顯示男團，男團全部打完改顯示社團；其他時候照項目順序第一個 */
export function defaultEv(s, D, pills, now = new Date()) {
  const ds = ((s && s.dates) || []).filter(Boolean);
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const has = n => D.events.some(e => e.name === n);
  const done = n => { let any = false, all = true; D.byId.forEach(m => { if (m.ev !== n) return; any = true; if (m.status !== 'done') all = false; }); return any && all; };
  if (ds.length >= 2 && iso >= ds[1]) {
    if (has('男團') && !done('男團')) return '男團';
    if (has('社團')) return '社團';
  }
  return pills.length ? pills[0].name : null;
}

/** 團體賽預賽互咬規則（大會台與即時賽程共用） */
export function tieRulesHtml() {
  return `<ol style="padding-left:22px;line-height:1.8;margin:8px 0">
    <li><b>勝場數</b>多者名次在前。</li>
    <li>勝場相同的隊伍，<b>只看他們彼此之間的比賽</b>，依序比：點數勝率（勝點／敗點）、局數勝率（勝局／敗局）、分數勝率（得分／失分）。</li>
    <li>全部都相同，由<b>裁判長抽籤</b>決定。</li>
  </ol>
  <div class="tiebox"><b>例：三隊各 1 勝 1 敗</b><br>A 3:0 勝 B、B 3:1 勝 C、C 3:2 勝 A。<br>點數：A 5:3、C 4:5、B 3:4，勝率 A &gt; C &gt; B，名次為 A、C、B。</div>`;
}

/** 勝場相同的隊伍怎麼分出高低：兩隊看對戰；三隊以上看第一個分得出來的勝率 */
function tieLine(ts, tot, why) {
  if (ts.length === 2) return why.find(l => l.startsWith('兩隊對戰')) || why[why.length - 1] || '';
  const val = (w, l) => (l === 0 ? (w ? Infinity : 0) : w / l), show = (w, l) => (l === 0 ? (w ? '全勝' : '0') : (w / l).toFixed(2));
  const same = [];
  for (const [k, label] of [['p', '點數'], ['g', '局數'], ['s', '分數']]) {
    const vs = ts.map(t => val(...tot[t][k]));
    if (new Set(vs.map(v => v.toFixed ? v.toFixed(6) : v)).size > 1) {
      const order = ts.slice().sort((a, b) => val(...tot[b][k]) - val(...tot[a][k]));
      const tail = why.filter(l => l.startsWith('兩隊對戰') || l.includes('抽籤'));
      // 前面的勝率相同時先說明，再寫用哪一個分出高低
      return `${same.length ? `${same.join('、')}勝率相同，` : ''}比${label}勝率：${order.map(t => `${t} ${show(...tot[t][k])}`).join(' > ')}${tail.length ? `；${tail.join('；')}` : ''}`;
    }
    same.push(label);
  }
  return '點數、局數、分數勝率都相同，由裁判長抽籤';
}
/** 某一組的名次怎麼算出來：勝場、勝場相同的隊伍彼此之間的比賽與勝率、最後名次 */
export function tieExplainHtml(e, g) {
  const rows = g.table.rows, done = g.matches.filter(m => m.confirmed);
  const r2 = (w, l) => (l === 0 ? (w ? '全勝' : '0') : (w / l).toFixed(2));
  const byW = [...new Set(rows.map(r => r.w))].sort((a, b) => b - a);
  let html = `<h3 style="margin:10px 0 4px">一、勝場數</h3><table class="list small"><thead><tr><th>隊伍</th><th>勝</th><th>敗</th></tr></thead><tbody>${rows.slice().sort((a, b) => b.w - a.w).map(r => `<tr><td>${esc(r.team)}</td><td>${r.w}</td><td>${r.l}</td></tr>`).join('')}</tbody></table>`;
  const CN = '一二三四五六七八九十';
  let n = 1;
  byW.forEach(w => {
    const ts = rows.filter(r => r.w === w).map(r => r.team);
    if (ts.length < 2) return;
    const among = done.filter(m => ts.includes(m.A.name) && ts.includes(m.B.name));
    const tot = Object.fromEntries(ts.map(t => [t, { p: [0, 0], g: [0, 0], s: [0, 0] }]));
    among.forEach(m => { const st = matchStats(m); ['p', 'g', 's'].forEach(k => { tot[m.A.name][k][0] += st[k][0]; tot[m.A.name][k][1] += st[k][1]; tot[m.B.name][k][0] += st[k][1]; tot[m.B.name][k][1] += st[k][0]; }); });
    const why = [...new Set(rows.filter(r => ts.includes(r.team)).flatMap(r => r.why || []))];
    html += `<h3 style="margin:14px 0 4px">${CN[n++]}、${w} 勝的 ${ts.length} 隊，只看彼此之間的比賽</h3>
      <ul class="small" style="margin:4px 0;padding-left:20px">${among.map(m => { const aw = m.winner === 'a'; return `<li>${esc(aw ? m.A.name : m.B.name)}　${m.score[aw ? 0 : 1]}:${m.score[aw ? 1 : 0]}　${esc(aw ? m.B.name : m.A.name)}</li>`; }).join('')}</ul>
      <table class="list small"><thead><tr><th>隊伍</th><th>點數</th><th>點數勝率</th><th>局數</th><th>分數</th></tr></thead><tbody>${ts.map(t => `<tr><td>${esc(t)}</td><td>${tot[t].p[0]}:${tot[t].p[1]}</td><td>${r2(...tot[t].p)}</td><td>${tot[t].g[0]}:${tot[t].g[1]}</td><td>${tot[t].s[0]}:${tot[t].s[1]}</td></tr>`).join('')}</tbody></table>
      <div class="tiebox" style="margin-top:6px">${esc(tieLine(ts, tot, why))}</div>`;
  });
  const lot = rows.some(r => r.lot && (g.rank.c === r.team || g.rank.r === r.team));
  html += `<h3 style="margin:14px 0 4px">${CN[n]}、名次</h3>${g.rank.c ? `<div>冠軍　<b>${esc(g.rank.c)}</b></div>` : ''}${g.rank.r ? `<div>亞軍　<b>${esc(g.rank.r)}</b></div>` : ''}${!g.rank.c && !g.rank.r ? '<div class="muted">大會尚未確認冠亞</div>' : ''}${lot ? '<div class="small muted">由裁判長抽籤決定</div>' : ''}`;
  return html;
}
