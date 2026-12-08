// 裁判頁：輸入姓名、選球桌、記錄每局比分、回報未到
import { derive, sideText, EVENT_FULL, POINTS, gameInvalid, gameWinner, fmtTime } from './model.js';
import { getState, subscribe, updateMatch, onAuth, refUnlock, writePaths, LOCAL, auth, refConnect, setPresence } from './store.js';
import { esc, $, $$, icon, toast, tableMap, header, lineName, whenFree } from './ui.js';
import { trackGameEdits, glogAdd } from './glog.js';
import { bigPad } from './sigpad.js';

const NAME_KEY = 'jdb-ref-name';
let name = localStorage.getItem(NAME_KEY) || '';
let table = null, point = null, swapAsk = false;
let curMid = null; // 正在記錄的場次：大會判棄權或完賽後，用來顯示通知
let signing = null; // 比賽結束後的勝方簽名：{ mid }，簽名時背景更新不重畫，避免簽名被清掉
const sigBack = {};  // 按「返回修改比分」時的比分；比分沒改就不再自動跳出簽名
let D = null;
// 裁判密碼：輸入一次就記在這台手機，大會台更換密碼後才要重新輸入
const PASS_KEY = 'jdb-ref-pass';
const loadPass = () => { try { return JSON.parse(localStorage.getItem(PASS_KEY) || 'null'); } catch (e) { return null; } };
let pass = loadPass(), synced = false, presKey = '', claimTried = '';
const needPass = s => !!s.refgen && !(pass && pass.gen === s.refgen);
const inLine = /\bLine\//i.test(navigator.userAgent);
// 學校和選手姓名分兩行（雙打名字比較長）
const two = t => { const x = String(t || '').trim(), i = x.indexOf(' '); return i > 0 ? `${esc(x.slice(0, i))}<br>${esc(x.slice(i + 1))}` : esc(x); };

function render() {
  const s = getState();
  D = derive(s);
  $('#top').innerHTML = header(s, '裁判紀錄區', []);
  // 換了手機或清除資料時，用記下的密碼重新取得記分權限
  // 沒設密碼時，填好姓名才連線；有密碼時由輸入密碼（或記住的密碼）連線
  if (!LOCAL && auth.refgenChecked && !s.refgen && name) refConnect(true);
  // 目前連線名單：姓名與所在球桌
  if (`${name}|${table}` !== presKey) { presKey = `${name}|${table}`; setPresence({ n: name, t: table ?? '' }); }
  if (!LOCAL && s.refgen && pass && pass.gen === s.refgen && !synced) { synced = true; refUnlock(pass.code).catch(() => { pass = null; try { localStorage.removeItem(PASS_KEY); } catch (e) { /* 略過 */ } render(); }); }
  const tip = inLine ? `<div class="alertbox" style="margin-bottom:10px">目前是 LINE 內建瀏覽器，請按右下角「⋯」→「以瀏覽器開啟」。</div>` : '';
  $('#main').innerHTML = tip + (needPass(s) || !name ? viewName(s) : table == null ? viewTables(s) : viewMatch());
  if (name && table != null) refresh();
  initPad();
}

function viewName(s) {
  const np = needPass(s);
  return `<div class="panel"><h2>${np ? '裁判密碼與姓名' : '裁判姓名'}</h2>
    ${np ? `<input id="rp" type="text" inputmode="numeric" autocomplete="off" placeholder="裁判密碼" style="width:100%;font-size:18px;padding:8px;margin-bottom:8px">` : ''}
    <div class="row"><input id="rn" type="text" placeholder="請輸入全名" value="${esc(($('#rn') && $('#rn').value) || name)}" style="flex:1;font-size:18px;padding:8px"><button class="btn" data-setname>開始</button></div></div>`;
}
function viewTables(s) {
  return `<div class="panel"><div class="row"><h2 style="margin:0">請選擇球桌</h2><span class="spacer"></span><span class="small muted">裁判：${esc(name)}</span><button class="btn ghost sm" data-rename>更改</button></div>
    ${tableMap(s, D, { tag: 'button' })}</div>`;
}
/**
 * 目前正在記錄的場次。已打完、還沒簽名送出的場次，大會可能已經把下一場派到同一桌；
 * 裁判畫面要繼續對著原本那場（curMid），不能被新派的場次蓋掉，否則比分、簽名會寫到別場。
 * 原本那場被大會完賽或判棄權時回傳 null，畫面顯示大會通知。
 */
