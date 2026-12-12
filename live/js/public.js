// 公開頁：桌況、賽程與成績
import { derive, sideText, EVENT_FULL, EVENT_ORDER, fmtTime, POINTS, gameWinner, ANN_ORDER, ANN_NAME, dayLabel } from './model.js';
import { slotOf } from './timetable.js';
import { toCn } from '../../js/util.js';
import { getState, subscribe, auth, onAuth, loadHistory } from './store.js';
import { esc, $, chip, board, header, names, lineName, icon, STATUS_TEXT, groupTables, callList, whenFree, defaultEv, tieRulesHtml, tieExplainHtml } from './ui.js';
import { bracketSvg } from './tree.js';
import { timetableHtml } from './ttview.js';

// 項目順序跟大會台一樣
const PILL_ORDER = ['男單', '女單', '男雙', '女雙', '男團', '女團', '社團'];
const byPill = list => list.slice().sort((a, b) => PILL_ORDER.indexOf(a.name) - PILL_ORDER.indexOf(b.name));
import { mergeHistory } from './history.js';
import { BOOK, bookHtml } from './book.js';
import { fbButton } from './feedback.js';
import { VIEW_ED, ARCHIVED } from './config.js';
import { mountContact, contactButton } from './contact.js';
mountContact();
// 失物招領：今年先不公開，明年啟用時把下方 header 的 extra 改回 lostButton() + fbButton()
import { lostButton, openLost } from './lost.js'; // eslint-disable-line no-unused-vars
import { sideTargets, followBtn, toggleFollow, followList, labelOf, pendingNotes, markSeen, noteHtml } from './follow.js';

let evPicked = false;
let tab = 'sched', curEv = null, hy = null, q = '', zoom = 1, detail = null, composing = false;
let D = null;
const TABS = [['sched', '賽程'], ['time', '時間表'], ['live', '桌況/廣播'], ['ann', '成績公告'], ['book', '秩序冊']];
const TAB_ICON = { book: 'book', sched: 'bracket', time: 'clock', ann: 'trophy', live: 'tables', hist: 'medal' };

