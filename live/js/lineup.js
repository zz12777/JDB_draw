// 線上點單：各隊聯絡人用報名表上的信箱登入，替自己的隊伍填每一場的點單。
// 只能選隊伍名單上的人。可以先暫存、大家一起改，按「送出」後就不能再改（大會台會依送出的點單排點叫場）。
// 聯絡人可以再加最多 3 個信箱一起填。對手看不到；大會台派桌時才帶入正式排點。
import { derive as derive0, EVENT_FULL, POINTS, fmtTime, sideText } from './model.js';
import { getState, subscribe, onAuth, auth, teamKey, mailKey } from './store.js';
import { esc, $, $$, icon, toast, header, lineName, whenFree } from './ui.js';
import { me, onMe, signIn, signOut, watch, write, myKey } from './teamcloud.js';
import { fbButton } from './feedback.js';
import { mountContact, contactButton } from './contact.js';
mountContact();

const MAX_EDITORS = 3;
// 決賽籤號要等大會台按「確定並公開」才算數（和即時賽程相同）
const derive = s => derive0({ ...s, events: (s.events || []).map(e => (e.finalPub ? e : { ...e, finalPos: {} })) });
let teams = null;          // 我可以填的隊伍代號
let cur = null;            // 目前選的隊伍代號
let acl = null;            // 目前隊伍的權限表 {信箱代號: owner|editor}
let olu = {};              // 目前隊伍各場已送出的點單 {場次: {lu, by, ts}}
let nudge = {};            // 大會台的頁面通知 {場次: {text, ts}}
let open = null;           // 展開填寫的場次
let draft = {};            // 填到一半的點單 {場次: [...]}
const offs = [];

/** 隊伍代號拆回項目與隊名（以籤表為準） */
/** 這個隊伍代號在名單或籤表上找得到 */
function knownTeam(key) {
  const s = getState();
  if ((s.events || []).some(e => Object.keys(e.rosters || {}).some(t => teamKey(e.name, t) === key))) return true;
  return [...derive(s).byId.values()].some(m => m.team && [m.A, m.B].some(S => S && S.name && teamKey(m.ev, S.name) === key));
}
function teamInfo(key) {
  const s = getState();
  for (const e of s.events || []) for (const t of Object.keys(e.rosters || {})) if (teamKey(e.name, t) === key) return { ev: e.name, team: t, roster: [...new Set((e.rosters[t] || []).flat().filter(Boolean))] };
  // 名單還沒匯入時，從籤表的隊名找
  const D = derive(s);
  for (const m of D.byId.values()) if (m.team) for (const S of [m.A, m.B]) if (S && S.name && teamKey(m.ev, S.name) === key) return { ev: m.ev, team: S.name, roster: [] };
  const i = key.indexOf('|');
  return { ev: key.slice(0, i), team: key.slice(i + 1), roster: [] };
}