function curX() {
  const x = D.tables.get(table);
  // 重新整理或重新點這桌：自己記錄、已打完還沒送出的場次優先（大會可能已經派下一場到這桌）
  if (!curMid) {
    const mine = [...D.byId.values()].find(m => m.status === 'reported' && !m.rec.fin && m.tables.map(Number).includes(Number(table)) && name && (m.rec.refs || {})[table] === name);
    if (mine && !(x && x.m.id === mine.id)) { curMid = mine.id; return { m: mine, point: null, idle: false }; }
  }
  if (!curMid || (x && x.m.id === curMid)) return x;
  const m = D.byId.get(curMid);
  if (!m) return x;
  if (m.rec.fin) return null;
  if ((m.status === 'playing' || m.status === 'reported') && m.tables.map(Number).includes(Number(table))) return { m, point: null, idle: false };
  return x;
}
function viewMatch() {
  const x = curX();
  const back = `<button class="btn ghost sm" data-back>返回球桌列表</button>`;
  if (!x) {
    // 大會台判棄權或直接完賽：告訴裁判這場已經結束
    const pm = curMid && D.byId.get(curMid);
    if (pm && pm.rec.wo && pm.rec.woBy) { const lose = sideText(pm.rec.wo === 'a' ? pm.B : pm.A, pm.team), win = sideText(pm.rec.wo === 'a' ? pm.A : pm.B, pm.team);
      return `<div class="panel"><h2>大會通知</h2><p style="font-size:17px">大會已判 ${esc(lose)} 棄權，${esc(win)} 晉級，本場結束。</p><div class="row"><span class="spacer"></span><button class="btn" data-back>收到</button></div></div>`; }
    if (pm && pm.rec.fin && pm.rec.finBy) return `<div class="panel"><h2>大會通知</h2><p style="font-size:17px">大會台已將 ${esc(pm.no)} 完賽，本場結束。</p><div class="row"><span class="spacer"></span><button class="btn" data-back>收到</button></div></div>`;
    return `<div class="panel"><div class="row"><h2 style="margin:0">第 ${table} 桌</h2><span class="spacer"></span>${back}</div><p class="muted">此桌目前沒有進行中的場次。</p></div>`;
  }
  const m = x.m;
  curMid = m.id;
  // 點進這桌就登記為本桌裁判，大會台馬上看得到；已有別人登記時不動（走接手流程）
  if (name && !otherRef(m) && (m.rec.refs || {})[table] !== name && !m.rec.fin && claimTried !== `${m.id}|${table}`) {
    claimTried = `${m.id}|${table}`;
    const id = m.id;
    setTimeout(() => updateMatch(id, r => claim(r)));
  }
  if (signing && signing.mid === m.id) return signView(m, back);
  // 大會判棄權：請勝方簽名後送出
  if (m.rec.wo) {
    const lose = sideText(m.rec.wo === 'a' ? m.B : m.A, m.team), win = sideText(m.rec.wo === 'a' ? m.A : m.B, m.team);
    return `<div class="panel"><div class="row"><h2 style="margin:0">第 ${table} 桌</h2><span class="spacer"></span>${back}</div><div class="small muted">${EVENT_FULL[m.ev]} ${esc(m.no)}</div>
      <div class="alertbox" style="margin-top:10px;font-size:17px">大會${m.rec.woBy ? ` ${fmtTime(m.rec.woBy.ts)}` : ''} 已判 <b>${esc(lose)}</b> 棄權，<b>${esc(win)}</b> 晉級</div>
      <button class="btn yellow" data-done id="donebtn" style="width:100%;justify-content:center;padding:10px;margin-top:10px">${icon('check')}<span>本場結束，勝方簽名</span></button></div>`;
  }
  const lu = m.rec.lineup || {};
  const an = sideText(m.A, m.team), bn = sideText(m.B, m.team);
  const head = `<div class="panel"><div class="row"><h2 style="margin:0">第 ${table} 桌</h2><span class="spacer"></span>${back}</div>
    <div class="small muted">${EVENT_FULL[m.ev]} ${esc(m.no)}</div>
    <div class="duel"><div class="n r">${two(an)}</div><div class="s" id="tot"></div><div class="n">${two(bn)}</div></div></div>`;
  // 未到回報：在選擇點的頁面回報整隊；進入某一點後回報該點的選手
  const absentPanel = pi => {
    const hold = pi == null ? m.rec : (((m.rec.pts || [])[pi]) || {});
    const ab = hold.absent || {};
    const who = k => { const S = sideText(k === 'a' ? m.A : m.B, m.team); if (pi == null) return S; const n = lineName(lu[k], pi); return n ? `${S} ${n}` : S; };
    const key = pi == null ? 'm' : pi;
    return `<div class="panel"><h2>${pi == null ? '未到回報' : `第${'一二三四五'[pi]}點 未到回報`}</h2>
      ${ab.a || ab.b ? `<div class="alertbox">已回報：${esc([ab.a ? who('a') : '', ab.b ? who('b') : ''].filter(Boolean).join('、'))} 未到${ab.called ? `<br><span class="small muted">（大會 ${(ab.calls || [ab.called]).map(fmtTime).join('、')} 已廣播）</span>` : ''}${ab.req ? `<br><b>${fmtTime(ab.req)} 已申請棄權，等待大會判定</b>` : ''}</div>
        <div class="row"><button class="btn ghost" data-absent="none|${key}">${icon('check')}已到場，取消回報</button>${ab.called && !ab.req && pi == null ? `<button class="btn ghost danger" data-woreq>申請棄權</button>` : ''}</div>`
        : `<div class="row"><button class="btn ghost" data-absent="a|${key}">${esc(who('a'))} 未到</button><button class="btn ghost" data-absent="b|${key}">${esc(who('b'))} 未到</button><button class="btn ghost" data-absent="both|${key}">雙方未到</button></div>`}</div>`;
  };
  // 請求其他裁判支援替換：有急事、去廁所、輪到自己比賽
  const sw = (m.rec.swap || {})[table];
  const swapPanel = `<div class="panel"><h2>我需要其他裁判來替換我</h2>${sw && sw.by === name
    ? `<div class="alertbox">${fmtTime(sw.ts)} 已請求其他裁判支援替換（${esc(sw.why)}）${sw.sent ? `<br><b>大會台 ${fmtTime(sw.sent)} 已派出替換裁判</b>，請在原地等候交接。` : '<br>等待大會台派出替換裁判。'}</div><button class="btn plain" data-swapcancel>取消請求</button>`
    : swapAsk ? `<div class="swapbtns">${['要去廁所', '輪到我比賽', '有急事'].map(w => `<button class="btn ghost" data-swap="${w}">${w}</button>`).join('')}</div><button class="btn plain" data-swapno style="margin-top:8px">取消</button>`
    : `<button class="btn ghost" data-swapask>請求支援</button>`}</div>`;
  const other = otherRef(m);
  if (other) {
    const was = (m.rec.reflog || []).some(e => Number(e.t) === table && e.n === name);
    // 原裁判請求支援、大會已派人：直接接手；其他情況要原裁判或大會台同意
    const sent = sw && sw.sent, tk = (m.rec.tkreq || {})[table], mine = tk && tk.by === name;
    const body = sent ? `<div class="row"><span class="spacer"></span><button class="btn" data-takeover>我是接手裁判</button></div>`
      : mine && !tk.no ? `<div class="alertbox">${fmtTime(tk.ts)} 已請求接手，等待 ${esc(other)} 或大會台同意</div><button class="btn plain" data-tkcancel>取消請求</button>`
      : `${mine && tk.no ? `<div class="alertbox">${esc(tk.noBy || other)} ${fmtTime(tk.no)} 沒有同意接手</div>` : ''}<div class="row"><span class="spacer"></span><button class="btn" data-tkreq>${was ? '請求接回' : '請求接手'}</button></div>`;
    return `${head}<div class="panel"><h2>${was ? `本桌已由 ${esc(other)} 接手` : `本桌目前由 ${esc(other)} 記錄`}</h2>${body}</div>`;
  }
  // 有人請求接手本桌：原裁判可以同意或拒絕
  const tk = (m.rec.tkreq || {})[table];
  const askPanel = tk && !tk.no && tk.by !== name ? `<div class="panel" id="tkask"><div class="alertbox"><b>${esc(tk.by)}</b> ${fmtTime(tk.ts)} 請求接手第 ${table} 桌</div>
    <div class="row"><button class="btn ghost" data-tkno>拒絕</button><span class="spacer"></span><button class="btn" data-tkok>同意，交給 ${esc(tk.by)}</button></div></div>` : '';
  if (m.team && point == null) {
    const def = x.point;
    return `${askPanel}${head}<div class="panel"><h2>請選擇要記錄的點</h2>
      ${POINTS.map((p, i) => { const r = m.result.pts[i]; const pt = (m.rec.pts || [])[i] || {};
        return `<button class="tcell ptsel ${r.winner ? 'fin' : def === i ? 'busy' : ''}" style="margin-bottom:6px" data-point="${i}"><span class="t">${i + 1}</span>
          <span class="who">第${'一二三四五'[i]}點${pt.table ? ` <span class="tchip ${Number(pt.table) !== Number(table) && !r.winner ? 'away' : ''}">第 ${pt.table} 桌${Number(pt.table) !== Number(table) && !r.winner ? '比賽中' : ''}</span>` : ''}<br>${esc(lineName(lu.a, i))} vs ${esc(lineName(lu.b, i))}</span>
          <span class="mins"><span class="big">${r.a}:${r.b}</span></span></button>`; }).join('')}</div>${absentPanel(null)}${swapPanel}`;
  }
  const games = m.team ? (((m.rec.pts || [])[point] || {}).g || []) : (m.rec.g || []);
  const pa = m.team ? lineName(lu.a, point) : an, pb = m.team ? lineName(lu.b, point) : bn;
  return `${askPanel}${head}<div class="panel">
    <div class="row"><h2 style="margin:0">${m.team ? `第${'一二三四五'[point]}點` : '各局比分'}</h2><span class="spacer"></span>${m.team ? '<button class="btn ghost sm" data-points>選擇其他點</button>' : ''}</div>
    ${m.team && m.result.winner && !m.result.pts[point].winner ? `<div class="alertbox" style="margin-top:8px">${esc(sideText(m.result.winner === 'a' ? m.A : m.B, true))} 已獲勝，${m.stage === 'P' ? '預賽這一點仍要打完' : '打完這一局即可按「本場結束」'}</div>` : ''}
    <div class="gamerow small muted" style="margin-top:8px"><span></span><span class="gname" data-gn="a">${two(pa)}</span><span class="gname" data-gn="b">${two(pb)}</span><span></span></div>
    ${(() => { const sv = (m.team ? ((m.rec.pts || [])[point] || {}).sv : m.rec.sv) || {}; const ck = (k, sd, on) => `<label class="ckc"><input type="checkbox" data-${k}="${sd}" ${on ? 'checked' : ''}>${k === 'to' ? `<span class="small muted" data-tot="${sd}">${on > 1 ? fmtTime(on) : ''}</span>` : ''}</label>`;
      // 雙打：發球方選誰先發、接球方選誰先接
      const dbl = m.team ? POINTS[point].dbl : /雙/.test(m.ev);
      const pl = sd => { const v = m.team ? (lu[sd] || [])[point] : ((sd === 'a' ? m.A : m.B) || {}).name; return (Array.isArray(v) ? v : String(v || '').split(/\s*[\/／、]\s*/)).filter(Boolean); };
      const sel = sd => { const srv = sv.s === sd, cur = srv ? sv.sp : sv.rp; return `<select data-svp="${sd}" ${sv.s ? '' : 'disabled'}><option value="">${!sv.s ? '先勾先發球' : srv ? '誰先發' : '誰先接'}</option>${pl(sd).map(n => `<option ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`; };
      return `<div class="gamerow svrow"><span class="small">先發球</span>${ck('sv', 'a', sv.s === 'a')}${ck('sv', 'b', sv.s === 'b')}<span></span></div>
    ${dbl ? `<div class="gamerow svrow"><span class="small">雙打</span>${sel('a')}${sel('b')}<span></span></div>` : ''}
    <div class="gamerow svrow"><span class="small">暫停</span>${ck('to', 'a', sv.ta)}${ck('to', 'b', sv.tb)}<span></span></div>`; })()}
    ${[0, 1, 2, 3, 4].map(gi => `<div class="gamerow"><span class="small">第${'一二三四五'[gi]}局</span>
      <input type="text" inputmode="numeric" maxlength="2" data-g="${gi}|0" value="${esc((games[gi] || [])[0] ?? '')}">
      <input type="text" inputmode="numeric" maxlength="2" data-g="${gi}|1" value="${esc((games[gi] || [])[1] ?? '')}"><span data-ok="${gi}"></span></div>`).join('')}
    <p id="msg" class="small"></p>
    <button class="btn yellow" data-done id="donebtn" style="width:100%;justify-content:center;padding:10px${doneText(m) ? '' : ';display:none'}">${icon('check')}<span>${doneText(m)}</span></button></div>${absentPanel(m.team ? point : null)}${swapPanel}`;
}
/** 勝方簽名：比照紙本，比賽結束後請勝方確認比分並簽名 */
function signView(m, back) {
  const r = m.result, w = r.winner, lu = m.rec.lineup || {};
  const an = sideText(m.A, m.team), bn = sideText(m.B, m.team), wn = w === 'a' ? an : bn;
  // 各局（團體賽各點）比分對齊在雙方名字下方
  const row = (a, b, wa) => `<div class="sgr"><div class="${wa === 'a' ? 'w' : ''}">${a}</div><div class="muted">:</div><div class="${wa === 'b' ? 'w' : ''}">${b}</div></div>`;
  const rows = m.rec.wo ? `<div class="sgr"><div style="grid-column:1 / -1">大會判 ${esc(m.rec.wo === 'a' ? bn : an)} 棄權</div></div>` : m.team
    ? r.pts.map((p, i) => (p.winner && !p.void ? row(`<span class="small muted">${esc(lineName(lu.a, i))}</span> ${p.a}`, `${p.b} <span class="small muted">${esc(lineName(lu.b, i))}</span>`, p.winner) : '')).join('')
    : (m.rec.g || []).filter(g => g && g[0] !== '' && g[0] != null).map(g => row(esc(g[0]), esc(g[1]), Number(g[0]) > Number(g[1]) ? 'a' : 'b')).join('');
  return `<div class="panel"><div class="row"><h2 style="margin:0">第 ${table} 桌　勝方簽名</h2><span class="spacer"></span>${back}</div>
    <div class="small muted">${EVENT_FULL[m.ev]} ${esc(m.no)}</div>
    <div class="sgt"><div class="sgh"><div class="gname ${w === 'a' ? 'win' : 'lost'}">${two(an)}</div><div class="s">${m.score[0]} : ${m.score[1]}</div><div class="gname ${w === 'b' ? 'win' : 'lost'}">${two(bn)}</div></div>${rows}</div>
    <p style="margin:12px 0 6px;font-size:17px">讓${m.team ? '勝隊' : '勝方'} <b>${esc(wn)}</b> 簽名</p>
    <canvas id="sig" class="sigpad"></canvas>
    <div class="row" style="margin-top:8px"><button class="btn ghost sm" data-sigclear>清除重簽</button><button class="btn ghost sm" data-sigbig>${icon('expand')}放大</button><span class="spacer"></span><button class="btn plain sm" data-sigskip>勝方不在場</button></div>
    <div class="row" style="margin-top:10px">${m.rec.wo ? '' : '<button class="btn ghost" data-sigback>返回修改比分</button>'}<span class="spacer"></span><button class="btn yellow" data-sigok>${icon('check')}確認送出</button></div></div>`;
}
/** 結束按鈕的文字：個人賽有勝方、團體賽分出勝負（預賽要打完前三點，決賽贏三點即可）就變成「本場結束，勝方簽名」 */
// 個人賽還沒分出勝負時不顯示按鈕（離開用「返回球桌列表」）；團體賽每點打完都要按「本點結束」回選點頁
const doneText = m => ((m.team ? m.result.done : m.result.winner) ? '本場結束，勝方簽名' : m.team ? '本點結束' : '');
/** 比分的指紋：各局、各點比分改了就不同 */
const scKey = m => JSON.stringify(m.team ? (m.rec.pts || []).map(p => (p || {}).g || []) : (m.rec.g || []));
/** 簽名板：手指或滑鼠畫線 */
function initPad() {
  const c = $('#sig'); if (!c || c.dataset.ready) return;
  c.dataset.ready = '1';
  const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * k; c.height = h * k;
  const g = c.getContext('2d'); g.scale(k, k); g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#14233b';
  // 每次只畫一小段（上一點到這一點），不保留整條路徑：清除後不會因為路徑重畫又冒出舊筆畫
  let down = false, last = null;
  const pt = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.clientWidth / b.width, (e.clientY - b.top) * c.clientHeight / b.height]; };
  const seg = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  c.addEventListener('pointerdown', e => { if (e.button > 0) return; down = true; try { c.setPointerCapture(e.pointerId); } catch (err) { /* 略過 */ } last = pt(e); seg(last, [last[0] + 0.1, last[1] + 0.1]); c.dataset.ink = '1'; e.preventDefault(); });
  c.addEventListener('pointermove', e => { if (!down || !e.buttons && e.pointerType === 'mouse') { down = false; return; } const p = pt(e); seg(last, p); last = p; e.preventDefault(); });
  const up = () => { down = false; last = null; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(k => c.addEventListener(k, up));
  c._reset = () => { up(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore(); delete c.dataset.ink; };
}
/** 簽名縮成小張的 PNG，存進資料庫 sign/場次 */
function sigImage() {
  const c = $('#sig'), o = document.createElement('canvas'), W = 360;
  o.width = W; o.height = Math.round(W * c.height / c.width);
  const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}
/** 記下完賽並離開球桌 */
function finishMatch(x) {
  updateMatch(x.m.id, r => { r.fin = Date.now(); delete r.absent; (r.pts || []).forEach(p => { if (p) delete p.absent; }); });
  // 整場打完（個人賽、團體賽都一樣）回到選球桌畫面；團體賽還沒打完時由「本點結束」回到選點畫面
  table = null;
  signing = null; point = null; curMid = null; saveLast(); render(); toast('比賽結束，紀錄已儲存'); window.scrollTo(0, 0);
}

/** 只更新數字與提示，不重畫輸入框 */
function refresh() {
  const x = curX();
  const tot = $('#tot');
  if (!x) return;
  const m = x.m;
  const tq = (m.rec.tkreq || {})[table];
  if (tq && !tq.no && tq.by !== name && !otherRef(m) && !$('#tkask')) { document.activeElement && document.activeElement.blur(); setTimeout(render, 0); return; }
  if (tot) tot.textContent = `${m.score[0]} : ${m.score[1]}`;
  // 分出勝負不自動跳轉：按鈕改成「本場結束，勝方簽名」，由裁判確認後再按
  const db = $('#donebtn'); if (db) { const t = doneText(m); db.style.display = t ? '' : 'none'; db.querySelector('span').textContent = t; }
  if (m.team && point == null) return; // 選點畫面由資料更新時的整頁重畫處理
  const games = m.team ? (((m.rec.pts || [])[point] || {}).g || []) : (m.rec.g || []);
  [0, 1, 2, 3, 4].forEach(gi => {
    const ok = $(`[data-ok="${gi}"]`); if (!ok) return;
    ok.innerHTML = gameWinner(games[gi]) ? icon('check') : '';
    const w = gameWinner(games[gi]);
    $$(`[data-g^="${gi}|"]`).forEach(inp => { inp.classList.toggle('bad', gameInvalid(games[gi])); inp.classList.toggle('gw', !!w && inp.dataset.g.endsWith(w === 'a' ? '|0' : '|1')); });
  });
  const r = m.team ? m.result.pts[point] : m.result;
  // 勝方出來後，勝方姓名框起來
  $$('[data-gn]').forEach(e => e.classList.toggle('win', r.winner === e.dataset.gn));
  const msg = $('#msg');
  if (msg) msg.innerHTML = r.winner ? `<b>${r.a}:${r.b}，${esc([sideText(r.winner === 'a' ? m.A : m.B, m.team), m.team ? lineName((m.rec.lineup || {})[r.winner], point) : ''].filter(Boolean).join(' '))} 獲勝。</b>`
    : '';
}

document.addEventListener('click', ev => {
  const t = ev.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if ('setname' in d) {
    const v = $('#rn').value.trim();
    const pin = $('#rp');
    if (pin && !pin.value.trim()) { toast('請輸入裁判密碼'); return; }
    if (!v) { toast('請輸入姓名'); return; }
    const done = () => { name = v; localStorage.setItem(NAME_KEY, name); render(); };
    if (!pin) { done(); return; }
    const code = pin.value.trim(); t.disabled = true;
    refUnlock(code).then(() => { pass = { code, gen: getState().refgen }; synced = true; try { localStorage.setItem(PASS_KEY, JSON.stringify(pass)); } catch (e) { /* 略過 */ } done(); })
      .catch(() => { t.disabled = false; toast('裁判密碼錯誤，請稍候再試'); });
  }
  else if ('rename' in d) { name = ''; render(); }
  else if (d.table) { table = Number(d.table); point = null; curMid = null; signing = null; saveLast(); const x = D.tables.get(table); if (x && x.m.team && x.point != null) point = x.point;
    // 只是點進來看不會登記；第一次記錄（輸入比分、回報、請求支援、結束）或按「我是接手裁判」才登記為本桌裁判
    swapAsk = false; render(); }
  else if ('takeover' in d) { const x = curX(); if (x) updateMatch(x.m.id, r => claim(r)); toast('已接手本桌，大會台會收到裁判更換通知'); }
  else if ('tkreq' in d) { const x = curX(); if (x) updateMatch(x.m.id, r => { r.tkreq = { ...(r.tkreq || {}), [table]: { by: name, ts: Date.now() } }; }); render(); toast('已送出接手請求'); }
  else if ('tkcancel' in d) { const x = curX(); if (x) updateMatch(x.m.id, r => { if (r.tkreq) { delete r.tkreq[table]; if (!Object.keys(r.tkreq).length) delete r.tkreq; } }); render(); }
  else if ('tkno' in d) { const x = curX(); if (x) updateMatch(x.m.id, r => { const q = (r.tkreq || {})[table]; if (q) r.tkreq[table] = { ...q, no: Date.now(), noBy: name }; }); render(); }
  else if ('tkok' in d) { const x = curX(); if (x) { updateMatch(x.m.id, r => handTo(r, table)); table = null; point = null; curMid = null; saveLast(); render(); toast('已交接，本桌改由接手裁判記錄'); } }
  else if ('swapask' in d) { swapAsk = true; render(); }
  else if ('swapno' in d) { swapAsk = false; render(); }
  else if (d.swap || 'swapcancel' in d) {
    const x = curX(); if (!x) return;
    const why = d.swap;
    updateMatch(x.m.id, r => {
      r.swap = r.swap || {};
      if (why) { claim(r); r.swap[table] = { by: name, why, ts: Date.now() }; }
      else { delete r.swap[table]; }
      if (!Object.keys(r.swap).length) delete r.swap;
    });
    swapAsk = false; render(); toast(why ? '已通知大會台' : '已取消請求');
  }
  else if ('back' in d) { table = null; point = null; curMid = null; signing = null; saveLast(); render(); }
  else if ('done' in d) {
    // 團體賽按「本點結束」回到這一桌的選點頁面，個人賽按「本場結束」回到球桌列表
    document.activeElement && document.activeElement.blur();
    const x = curX();
    // 比賽已分出勝負：記下完賽，這場離開球桌、晉級者自動帶到下一場
    const over = x && (x.m.team ? x.m.result.done : !!x.m.result.winner);
    if (x && !otherRef(x.m)) updateMatch(x.m.id, r => claim(r));
    // 拆桌：別桌的點還在比賽，先不簽名，讓那一桌記完，最後結束的那一桌再請勝方簽名
    if (over && x.m.team) {
      const busy = (x.m.rec.pts || []).map((p, i) => ({ p, i })).filter(({ p, i }) => p && i !== point && p.table && Number(p.table) !== Number(table) && !x.m.result.pts[i].winner && !x.m.result.wo);
      if (busy.length) { point = null; render(); window.scrollTo(0, 0); toast(`${busy.map(({ p, i }) => `第${'一二三四五'[i]}點（第 ${p.table} 桌）`).join('、')}還在比賽，由最後結束的那一桌請勝方簽名`); return; }
    }
    // 分出勝負：先請勝方確認比分並簽名，送出後才記下完賽
    if (over) { signing = { mid: x.m.id }; point = null; render(); window.scrollTo(0, 0); return; }
    if (!(x && x.m.team)) { table = null; saveLast(); }
    point = null; render(); toast(over ? '比賽結束，紀錄已儲存' : '紀錄已儲存'); window.scrollTo(0, 0);
  }
  else if ('woreq' in d) {
    // 廣播後仍未到：裁判申請棄權，由大會台判定
    const x = curX(); if (!x || otherRef(x.m)) return;
    const ab = x.m.rec.absent || {}, who = [ab.a ? sideText(x.m.A, x.m.team) : '', ab.b ? sideText(x.m.B, x.m.team) : ''].filter(Boolean).join('、');
    if (!confirm(`廣播後 ${who} 仍未到場，確定申請棄權？`)) return;
    updateMatch(x.m.id, r => { claim(r); if (r.absent) r.absent = { ...r.absent, req: Date.now() }; });
    render(); toast('已申請棄權，等待大會判定');
  }
  else if ('sigclear' in d) { const c = $('#sig'); if (c && c._reset) c._reset(); }
  else if ('sigbig' in d) bigPad($('#sig'));
  else if ('sigback' in d) { const x = curX(); if (x) sigBack[x.m.id] = scKey(x.m); signing = null; render(); }
  else if ('sigok' in d || 'sigskip' in d) {
    const x = curX(); if (!x || !signing) return;
    const skip = 'sigskip' in d, c = $('#sig');
    if (!skip && !(c && c.dataset.ink)) { toast('請勝方簽名'); return; }
    if (skip && !confirm('勝方不在場，不簽名直接送出？')) return;
    const m = x.m, w = m.result.winner;
    const rec = { sc: `${m.score[0]}:${m.score[1]}`, by: sideText(w === 'a' ? m.A : m.B, m.team) || '', ref: name, ts: Date.now() };
    if (skip) rec.skip = 1; else rec.img = sigImage();
    t.disabled = true;
    writePaths({ [`sign/${m.id.replace(/[.#$\[\]\/]/g, '_')}`]: rec }).then(() => finishMatch(x)).catch(err => { t.disabled = false; toast(`簽名沒有存到：${err.message || err}`); });
  }
  else if ('points' in d) { point = null; render(); }
  else if (d.point) {
    // 這一點已經在別桌打（拆桌）：先確認，避免兩桌記同一點
    const x = curX(), pt = x && ((x.m.rec.pts || [])[Number(d.point)] || {});
    if (pt && pt.table && Number(pt.table) !== Number(table) && !x.m.result.pts[Number(d.point)].winner && !confirm(`第${'一二三四五'[Number(d.point)]}點正在第 ${pt.table} 桌比賽，確定要在本桌記錄？`)) return;
    point = Number(d.point); render();
  }
  else if (d.absent) {
    const x = curX(); if (!x) return;
    const [kind, key] = d.absent.split('|');
    if (otherRef(x.m)) { render(); return; }
    updateMatch(x.m.id, r => {
      claim(r);
      let hold = r;
      if (key !== 'm') { r.pts = r.pts || []; r.pts[key] = r.pts[key] || {}; hold = r.pts[key]; }
      if (kind === 'none') delete hold.absent;
      else hold.absent = { a: kind !== 'b', b: kind !== 'a', ts: Date.now(), by: name, table };
    });
    render(); toast(kind === 'none' ? '已取消回報' : '已回報大會');
  }
});
// 先發球、暫停：打勾記錄（先發球只能選一邊）
document.addEventListener('change', ev => {
  const t = ev.target; if (!(t.dataset.sv || t.dataset.to || t.dataset.svp)) return;
  const x = curX(); if (!x) return;
  const m = x.m, pi = point;
  if (otherRef(m)) { render(); toast(`本桌已由 ${otherRef(m)} 記錄`); return; }
  if (t.dataset.sv && t.checked) $$('[data-sv]').forEach(o => { if (o !== t) o.checked = false; });
  // 暫停：旁邊顯示按下的時間
  if (t.dataset.to) { const sp = $(`[data-tot="${t.dataset.to}"]`); if (sp) sp.textContent = t.checked ? fmtTime(Date.now()) : ''; }
  updateMatch(m.id, r => {
    claim(r);
    let o;
    if (m.team) { r.pts = r.pts || []; o = r.pts[pi] = r.pts[pi] || {}; if (!o.table) o.table = table; } else o = r;
    const sv = { ...(o.sv || {}) };
    if (t.dataset.svp) { const k = t.dataset.svp === sv.s ? 'sp' : 'rp'; if (t.value) sv[k] = t.value; else delete sv[k]; }
    else if (t.dataset.sv) { if (t.checked) sv.s = t.dataset.sv; else delete sv.s; delete sv.sp; delete sv.rp; }
    else { const k = t.dataset.to === 'a' ? 'ta' : 'tb'; if (t.checked) sv[k] = Date.now(); else delete sv[k]; }
    o.sv = sv;
  });
  if (t.dataset.sv) setTimeout(render); // 雙打的先發、先接選單跟著換邊
});
document.addEventListener('input', ev => {
  const t = ev.target; if (!t.dataset.g) return;
  const x = curX(); if (!x) return;
  const [gi, side] = t.dataset.g.split('|');
  const v = t.value.replace(/\D/g, ''); if (v !== t.value) t.value = v;
  const m = x.m, pi = point;
  // 本桌已由別人接手：不能再改，畫面換成接手說明
  if (otherRef(m)) { t.blur(); render(); toast(`本桌已由 ${otherRef(m)} 記錄`); return; }
  updateMatch(m.id, r => {
    claim(r);
    let games;
    let o;
    if (m.team) { r.pts = r.pts || []; o = r.pts[pi] = r.pts[pi] || {}; games = o.g = o.g || []; o.ref = name; if (!o.table) o.table = table; }
    else { o = r; games = r.g = r.g || []; r.ref = name; }
    games[gi] = games[gi] || ['', ''];
    games[gi][side] = v === '' ? '' : Number(v);
    // 記下這局是誰記的（大會台可以查）
    o.gb = o.gb || []; o.gb[gi] = name; for (let i = 0; i < o.gb.length; i++) if (o.gb[i] == null) o.gb[i] = '';
    for (let i = 0; i < games.length; i++) if (!games[i]) games[i] = ['', ''];
  });
});
// 已有完整比分的局被改掉：記下改前、改後與裁判姓名
trackGameEdits({
  key: t => t.dataset.g.split('|')[0],
  save: (t, f, to) => { const x = curX(); if (!x) return; const gi = Number(t.dataset.g.split('|')[0]), p = x.m.team ? point : null; updateMatch(x.m.id, r => glogAdd(r, { ts: Date.now(), n: name, p, gi, f, t: to })); },
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'rn') $('[data-setname]').click(); if (ev.key === 'Enter' && ev.target.id === 'rp') $('#rn').focus(); });