function render() {
  const s = held(getState());
  // 決賽籤號要等大會台按「確定並公開」才顯示
  D = derive({ ...s, events: (s.events || []).map(e => (e.finalPub ? e : { ...e, finalPos: {} })) });
  $('#top').innerHTML = header(s, '即時賽程', [['線上點單', 'lineup.html']], { extra: fbButton() + contactButton() });
  if (tab === 'time' && !s.sched) tab = 'sched';
  $('#tabs').innerHTML = TABS.filter(([k]) => k !== 'time' || s.sched).map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${icon(TAB_ICON[k])}<span>${t}</span></button>`).join('');
  // 還沒自己選項目時跟著預設走（第二天男團打完自動換社團）
  if (!evPicked || !curEv || !D.events.some(e => e.name === curEv)) curEv = D.events[0] ? defaultEv(s, D, byPill(D.events)) : null;
  // 搜尋框只建立一次，之後只更新下方內容（重畫輸入框會打斷注音等輸入法）
  if (!$('#q')) $('#main').innerHTML = `${VIEW_ED ? `<div class="edbar">${icon('book')}<span>第${toCn(VIEW_ED)}屆紀錄</span><span class="spacer"></span><a href="./">回到本屆</a></div>` : ''}<label class="sbox">${icon('search')}<input id="q" class="search" type="search" placeholder="學校、隊名或姓名"></label><div style="height:12px"></div><div id="content"></div>`;
  if ($('#q').value !== q && !composing) $('#q').value = q;
  // 搜尋只在賽程、成績公告、桌況出現，各自只找當頁的內容
  $('.sbox').style.display = tab === 'time' || tab === 'book' ? 'none' : '';
  // 秩序冊：整頁顯示每一頁的圖片，資料更新時不重畫
  $('#main').classList.toggle('bookmode', tab === 'book');
  if (tab === 'book') { if (!$('.bkpages')) { $('#content').innerHTML = bookHtml(false); watchBook(); } drawDetail(); drawNotes(); return; }
  $('#q').placeholder = '學校、隊名或姓名';
  const key = tab === 'time' ? '' : q.trim();
  $('#content').innerHTML = tab === 'ann' ? viewAnn(s, key) : !D.events.length ? `<div class="panel"><p class="muted">${auth.loaded ? '賽程尚未公布。' : '讀取中。'}</p></div>`
    : tab === 'live' ? viewLive(s, key) : tab === 'time' ? viewTime(s) : howto() + (key ? viewSearch(s, key) : followed() + viewSched());
  drawDetail(); drawNotes();
}

// ---------------- 追蹤隊伍與選手 ----------------
let howOpen = false;
// LINE 內建瀏覽器的儲存空間和手機瀏覽器分開，關掉就可能消失：追蹤說明先請他改用瀏覽器開啟
const inLine = /\bLine\//i.test(navigator.userAgent);
const howto = () => `<details class="panel flat howto" ${howOpen ? 'open' : ''}><summary>如何追蹤隊伍與選手的賽程？</summary>
  <ol>${inLine ? '<li>按右下角「⋯」→「以瀏覽器開啟」</li>' : ''}<li>搜尋隊伍與選手</li><li>按下追蹤按鈕</li><li>當廣播到你追蹤的隊伍與選手時，會跳出通知與桌次在你的「即時賽程」頁面上</li></ol>
  <p class="small muted">PS 不是手機通知唷，要開著這個頁面才會看到。</p></details>`;
document.addEventListener('toggle', ev => { const c = ev.target.classList; if (!c || !c.contains('howto')) return; if (c.contains('folw')) folOpen = ev.target.open; else howOpen = ev.target.open; }, true);
/** 已追蹤的清單（賽程分頁上方） */
let folOpen = false;
function followed() {
  const l = followList();
  return l.length ? `<details class="panel flat howto folw" ${folOpen ? 'open' : ''}><summary>追蹤中（${l.length}）</summary><div class="fwrap" style="margin-top:8px">${l.map(k => followBtn({ key: k, label: labelOf(k) })).join('')}</div></details>` : '';
}
/** 出賽通知：已廣播、追蹤中的隊伍或選手，一次跳一則 */
function drawNotes() {
  let host = $('#fnote');
  if (!host) { host = document.createElement('div'); host.id = 'fnote'; document.body.appendChild(host); }
  const n = D ? pendingNotes(getState().pcalls, D)[0] : null;
  const ts = n ? String(n.c.ts) : '';
  if (host.dataset.ts === ts) return;
  host.dataset.ts = ts;
  host.innerHTML = n ? noteHtml(n) : '';
  if (n) { try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* 不支援震動 */ } }
}

/** 秩序冊：捲動時更新目前頁碼 */
function watchBook() {
  const cur = $('#bkcur');
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && cur) cur.textContent = `${e.target.dataset.pg} / ${BOOK.pages}`; }), { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll('.bkpages img').forEach(x => io.observe(x));
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-bkmenu],[data-bkgo]');
  const nav = $('.bknav');
  if (!b) { if (nav && !nav.hidden && !ev.target.closest('.bknav')) { nav.hidden = true; $('[data-bkmenu]').setAttribute('aria-expanded', 'false'); } return; }
  if ('bkmenu' in b.dataset) { nav.hidden = !nav.hidden; b.setAttribute('aria-expanded', String(!nav.hidden)); return; }
  const pg = document.getElementById(`bk${b.dataset.bkgo}`);
  nav.hidden = true; $('[data-bkmenu]').setAttribute('aria-expanded', 'false');
  if (pg) window.scrollTo({ top: pg.getBoundingClientRect().top + window.scrollY - $('.bkbar').offsetHeight - 4 });
});

/** 大會台的廣播：只顯示最新一則，按「查看更多」再列出前 4 則 */
let callsOpen = false;
/** 大會按「已廣播」才公開：還沒廣播的場次不顯示桌次（裁判已經開始記分的除外），開賽時間以按「已廣播」的時間為準 */
function held(s) {
  const pc = s.pcalls || [], wait = new Set(pc.filter(c => !c.done).map(c => c.mid)), at = new Map();
  pc.forEach(c => { if (c.done && !at.has(c.mid)) at.set(c.mid, c.done); });
  if (!wait.size && !at.size) return s;
  const sc = g => g && g[0] !== '' && g[0] != null;
  const m = { ...s.m };
  Object.keys(m).forEach(id => {
    const x = m[id]; if (!x) return;
    const begun = x.fin || (x.g || []).some(sc) || (x.pts || []).some(p => p && (p.g || []).some(sc));
    if (wait.has(id) && !at.has(id) && !begun) m[id] = { ...x, tables: [], start: null };
    else if (at.has(id)) m[id] = { ...x, start: at.get(id) };
  });
  return { ...s, m };
}
function viewCalls(s, key) {
  const html = callList((s.pcalls || []).filter(c => c.done).map(c => ({ ...c, ts: c.done })).sort((a, b) => a.ts - b.ts), D, { max: callsOpen || key ? 5 : 1, filter: ({ c, m }) => !key || (m ? hit(m, key) : String(c.text).includes(key)) });
  const more = !key && (s.pcalls || []).filter(c => c.done).length > 1;
  return html ? `<div class="panel bc"><h2>廣播</h2>${html}${more ? `<button class="bcmore" data-callsmore>${callsOpen ? '收合' : '查看更多'}</button>` : ''}</div>` : '';
}
function viewLive(s, key) {
  return `${s.notice ? `<div class="call">${esc(s.notice)}</div>` : ''}${viewCalls(s, key)}${board(s, D, key ? { match: m => hit(m, key) } : {})}`;
}

/** 賽程時間表：每天一張表，列是時段、欄是項目 */
const viewTime = s => timetableHtml(s, { flat: true });

/** 成績公告：大會公布前只列出空格 */
/**
 * 成績公告：本屆（大會台公布的名次）與歷屆名次合在一起，上方用年份切換。
 * 本屆沒公布任何項目時，仍顯示空的公告表並註明「成績尚未公布」。
 */
let savedHist = null, histLoading = false;
function pastYears(s) {
  if (savedHist === null && !histLoading) {
    histLoading = true;
    loadHistory().then(h => { savedHist = h; }).catch(() => { savedHist = {}; }).finally(() => { histLoading = false; render(); });
  }
  return mergeHistory(savedHist, null).filter(y => y.edition !== s.edition);
}
function viewAnn(s, key) {
  const mark = v => (key && v && v.includes(key) ? esc(v).split(esc(key)).join(`<mark>${esc(key)}</mark>`) : esc(v || ''));
  const line = (l, v) => `<div class="al"><span class="ak">${l}：</span><span>${mark(v)}</span></div>`;
  const grid = list => `<div class="agrid">${list.map(([ev, r]) => `<div class="ab"><h3>${ANN_NAME[ev]}</h3>${r.map(([l, v]) => line(l, v)).join('')}</div>`).join('')}</div>`;
  // 本屆
  const pub = s.podium || {};
  const rows = ev => { const p = pub[ev] || {}; return [['冠軍', p.c], ['亞軍', p.r], ['季軍', p.s1], ['季軍', p.s2]]; };
  const any = ANN_ORDER.some(ev => rows(ev).some(([, v]) => v));
  const curList = ANN_ORDER.map(ev => [ev, key ? rows(ev).filter(([, v]) => v && v.includes(key)) : rows(ev)]).filter(([, r]) => r.length);
  const current = () => `<div class="panel ann"><h2>${esc(s.annTitle || '成績公告')}</h2>
    ${!any && !key ? '<p class="muted" style="text-align:center;margin:4px 0 12px">成績尚未公布</p>' : ''}${curList.length ? grid(curList) : '<p class="muted small" style="text-align:center">查無相關成績。</p>'}</div>`;
  // 歷屆
  const past = pastYears(s);
  const pastPanel = y => {
    const evs = ANN_ORDER.map(ev => [ev, (y.p[ev] || []).filter(([, v]) => !key || v.includes(key))]).filter(([, r]) => r.length);
    const ed = ARCHIVED.find(n => `第${toCn(n)}屆` === y.edition);
    return evs.length ? `<div class="panel ann"><div class="row"><h2 style="margin:0">${y.year} ${esc(y.edition)}</h2><span class="spacer"></span>${ed ? `<a class="btn ghost sm" href="./?ed=${ed}">${icon('bracket')}當年賽程</a>` : ''}</div><div style="height:10px"></div>${grid(evs)}</div>` : '';
  };
  if (key) {
    const out = (curList.length ? current() : '') + past.map(pastPanel).join('');
    return out || '<div class="panel"><p class="muted small" style="text-align:center">查無相關成績。</p></div>';
  }
  const thisYear = Number(String((s.dates || [])[0] || '').slice(0, 4)) || new Date().getFullYear();
  const sel = past.find(y => y.year === hy);
  return `<div class="pills annyears" style="margin-bottom:12px"><button class="${sel ? '' : 'on'}" data-hy="cur">${thisYear} 本屆</button>${past.map(y => `<button class="${y === sel ? 'on' : ''}" data-hy="${y.year}">${y.year}</button>`).join('')}</div>
    ${sel ? pastPanel(sel) : current()}`;
}

const shown = m => m.status !== 'wait' && m.status !== 'ready';
function viewSched() {
  const e = D.events.find(x => x.name === curEv);
  const groups = e.team ? groupTables(e, shown, { explain: true }) : '';
  const ko = e.team ? e.matches.filter(m => m.stage === 'F') : e.matches;
  const t = bracketSvg(ko, e.team, { pos: true });
  const tree = t.svg ? `<div class="panel flat"><div class="row"><h2 style="margin:0">${e.team ? '決賽' : '籤表'}</h2><span class="spacer"></span>
      <button class="btn ghost sm" data-zoom="-1" aria-label="縮小" title="縮小">${icon('zoomOut')}</button><button class="btn ghost sm" data-zoom="1" aria-label="放大" title="放大">${icon('zoomIn')}</button></div>
    <div class="treebox" style="margin-top:10px">${t.svg.replace(/width="[\d.]+" height="[\d.]+"/, `width="${Math.round(t.width * zoom)}" height="${Math.round(t.height * zoom)}"`)}</div></div>` : '';
  const pre = groups ? `<div class="panel flat"><div class="row" style="margin-bottom:8px"><h2 style="margin:0">預賽</h2><span class="spacer"></span><button class="btn ghost sm" data-tierules>互咬計算規則</button></div>${groups}</div>` : '';
  // 決賽籤表公開後排到預賽上面
  const pub = e.team && (getState().events || []).some(x => x.name === e.name && x.finalPub);
  return `<div class="pills" style="margin-bottom:12px">${byPill(D.events).map(x => `<button class="${x.name === curEv ? 'on' : ''}" data-ev="${x.name}">${x.name}</button>`).join('')}</div>
    ${pub ? tree + pre : pre + tree}`;
}

/** 搜尋：空白分開的每個詞都要出現（「陽明交大 綠」也找得到「陽明交大綠」）；學校、隊名、姓名，團體賽開賽後也找排點 */
/** 互咬計算規則視窗（點空白處或叉叉關閉） */
function tieRules(on) {
  let h = document.getElementById('tiem');
  if (!h) { h = document.createElement('div'); h.id = 'tiem'; document.body.append(h); }
  // on 為「項目|組別」時顯示該組名次怎麼算
  let title = '互咬計算規則', body = on ? tieRulesHtml() : '';
  if (typeof on === 'string') { const [ev, L] = on.split('|'); const e = D.events.find(x => x.name === ev), g = e && e.groups.find(x => x.letter === L); if (!g) return; title = `${ev} ${L} 組名次計算`; body = tieExplainHtml(e, g); }
  h.innerHTML = on ? `<div class="modal-bg" data-tiebg><div class="modal" style="width:min(560px,100%)"><div class="row"><h2 style="margin:0">${esc(title)}</h2><span class="spacer"></span><button class="btn ghost sm" data-tieclose aria-label="關閉">${icon('close')}</button></div>${body}</div></div>` : '';
  const bg = h.querySelector('[data-tiebg]'); if (bg) bg.onclick = ev => { if (ev.target === bg) tieRules(false); };
  const x = h.querySelector('[data-tieclose]'); if (x) x.onclick = () => tieRules(false);
}
const terms = key => key.split(/\s+/).filter(Boolean);
const sideHit = (x, ts) => !!x && ts.every(t => `${x.school || ''}${x.name || ''}`.replace(/\s/g, '').includes(t));
function hit(m, key) {
  const ts = terms(key);
  return [m.A, m.B].some(x => sideHit(x, ts)) ||
    (m.team && m.rec.lineup && (m.rec.start || shown(m)) && ts.every(t => JSON.stringify(m.rec.lineup).includes(t)));
}
let searchEv = null; // 搜尋結果只看某個項目；null 是全部
/** 一邊的名字：團體賽隊名一行；個人賽校名、姓名分兩行 */
const sideCell = (m, x) => { if (m.team || !x || !x.name) return `<span class="nw">${esc(sideText(x, m.team))}</span>`; return `<span class="sside"><span class="muted">${esc(x.school || '')}</span><span>${esc(x.name)}</span></span>`; };
function viewSearch(s, key) {
  const all = [...D.byId.values()].filter(m => hit(m, key));
  const evs = byPill(D.events).filter(e => all.some(m => m.ev === e.name)).map(e => e.name);
  if (searchEv && !evs.includes(searchEv)) searchEv = null;
  const list = searchEv ? all.filter(m => m.ev === searchEv) : all;
  const ts = terms(key);
  const when = m => { const x = slotOf(s.sched, m); return x ? `${esc(dayLabel(s, x.d, x.day))}<br>${x.s}-${x.e}` : ''; };
  // 搜尋到的隊伍與選手，可以按追蹤
  const tg = new Map();
  list.forEach(m => [m.A, m.B].forEach(x => { if (sideHit(x, ts)) sideTargets(m, x).forEach(t => tg.set(t.key, t)); }));
  const pills = evs.length > 1 ? `<div class="pills" style="margin-bottom:10px"><button class="${searchEv ? '' : 'on'}" data-sev="">全部</button>${evs.map(e => `<button class="${e === searchEv ? 'on' : ''}" data-sev="${e}">${e}</button>`).join('')}</div>` : '';
  const fol = tg.size ? `<div class="fwrap" style="margin-bottom:12px"><span class="small muted">追蹤</span>${[...tg.values()].map(followBtn).join('')}</div>` : '';
  return `${pills}${fol}<div class="panel"><h2>「${esc(key)}」的場次（${list.length}）</h2>
    ${list.length ? `<table class="list srch"><tbody>${list.map(m => `<tr class="click" data-mid="${esc(m.id)}"><td class="sev"><b>${m.ev}</b><span class="nw">${esc(m.no)}</span></td>
      <td><div class="snm ${m.team ? 'st' : 'si'}">${sideCell(m, m.A)}<span class="vs">vs</span>${sideCell(m, m.B)}</div></td>
      <td class="swh">${shown(m) ? `<b>${m.score[0]}:${m.score[1]}</b><br>` : ''}${m.status === 'playing' ? `<span class="tchip">第 ${m.tables.join('、')} 桌</span>` : m.status === 'done' || m.status === 'reported' ? '' : `<span class="small">${when(m)}</span>`}</td></tr>`).join('')}</tbody></table>` : '<p class="muted small">查無相關場次。</p>'}</div>`;
}

/** 單場明細：個人賽各局比分；團體賽各點選手與比分（開賽後才顯示排點） */
function drawDetail() {
  const host = $('#modal');
  const m = detail && D.byId.get(detail);
  if (!m) { host.hidden = true; host.innerHTML = ''; return; }
  const games = g => (g || []).filter(x => x && x[0] !== '' && x[0] != null && x[1] !== '' && x[1] != null).map(x => `${esc(x[0])}:${esc(x[1])}`).join('　');
  const wo = m.rec.wo; // 'a'：A 勝（B 棄權）
  const block = (title, an, bn, r, gs) => `<div class="drow ${r.a + r.b || r.winner || wo ? '' : 'idle'}"><div class="dn r ${r.winner === 'a' ? 'w' : ''}">${an}</div>
    <div class="dc"><div class="small muted">${title}</div><div class="ds">${r.a + r.b || r.winner ? `${r.a} : ${r.b}` : wo ? '' : '<span class="small muted">未進行</span>'}</div></div>
    <div class="dn ${r.winner === 'b' ? 'w' : ''}">${bn}</div><div class="dg">${gs}</div></div>`;
  const stack = v => (Array.isArray(v) ? v.filter(Boolean).map(esc).join('<br>') : esc(v || ''));
  let body;
  if (m.team) {
    // 排點在開賽後（已派桌或已有比分）才公開
    const lu = m.rec.start || shown(m) ? (m.rec.lineup || {}) : {};
    body = `<div class="dlist">${POINTS.map((p, i) => block(`第${'一二三四五'[i]}點`, stack((lu.a || [])[i]), stack((lu.b || [])[i]), m.result.pts[i], games(((m.rec.pts || [])[i] || {}).g))).join('')}</div>`;
  } else {
    // 個人賽：各局由上往下排列，同記分時的樣子
    const gs = wo ? [] : (m.rec.g || []).filter(x => x && x[0] !== '' && x[0] != null && x[1] !== '' && x[1] != null);
    body = gs.length ? `<table class="dgv">${gs.map((g, i) => { const w = gameWinner(g); return `<tr><td class="${w === 'a' ? 'w' : ''}">${esc(g[0])}</td><td class="gl">:</td><td class="${w === 'b' ? 'w' : ''}">${esc(g[1])}</td></tr>`; }).join('')}</table>` : '';
  }
  const nm = k => { const x = k === 'a' ? m.A : m.B; const lost = wo && wo !== k; const t = String(sideText(x, m.team) || ''), sp = m.team ? -1 : t.indexOf(' ');
    // 個人賽：校名一行、姓名一行（雙打保留斜線）
    return `<span class="${lost ? 'lost' : ''}">${sp > 0 ? `${esc(t.slice(0, sp))}<br>${esc(t.slice(sp + 1))}` : esc(t)}</span>${lost ? '<span class="wo-tag">棄權</span>' : ''}`; };
  host.hidden = false;
  host.innerHTML = `<div class="modal-bg"><div class="modal" style="width:min(640px,100%)"><div class="row"><h2>${EVENT_FULL[m.ev]} ${esc(m.no)}</h2>${m.status === 'playing' ? `<span class="tchip">第 ${m.tables.join('、')} 桌</span>` : ''}<span class="spacer"></span><button class="btn ghost sm" data-close aria-label="關閉" title="關閉">${icon('close')}</button></div>
    <div class="duel"><div class="n r">${nm('a')}</div><div class="s">${shown(m) ? `${m.score[0]} : ${m.score[1]}` : 'vs'}</div><div class="n">${nm('b')}</div></div>${shown(m) ? body : ''}</div></div>`;
}

document.addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (b) {
    if (b.dataset.follow) { toggleFollow(b.dataset.follow); render(); }
    else if (b.dataset.sev !== undefined) { searchEv = b.dataset.sev || null; render(); }
    else if (b.dataset.fseen) { markSeen(Number(b.dataset.fseen)); drawNotes(); }
    else if (b.dataset.tab) { tab = b.dataset.tab; q = ''; render(); }
    else if (b.dataset.callsmore !== undefined) { callsOpen = !callsOpen; render(); }
    else if (b.dataset.hy) { hy = b.dataset.hy === 'cur' ? null : Number(b.dataset.hy); render(); }
    else if (b.dataset.ev) { curEv = b.dataset.ev; evPicked = true; render(); }
    else if ('lost' in b.dataset) openLost();
    else if ('tierules' in b.dataset) tieRules(true);
    else if (b.dataset.tiegrp) tieRules(b.dataset.tiegrp);
    else if ('tieclose' in b.dataset) tieRules(false);
    else if (b.dataset.zoom) { zoom = Math.min(1.6, Math.max(0.4, zoom + 0.2 * Number(b.dataset.zoom))); render(); }
    else if ('close' in b.dataset) { detail = null; drawDetail(); }
    return;
  }
  if (ev.target.classList.contains('modal-bg')) { detail = null; drawDetail(); return; }
  const t = ev.target.closest('[data-mid]');
  if (t) { detail = t.dataset.mid; drawDetail(); }
});
document.addEventListener('compositionstart', ev => { if (ev.target.id === 'q') composing = true; });
document.addEventListener('compositionend', ev => { if (ev.target.id === 'q') { composing = false; q = ev.target.value; render(); } });
document.addEventListener('input', ev => { if (ev.target.id === 'q' && !composing && !ev.isComposing) { q = ev.target.value; render(); } });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && detail) { detail = null; drawDetail(); } });
const bg = whenFree(() => render());
subscribe(bg);
onAuth(bg);
setInterval(bg, 30000);
render();