// 從 LINE 打開時提醒改用瀏覽器（LINE 內建瀏覽器不能用 Google 登入）
const inLine = /\bLine\//i.test(navigator.userAgent);
function render() {
  render0();
  const main = $('#main');
  if (inLine && main && !main.querySelector('.linetip')) main.insertAdjacentHTML('afterbegin', '<div class="alertbox linetip" style="margin-bottom:10px">目前是 LINE 內建瀏覽器，請按右下角「⋯」→「以瀏覽器開啟」。</div>');
}
function render0() {
  const s = getState();
  $('#top').innerHTML = header(s, '線上點單', [['即時賽程', './']], { extra: fbButton() + contactButton(), account: me.email ? `<a href="#" data-out title="${esc(me.email)}">登出</a>` : '' });
  const main = $('#main');
  if (!me.ready) { main.innerHTML = '<div class="panel"><p class="muted">連線中。</p></div>'; return; }
  if (!me.email) {
    main.innerHTML = `<div class="panel lulogin"><h2>線上點單</h2>
      <ul>
        <li>請用<b>報名表上填寫的聯絡人信箱</b>登入。</li>
        <li>聯絡人登入後，可以再加入最多 3 個信箱一起填寫。</li>
        <li>若有任何問題，請洽大會。</li>
      </ul>
      <div style="text-align:center"><button class="btn" data-in>以 Google 帳號登入</button></div>
      ${me.error ? `<p class="small" style="color:var(--red);text-align:center">${esc(me.error)}</p>` : ''}</div>`;
    return;
  }
  if (teams == null) { main.innerHTML = '<div class="panel"><p class="muted">讀取中。</p></div>'; return; }
  if (!teams.length) {
    main.innerHTML = `<div class="panel"><p>${esc(me.email)} 沒有線上點單權限。</p>
      <p class="small muted">請改用報名表上的聯絡人信箱登入，或請貴隊聯絡人把這個信箱加入共同編輯。若有問題請洽大會。</p>
      <button class="btn ghost" data-out>改用其他帳號</button></div>`;
    return;
  }
  // 只列出籤表上還有的隊伍（隊名改過時，舊隊名的權限不顯示）
  const live = teams.filter(knownTeam);
  if (live.length && live.length < teams.length) teams = live;
  if (!cur || !teams.includes(cur)) { cur = teams[0]; listenTeam(); }
  const info = teamInfo(cur);
  const owner = acl && acl[myKey()] === 'owner';
  const pills = teams.length > 1 ? `<div class="pills" style="margin-bottom:12px">${teams.map(k => { const x = teamInfo(k); return `<button class="${k === cur ? 'on' : ''}" data-team="${esc(k)}"><span class="evtag ev-${esc(x.ev)}">${esc(x.ev)}</span> ${esc(x.team)}</button>`; }).join('')}</div>` : '';
  const D = derive(s);
  const ms = [...D.byId.values()].filter(m => m.team && m.ev === info.ev && ((m.A && m.A.name === info.team) || (m.B && m.B.name === info.team)) && m.status !== 'done' && m.status !== 'reported'
      // 預賽各場一開始就能一起填；決賽要等對手確定才開放
      && (m.stage !== 'F' || (m.A && m.A.name && m.B && m.B.name)))
    .sort((a, b) => (a.stage === 'F') - (b.stage === 'F') || a.num - b.num);
  main.innerHTML = `${pills}<div class="luhead"><h1><span class="evtag ev-${esc(info.ev)}">${esc(info.ev)}</span> ${esc(info.team)}</h1>
      <p class="small muted">送出點單後就不能再修改，請謹慎填寫，若有任何問題請洽大會。</p></div>
    ${ms.length ? ms.map(m => matchCard(m, info)).join('') : '<div class="panel"><p class="muted">目前沒有需要填寫點單的場次。</p></div>'}
    ${editorsPanel(owner)}`;
  // 開打通知：這個帳號所有隊伍都檢查，不在該隊頁面也會通知
  const starts = teams.flatMap(k => { const x = teamInfo(k); return [...D.byId.values()].filter(m => m.team && m.ev === x.ev && ((m.A && m.A.name === x.team) || (m.B && m.B.name === x.team))
    && m.rec.start && tablesOf(m).length && m.status !== 'done' && m.status !== 'reported' && called(m) && !ackedStart(k, m)).map(m => ({ k, x, m })); });
  if (teams.length > 1) teams.forEach(k => { const n = starts.filter(y => y.k === k).length; const b = main.querySelector(`[data-team="${CSS.escape(k)}"]`); if (b && n) b.insertAdjacentHTML('beforeend', `<span class="badge" title="${n} 則開打通知">${n}</span>`); });
  showNudge(ms, starts[0]);
}
// 頁面通知：還沒送出點單的場次有新通知時跳出視窗，按「收到」才關閉（這台裝置記住已讀）
const ackKey = (mid, x) => `jdb-nudge|${cur}|${mid}|${x.ts}`;
const acked = (mid, x) => { try { return !!localStorage.getItem(ackKey(mid, x)); } catch (e) { return false; } };
const tablesOf = m => (Array.isArray(m.rec.tables) ? m.rec.tables : []).filter(Boolean);
// 開打通知要等廣播組按「已廣播」才跳出
const calledAt = m => { const c = (getState().pcalls || []).find(x => x.mid === m.id && x.done && x.done >= (m.rec.start || 0) - 60000); return c ? c.done : 0; };
const called = m => !!calledAt(m);
const startKey = (k, m) => `jdb-start|${k}|${m.id}|${m.rec.start}`;
const ackedStart = (k, m) => { try { return !!localStorage.getItem(startKey(k, m)); } catch (e) { return false; } };
function showNudge(ms, sp) {
  let host = $('#nudge-dlg');
  if (!host) { host = document.createElement('div'); host.id = 'nudge-dlg'; document.body.append(host); }
  // 開打通知優先：大會派桌後告訴隊伍第幾桌、幾點開打
  if (sp) {
    const st = sp.m;
    host.innerHTML = `<div class="modal-bg"><div class="modal" style="width:min(420px,100%)"><h2 style="margin:0 0 8px">${icon('bell')} 開打通知</h2>
      <p style="margin:0 0 6px;font-weight:700"><span class="evtag ev-${esc(sp.x.ev)}">${esc(sp.x.ev)}</span> ${esc(sp.x.team)}　${esc(st.no)}</p>
      <p class="small muted" style="margin:0 0 6px">${fmtTime(calledAt(st) || st.rec.start)}</p><p style="font-size:19px;margin:0 0 14px;font-weight:700">請到第 ${tablesOf(st).join('、')} 桌比賽</p>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-ackstart="${esc(startKey(sp.k, st))}">收到</button></div></div></div>`;
    return;
  }
  const m = ms.find(x => nudge[x.id] && !x.rec.start && !fin0(olu[x.id]) && !acked(x.id, nudge[x.id]));
  if (!m) { host.innerHTML = ''; return; }
  const x = nudge[m.id];
  host.innerHTML = `<div class="modal-bg"><div class="modal" style="width:min(420px,100%)"><h2 style="margin:0 0 8px">${icon('bell')} 大會通知</h2>
    <p class="small muted" style="margin:0 0 6px">${esc(m.ev)} ${esc(m.no)}</p><p style="font-size:17px;margin:0 0 14px">${esc(x.text)}</p>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-ack="${esc(m.id)}">收到</button></div></div></div>`;
}