onAuth(a => { if (a.error) toast(a.error); });
subscribe(whenFree((s, local) => {
  D = derive(s);
  const a = document.activeElement;
  const x = table != null ? curX() : null;
  if (signing && x && x.m.id === signing.mid) return; // 簽名中不重畫
  if (a && a.dataset && a.dataset.g && !(x && otherRef(x.m))) refresh(); else if (!(a && (a.id === 'rn' || a.id === 'rp'))) render();
}));
// 手機的「上一頁」：留在裁判紀錄區，改成回到上一層（選點 → 球桌 → 球桌列表），避免直接跳出瀏覽器
history.replaceState({ ref: 0 }, '');
history.pushState({ ref: 1 }, '');
window.addEventListener('popstate', () => {
  if (point != null && D && D.tables.get(table) && D.tables.get(table).m.team) point = null;
  else if (table != null) { table = null; point = null; curMid = null; saveLast(); }
  else toast('要離開裁判紀錄區，請直接關閉分頁');
  history.pushState({ ref: 1 }, '');
  render();
});
// 記住正在記錄的球桌：頁面被關掉後重新點連結，會直接回到這一桌（3 小時內）
const LAST_KEY = 'jdb-ref-last';
/** 登記自己是這一桌的裁判；換人時記下交接（大會台會收到裁判更換確認），原本的替換請求就結束 */
/** 同意接手：把本桌交給請求接手的裁判（原裁判或大會台都可以做） */
function handTo(r, t) {
  const q = (r.tkreq || {})[t]; if (!q) return;
  r.refs = r.refs || {}; r.refs[t] = q.by;
  r.reflog = (r.reflog || []).concat({ t, n: q.by, ts: Date.now(), ok: 1 }).slice(-40); // 原裁判同意：大會台不用再確認
  delete r.tkreq[t]; if (!Object.keys(r.tkreq).length) delete r.tkreq;
  if (r.swap && r.swap[t]) { delete r.swap[t]; if (!Object.keys(r.swap).length) delete r.swap; }
}
function claim(r) {
  if ((r.refs || {})[table] === name) return;
  r.refs = r.refs || {}; r.refs[table] = name;
  // 大會已派人（請求支援已派出）時接手：大會台不用再確認
  const sent = !!(r.swap && r.swap[table] && r.swap[table].sent);
  r.reflog = (r.reflog || []).concat({ t: table, n: name, ts: Date.now(), ...(sent ? { ok: 1 } : {}) }).slice(-40);
  if (r.swap && r.swap[table] && r.swap[table].by !== name) { delete r.swap[table]; if (!Object.keys(r.swap).length) delete r.swap; }
  if (r.tkreq && r.tkreq[table]) { delete r.tkreq[table]; if (!Object.keys(r.tkreq).length) delete r.tkreq; }
}
/** 這一桌目前由別人記錄（自己不是本桌裁判） */
const otherRef = m => { const h = (m.rec.refs || {})[table]; return h && h !== name ? h : ''; };
function saveLast() { try { if (table != null) localStorage.setItem(LAST_KEY, JSON.stringify({ t: table, ts: Date.now() })); else localStorage.removeItem(LAST_KEY); } catch (e) { /* 略過 */ } }
try { const x = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); if (x && Date.now() - x.ts < 3 * 3600000) table = x.t; } catch (e) { /* 略過 */ }
render();
