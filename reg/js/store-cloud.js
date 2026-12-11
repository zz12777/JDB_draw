// 參賽者系統：連資料庫（Firebase）。
// 資料分成四塊（都在 reg/屆別 底下，屆別見 config.js 的 REG_ROOT），讓資料庫規則能分開把關：
//   pub/報名id   公開的摘要：組別、單位、各項目的送出時間與狀態、首次匯款回報時間（算名額、候補用，沒有姓名與聯絡方式）
//   priv/報名id  只有本人、共同管理者與管理員看得到：聯絡人、名單、匯款回報、備註、修改紀錄
//   acl/報名id   誰能管理這筆報名（擁有者 o、共同管理 e）
//   mine/信箱    每個帳號能管理哪些報名
// 時間一律用資料庫的伺服器時間，報名先後無法從瀏覽器竄改。
import { FIREBASE, ADMINS, REG_ROOT } from '../../live/js/config.js';
import { defaultSettings, norm } from './model.js';

const ED = `reg/${REG_ROOT}`;
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const [{ initializeApp }, db, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-database.js`), import(`${SDK}firebase-auth.js`)]);
const app = initializeApp(FIREBASE, 'reg');
const database = db.getDatabase(app);
const auth = au.getAuth(app);
const R = p => db.ref(database, `${ED}${p ? `/${p}` : ''}`);
const SV = { '.sv': 'timestamp' };
const keyOf = email => norm(email).replace(/\./g, ',');

const raw = { settings: null, staff: null, pub: {}, priv: {}, acl: {}, mine: {} };
const user = { ready: false, email: '', uid: '', admin: false };
let state = { settings: defaultSettings(), regs: {}, loaded: false };
const subs = new Set(), usubs = new Set();
const emit = () => subs.forEach(f => f(state));
const uemit = () => usubs.forEach(f => f({ ...user }));

export const getState = () => state;
export const subscribe = fn => { subs.add(fn); };
export const getUser = () => ({ ...user });
export const onUser = fn => { usubs.add(fn); fn({ ...user }); };
export const signIn = () => au.signInWithPopup(auth, new au.GoogleAuthProvider()).catch(err => { if (!/popup-closed|cancelled/.test(err.code || '')) alert(`登入失敗：${err.message}`); });
export const signOut = () => au.signOut(auth);

const arr = v => (Array.isArray(v) ? v : Object.keys(v || {}).sort((a, b) => a - b).map(k => v[k])).map(x => x ?? '');
const byTs = (a, b) => (a.ts || 0) - (b.ts || 0);

/** 資料庫的四塊組回頁面用的格式（和示範模式相同） */
function assemble() {
  let settings = defaultSettings();
  try { if (raw.settings) settings = { ...settings, ...JSON.parse(raw.settings) }; } catch (e) { /* 設定壞掉就用預設 */ }
  // 總務帳號不公開，另外存在只有管理員讀得到的 staff
  settings.admins = []; settings.finance = [];
  try { if (raw.staff) settings.finance = JSON.parse(raw.staff); } catch (e) { /* 略過 */ }
  const regs = {};
  Object.entries(raw.pub || {}).forEach(([rid, p]) => {
    if (!p || !p.g) return;
    const pv = raw.priv[rid] || null, acl = raw.acl[rid] || null;
    const entries = Object.entries(p.e || {}).map(([id, x]) => {
      const pe = (pv && pv.ent && pv.ent[id]) || {};
      const e = { id, ev: x.ev, ts: x.ts, status: x.out ? 'out' : 'in', lineup: pe.lineup || 'online' };
      if (x.out) e.outAt = x.out;
      if (x.p) { e.promotedAt = x.p; e.payDue = x.due || ''; }
      if (/團$/.test(x.ev)) Object.assign(e, { name: pe.name || '', coach: pe.coach || '', leader: pe.leader || '', captain: pe.captain || '', members: arr(pe.members) });
      else e.players = arr(pe.players).length ? arr(pe.players) : (/雙$/.test(x.ev) ? ['', ''] : ['']);
      return e;
    }).sort(byTs);
    regs[rid] = {
      id: rid, bid: p.by || rid, group: p.g, unit: p.u || '', createdAt: p.c || 0, payTs: p.pay || null,
      contact: (pv && pv.contact) || { name: '', email: '', phone: '' },
      editors: acl ? Object.values(acl).filter(a => a && a.r === 'e').map(a => a.m) : [],
      acl: acl ? Object.values(acl).filter(Boolean).map(a => norm(a.m)) : null,
      owner: acl ? (Object.values(acl).find(a => a && a.r === 'o') || {}).m || '' : '',
      parking: (pv && pv.parking) || 0, note: (pv && pv.note) || '', updatedAt: (pv && pv.updatedAt) || p.c || 0,
      entries, pays: pv ? Object.values(pv.pays || {}).sort(byTs) : [], log: pv ? Object.values(pv.log || {}).sort(byTs) : [],
      fin: p.fin && p.fin.s ? { state: p.fin.s, at: p.fin.at || 0, note: (pv && pv.finNote) || '', by: (pv && pv.finBy) || '' } : null,
    };
  });
  state = { settings, regs, loaded: true };
}
let timer = null;
let lastJson = '';
// 組回來的資料沒變就不通知畫面重畫
const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { assemble(); const j = JSON.stringify(state); if (j === lastJson) return; lastJson = j; emit(); }, 30); };

// ---------------- 讀取 ----------------
// 免費方案整個資料庫最多同時 100 個連線，所以一般報名者不保持連線：
// 每 30 秒（頁面在前景時）連上去讀一次就斷線，送出或修改後馬上再讀一次。管理員維持即時連線。
const POLL = 30000;
let users = 0;
/** 需要連線時才連上，全部用完就斷線 */
async function use(fn) {
  if (users++ === 0) db.goOnline(database);
  try { return await fn(); } finally { if (--users === 0) db.goOffline(database); }
}
const val = async p => { try { return (await db.get(R(p))).val(); } catch (e) { return undefined; } };
let live = false, offs = [], pullN = 0, writing = 0;
async function pull() {
  if (live) return;
  const n = ++pullN, mk = user.email ? keyOf(user.email) : '';
  const got = await use(async () => {
    const [settings, pub, mine] = await Promise.all([val('settings'), val('pub'), mk ? val(`mine/${mk}`) : null]);
    const ids = Object.keys(mine || {});
    const pa = await Promise.all(ids.map(id => Promise.all([val(`priv/${id}`), val(`acl/${id}`)])));
    return { settings, pub, ids, pa };
  });
  if (n !== pullN || live || writing) return; // 之後又讀過一次、正在寫入，或已改成管理員即時模式
  if (got.settings !== undefined) raw.settings = got.settings;
  if (got.pub !== undefined) raw.pub = got.pub || {};
  raw.priv = {}; raw.acl = {};
  got.ids.forEach((id, i) => { const [pv, acl] = got.pa[i]; if (pv) raw.priv[id] = pv; if (acl) raw.acl[id] = acl; });
  refresh();
}
let pollT = null;
const schedule = () => { clearTimeout(pollT); if (!live) pollT = setTimeout(() => { if (document.visibilityState === 'visible') pull().finally(schedule); else schedule(); }, POLL); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !live) { pull(); schedule(); } });

/** 管理員：即時連線 */
function goLive() {
  if (live) return;
  live = true; clearTimeout(pollT); users++; db.goOnline(database);
  const on = (p, f) => offs.push(db.onValue(R(p), s => { f(s.val()); refresh(); }, () => {}));
  on('settings', v => { raw.settings = v; }); on('pub', v => { raw.pub = v || {}; });
  on('staff', v => { raw.staff = v; }); on('priv', v => { raw.priv = v || {}; }); on('acl', v => { raw.acl = v || {}; });
}
function stopLive() {
  if (!live) return;
  offs.forEach(f => f()); offs = []; live = false;
  if (--users === 0) db.goOffline(database);
}

db.goOffline(database);
pull(); schedule();
au.onAuthStateChanged(auth, async u => {
  Object.assign(user, { ready: true, email: u ? u.email : '', uid: u ? u.uid : '', admin: false });
  if (u) {
    user.admin = ADMINS.includes(u.email);
    if (!user.admin) {
      const v = await use(() => val(`admins/${keyOf(u.email)}`)); user.admin = !!v && v.until > Date.now();
    }
  }
  if (user.admin) goLive();
  else { stopLive(); raw.staff = null; raw.priv = {}; raw.acl = {}; await pull(); schedule(); }
  refresh(); uemit();
});

// ---------------- 寫入：比對修改前後，只寫有變的部分 ----------------
let seq = 0;
const newKey = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const pubEnt = e => ({ ev: e.ev });
const privEnt = e => (/團$/.test(e.ev)
  ? { name: e.name || '', coach: e.coach || '', leader: e.leader || '', captain: e.captain || '', members: (e.members || []).filter(Boolean), lineup: e.lineup || 'online' }
  : { players: e.players || [] });
const tlOf = s => { const t = s.timeline || {}, n = v => { const x = Date.parse(v); return Number.isNaN(x) ? 0 : x; }; return { open: n(t.open), close: n(t.close), edit: n(t.editClose || t.close) }; };

/** 清除全部報名資料（測試後或新的一屆開始前；設定保留） */
export const wipeRegs = () => use(() => db.update(R(), { pub: null, priv: null, acl: null, mine: null, rl: null })).finally(pull);

export function update(fn) {
  const before = state, next = JSON.parse(JSON.stringify(state));
  fn(next);
  const up = {}, me = user.email, mk = keyOf(me);
  if (!same(before.settings, next.settings)) {
    const { admins, finance, ...pub } = next.settings;
    up.settings = JSON.stringify(pub); up.tl = tlOf(next.settings);
    if (!same(before.settings.finance, finance)) up.staff = JSON.stringify(finance || []);
  }
  let created = false;
  Object.values(next.regs).forEach(b => {
    const a = before.regs[b.id], rid = b.id;
    const logs = (b.log || []).slice(a ? (a.log || []).length : 0);
    if (!a) {
      created = true;
      up[`acl/${rid}`] = { [mk]: { r: 'o', m: me } };
      up[`mine/${mk}/${rid}`] = true;
      up[`pub/${rid}`] = { g: b.group, u: b.unit, by: b.bid || rid, c: SV, e: Object.fromEntries(b.entries.map(e => [e.id, { ...pubEnt(e), ts: SV }])) };
      up[`priv/${rid}`] = { contact: b.contact, note: b.note || '', parking: b.parking || 0, createdAt: SV, updatedAt: SV,
        ent: Object.fromEntries(b.entries.map(e => [e.id, privEnt(e)])), log: Object.fromEntries(logs.map(x => [newKey(), { ts: SV, by: me, text: x.text }])) };
      return;
    }
    let touched = false;
    ['group', 'unit', 'bid'].forEach((k, i) => { if (a[k] !== b[k]) up[`pub/${rid}/${['g', 'u', 'by'][i]}`] = b[k]; });
    b.entries.forEach(e => {
      const o = a.entries.find(x => x.id === e.id);
      const pe = { ...pubEnt(e), ts: o ? o.ts : SV };
      if (e.status === 'out') pe.out = o && o.status === 'out' ? o.outAt : SV;
      if (e.promotedAt) { pe.p = o && o.promotedAt === e.promotedAt ? o.promotedAt : SV; if (e.payDue) pe.due = e.payDue; }
      const po = o ? { ...pubEnt(o), ts: o.ts, ...(o.status === 'out' ? { out: o.outAt } : {}), ...(o.promotedAt ? { p: o.promotedAt, ...(o.payDue ? { due: o.payDue } : {}) } : {}) } : null;
      if (!same(pe, po)) up[`pub/${rid}/e/${e.id}`] = pe;
      if (!o || !same(privEnt(e), privEnt(o))) { up[`priv/${rid}/ent/${e.id}`] = privEnt(e); touched = true; }
    });
    ['contact', 'note', 'parking'].forEach(k => { if (!same(a[k], b[k])) { up[`priv/${rid}/${k}`] = b[k]; touched = true; } });
    logs.forEach(x => { up[`priv/${rid}/log/${newKey()}`] = { ts: SV, by: me, text: String(x.text || '').slice(0, 1000) }; });
    (b.pays || []).slice((a.pays || []).length).forEach(x => { up[`priv/${rid}/pays/${newKey()}`] = { amount: Number(x.amount), time: String(x.time || ''), last5: String(x.last5 || ''), ts: SV }; if (!a.payTs) up[`pub/${rid}/pay`] = SV; });
    if (!same(a.fin, b.fin)) {
      up[`pub/${rid}/fin`] = b.fin && b.fin.state ? { s: b.fin.state, at: a.fin && a.fin.at === b.fin.at ? a.fin.at : SV } : null;
      if ((a.fin || {}).note !== (b.fin || {}).note) up[`priv/${rid}/finNote`] = (b.fin && b.fin.note) || null;
      if (b.fin && b.fin.by && (a.fin || {}).by !== b.fin.by) up[`priv/${rid}/finBy`] = me;
    }
    const ea = new Set((a.editors || []).map(norm)), eb = new Set((b.editors || []).map(norm));
    (b.editors || []).filter(m => !ea.has(norm(m))).forEach(m => { up[`acl/${rid}/${keyOf(m)}`] = { r: 'e', m: norm(m) }; up[`mine/${keyOf(m)}/${rid}`] = true; });
    (a.editors || []).filter(m => !eb.has(norm(m))).forEach(m => { up[`acl/${rid}/${keyOf(m)}`] = null; up[`mine/${keyOf(m)}/${rid}`] = null; });
    if (touched) up[`priv/${rid}/updatedAt`] = SV;
  });
  if (created) up[`rl/${user.uid}`] = SV;
  if (!Object.keys(up).length) return Promise.resolve();
  state = next; emit();
  writing++;
  return use(() => db.update(R(), up)).finally(() => { writing--; }).then(() => pull()).catch(err => {
    assemble(); emit();
    const msg = /permission/i.test(err.message || '') ? (created ? '送出失敗：請稍候 30 秒再送出，或報名尚未開放' : '儲存失敗：可能已超過修改期限，或沒有權限') : `儲存失敗：${err.message}`;
    alert(msg);
    throw err;
  });
}