const fin0 = sub => !!(sub && sub.final);
/** 對手的參賽名單（報名名單，公開資料；看不到對手點單） */
function oppRoster(mid) {
  const s = getState(), m = derive(s).byId.get(mid); if (!m) return;
  const info = teamInfo(cur); const opp = m.A && m.A.name === info.team ? m.B : m.A;
  if (!opp || !opp.name) return;
  const e = (s.events || []).find(x => x.name === m.ev) || {};
  const list = [...new Set(((e.rosters || {})[opp.name] || []).flat().filter(Boolean))];
  let host = document.getElementById('oppm');
  if (!host) { host = document.createElement('div'); host.id = 'oppm'; document.body.append(host); }
  host.innerHTML = `<div class="modal-bg"><div class="modal" style="width:min(420px,100%)"><div class="row"><h2 style="margin:0">${esc(opp.name)}</h2><span class="spacer"></span><button class="btn ghost sm" data-oppclose aria-label="關閉">${icon('close')}</button></div>
    <p class="small muted" style="margin:4px 0 10px">參賽名單</p>${list.length ? `<div class="opplist">${list.map(n => `<span>${esc(n)}</span>`).join('')}</div>` : '<p class="muted">大會尚未匯入此隊名單</p>'}</div></div>`;
}
function matchCard(m, info) {
  const side = m.A && m.A.name === info.team ? 'a' : 'b';
  const opp = side === 'a' ? m.B : m.A;
  const sub = olu[m.id];
  const locked = !!m.rec.start;
  const official = m.rec.lineup && m.rec.lineup[side];
  const me0 = side === 'a' ? m.A : m.B;
  const head = `<div class="row mhead"><b class="mno">${esc(m.no)}</b><span class="chip">${m.stage === 'F' ? '決賽' : `預賽 ${esc(m.group || '')} 組`}</span><span class="spacer"></span>${open === m.id && !m.rec.start && !(sub && sub.final) ? `<button class="btn ghost sm" data-cancel title="收起" aria-label="收起">${icon('close')}</button>` : ''}</div>
    <div class="mvs"><b>${esc(sideText(me0, true))}</b><span class="muted">vs</span><span>${esc(sideText(opp, true)) || '<span class="muted">待定</span>'}</span></div>`;
  const fin = sub && sub.final;
  const ng = !locked && !fin0(sub) && nudge[m.id] ? `<div class="nudgetag">${icon('bell')}大會通知：${esc(nudge[m.id].text)}</div>` : '';
  const status = locked ? `<span class="chip playing">${icon('lock')}${tablesOf(m).length && called(m) ? `第 ${tablesOf(m).join('、')} 桌（${fmtTime(calledAt(m))} 開始）` : '已鎖定'}</span>` : fin ? `<span class="chip playing">${icon('check')}已送出 ${fmtTime(sub.ts)}</span>` : sub ? '<span class="chip warn">尚未送出</span>' : '<span class="chip">尚未填寫</span>';
  if (locked || fin) {
    const l = official || (sub && sub.lu);
    return `<div class="panel">${head}${ng}<div class="row">${status}</div>${l ? lineupView(l) : ''}${logView(sub)}</div>`;
  }
  if (open !== m.id) {
    // 大會代填過：隊伍可以直接採用（不用再送出），或修改後送出一次
    const proxied = sub && !sub.final && ((sub.log || []).slice(-1)[0] || {}).a === '大會代填';
    return `<div class="panel">${head}${ng}<div class="row">${proxied ? '<span class="chip warn">大會已代填</span>' : status}<span class="spacer"></span><button class="btn ${sub ? 'ghost' : ''} sm" data-open="${esc(m.id)}">${icon('edit')}${sub ? '繼續編輯' : '填寫點單'}</button></div>
      ${sub ? lineupView(sub.lu) : ''}${logView(sub)}</div>`;
  }
  const l = draft[m.id] || (sub && sub.lu) || [];
  const r = info.roster;
  const sel = (i, j, v) => r.length
    ? `<select data-lu="${i}|${j}"><option value="">選擇選手</option>${r.map(n => `<option ${n === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`
    : `<input type="text" data-lu="${i}|${j}" value="${esc(v || '')}" placeholder="姓名">`;
  return `<div class="panel">${head}${ng}${status}
    <div class="luform">${POINTS.map((p, i) => `<div class="lurow"><span class="lul">第${'一二三四五'[i]}點<small>${p.dbl ? '雙打' : '單打'}</small></span>
      <span class="luin">${p.dbl ? sel(i, 0, (l[i] || [])[0]) + sel(i, 1, (l[i] || [])[1]) : sel(i, null, l[i])}</span></div>`).join('')}</div>
    <p class="small" id="lu-warn" style="color:var(--red);min-height:18px;margin:6px 0"></p>
    <div class="row"><button class="btn" data-send="${esc(m.id)}">${icon('check')}送出點單</button><span class="spacer"></span>${opp && opp.name ? `<button class="btn ghost sm" data-opp="${esc(m.id)}">看對手參賽名單</button>` : ''}</div>
    ${r.length ? '' : '<p class="small muted">大會尚未匯入此隊名單，請直接輸入姓名。</p>'}${logView(sub)}</div>`;
}
const lineupView = l => `<table class="list luview"><tbody>${POINTS.map((p, i) => `<tr><td class="muted small nowrap">第${'一二三四五'[i]}點 ${p.dbl ? '雙' : '單'}</td><td>${esc(lineName(l, i)) || '<span class="muted">未填</span>'}</td></tr>`).join('')}</tbody></table>`;
/** 更新紀錄：誰在幾點幾分暫存或送出 */
const logView = sub => (sub && (sub.log || []).length ? `<div class="lulog">${sub.log.slice().reverse().map(x => `<div>${fmtTime(x.ts)}　${esc(x.by)}　${esc(x.a === '暫存' ? '編輯' : x.a)}</div>`).join('')}</div>` : '');

function editorsPanel(owner) {
  const list = Object.entries(acl || {});
  const ed = list.filter(([, v]) => v === 'editor').map(([k]) => k.replace(/,/g, '.'));
  const own = list.filter(([, v]) => v === 'owner').map(([k]) => k.replace(/,/g, '.'));
  return `<div class="panel"><h2>${owner ? '新增點單填寫權限' : '點單填寫權限'}</h2>
    <table class="list"><tbody>${own.map(e => `<tr><td>${esc(e)}</td><td class="small muted">聯絡人</td><td></td></tr>`).join('')}
    ${ed.map(e => `<tr><td>${esc(e)}</td><td class="small muted">共同編輯</td><td style="text-align:right">${owner ? `<button class="btn plain sm" data-rmed="${esc(e)}">移除</button>` : ''}</td></tr>`).join('')}</tbody></table>
    ${owner ? (ed.length < MAX_EDITORS ? `<div class="row" style="margin-top:8px"><input type="email" id="ed-new" placeholder="輸入 Google 帳號信箱" style="flex:1;min-width:200px"><button class="btn ghost sm" data-added>${icon('plus')}加入共同編輯</button></div>
      <p class="small muted">最多新增 ${MAX_EDITORS} 個帳號一起編輯點單。</p>` : `<p class="small muted">已達 ${MAX_EDITORS} 個上限。</p>`) : ''}</div>`;
}

function readForm() {
  const v = el => (el ? el.value.trim() : '');
  return POINTS.map((p, i) => (p.dbl ? [0, 1].map(j => v($(`[data-lu="${i}|${j}"]`))) : v($(`[data-lu="${i}|null"]`))));
}
function check(l) {
  const flat = l.flat();
  if (flat.some(x => !x)) return '每一點都要填選手';
  // 和大會台排點相同：同一位選手不能排兩點
  const dup = flat.filter((n, i) => flat.indexOf(n) !== i);
  return dup.length ? `${[...new Set(dup)].join('、')} 重複排點` : '';
}

/** 暫存時只檢查重複，可以還沒填完 */
function dupOnly(l) { const flat = l.flat().filter(Boolean); const dup = flat.filter((n, i) => flat.indexOf(n) !== i); return dup.length ? `${[...new Set(dup)].join('、')} 重複排點` : ''; }

/** 寫入點單：自動暫存時，同一人連續的暫存合併成一筆紀錄（只留最新時間） */
function saveLu(mid, l, final) {
  const prev = olu[mid] || {}, now = Date.now(), log = (prev.log || []).slice();
  const last = log[log.length - 1];
  if (!final && last && last.by === me.email && (last.a === '暫存' || last.a === '編輯')) last.ts = now; else log.push({ by: me.email, ts: now, a: final ? '送出' : '編輯' });
  const rec = { lu: l, by: me.email, ts: now, final, log: log.slice(-30) };
  olu[mid] = rec;
  return write({ [`olu/${mid}/${cur}`]: JSON.stringify(rec) });
}
let saveTimer = null;

function listenTeam() {
  while (offs.length > 1) offs.pop()();
  acl = null; olu = {}; nudge = {};
  const key = cur;
  offs.push(watch(`teamacl/${key}`, v => { if (cur === key) { acl = v || {}; render(); } }));
  // 大會台的頁面通知：整隊一次讀
  offs.push(watch(`nudge/${key}`, v => { if (cur !== key) return; nudge = {}; Object.entries(v || {}).forEach(([mid, x]) => { try { nudge[mid] = JSON.parse(x); } catch (e) { /* 略過 */ } }); if (editing()) return; render(); }));
  // 每一場的點單分開讀：沒有權限的場次不會影響其他場
  const D = derive(getState());
  const info = teamInfo(key);
  [...D.byId.values()].filter(m => m.team && m.ev === info.ev && ((m.A && m.A.name === info.team) || (m.B && m.B.name === info.team)) && m.status !== 'done' && m.status !== 'reported').forEach(m => {
    offs.push(watch(`olu/${m.id}/${key}`, v => { if (cur !== key) return; try { const x = v ? JSON.parse(v) : null; if (x) olu[m.id] = x; else delete olu[m.id]; } catch (e) { /* 格式錯誤略過 */ } if (editing()) return; render(); }));
  });
}

onMe(() => {
  offs.splice(0).forEach(f => f());
  teams = null; cur = null; acl = null; olu = {};
  if (me.email) offs.push(watch(`myteams/${myKey()}`, v => { teams = Object.keys(v || {}); render(); }));
  render();
});
const editing = () => { const a = document.activeElement; return !!(a && a.matches && a.matches('[data-lu], #ed-new')); };
let lastSig = '';
subscribe(whenFree(() => {
  // 籤表更新（例如晉級決賽）時，重新讀這隊的場次
  const D = derive(getState());
  const sig = [...D.byId.values()].filter(m => m.team).map(m => `${m.id}:${m.A && m.A.name}:${m.B && m.B.name}`).join(',');
  if (cur && sig !== lastSig) { lastSig = sig; listenTeam(); }
  lastSig = sig;
  const a = document.activeElement;
  if (a && a.matches && a.matches('[data-lu], #ed-new')) return;
  render();
}));
onAuth(() => render());

document.addEventListener('click', async ev => {
  const t = ev.target.closest('button, a[data-out]'); if (!t) return;
  const d = t.dataset;
  if (d.ackstart) { try { localStorage.setItem(d.ackstart, '1'); } catch (e) { /* 無法記住也沒關係 */ } render(); return; }
  if (d.ack) { const x = nudge[d.ack]; if (x) { try { localStorage.setItem(ackKey(d.ack, x), '1'); } catch (e) { /* 無法記住也沒關係 */ } } render(); return; }
  if (d.opp) { oppRoster(d.opp); return; }
  if ('oppclose' in d) { const h = document.getElementById('oppm'); if (h) h.innerHTML = ''; return; }
  if ('in' in d) signIn();
  else if ('out' in d) { ev.preventDefault(); signOut(); }
  else if (d.team) { cur = d.team; open = null; listenTeam(); render(); }
  else if (d.open) { open = d.open; render(); }
  else if ('cancel' in d) { open = null; render(); }
  else if (d.send) {
    clearTimeout(saveTimer);
    const mid = d.send, l = readForm(), w = check(l);
    $('#lu-warn').textContent = w;
    if (w) return;
    try { await saveLu(mid, l, true); delete draft[mid]; open = null; toast('點單已送出'); render(); }
    catch (err) { toast(/permission|PERMISSION/i.test(String(err)) ? '這一場已送出、已鎖定或沒有權限，請洽大會台' : `送出失敗：${err.message || err}`); }
  }
  else if ('added' in d) {
    const e = $('#ed-new').value.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { toast('請輸入正確的信箱'); return; }
    const k = mailKey(e);
    if ((acl || {})[k]) { toast('這個信箱已經可以填寫'); return; }
    if (Object.values(acl || {}).filter(v => v === 'editor').length >= MAX_EDITORS) { toast(`最多 ${MAX_EDITORS} 個`); return; }
    try { await write({ [`teamacl/${cur}/${k}`]: 'editor', [`myteams/${k}/${cur}`]: true }); toast('已加入'); } catch (err) { toast(`加入失敗：${err.message || err}`); }
  }
  else if (d.rmed) {
    const k = mailKey(d.rmed);
    try { await write({ [`teamacl/${cur}/${k}`]: null, [`myteams/${k}/${cur}`]: null }); toast('已移除'); } catch (err) { toast(`移除失敗：${err.message || err}`); }
  }
});
// 每次選擇就自動暫存（停一下才寫，避免連續選擇時寫太多次）
document.addEventListener('change', ev => {
  if (!ev.target.dataset.lu || !open) return;
  const mid = open, l = readForm();
  draft[mid] = l;
  const w = dupOnly(l), warn = $('#lu-warn');
  if (warn) warn.textContent = w;
  if (w) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveLu(mid, l, false).then(() => { delete draft[mid]; })
    .catch(err => toast(/permission|PERMISSION/i.test(String(err)) ? '這一場已送出或已鎖定，無法再修改' : `儲存失敗：${err.message || err}`)), 600);
});
render();
