// 報名系統資料庫規則測試：cd reg/test && npm i targaryen@3 && node rules.test.cjs
const targaryen = require('targaryen');
const fs = require('fs');
const rules = JSON.parse(fs.readFileSync(require('path').join(__dirname, '../../live/database.rules.json'), 'utf8'));
const SV = { '.sv': 'timestamp' };
// 包一層：每次操作都帶入指定的「現在時間」
const W = (db, t) => ({ t, db, root: { val: () => db.root.$value ? db.root.$value() : db.root.toJSON() },
  as: a => ({ update: (p, x) => wrapR(db.as(a).update(p, x, t), t), write: (p, v) => wrapR(db.as(a).write(p, v, { now: t }), t), read: p => db.as(a).read(p, t) }) });
const wrapR = (r, t) => ({ allowed: r.allowed, info: r.info, newDatabase: r.newDatabase ? W(r.newDatabase, t) : null });
const DB = (data, t) => W(targaryen.database(rules, data).with({ debug: true }), t);
const T0 = 1800000000000;
const ADMINS0 = { 'aaa@gmail,com': { until: 0 }, 'bbb@gmail,com': { until: 0 }, 'x@gmail,com': { until: 0 }, 'ccc@gmail,com': { until: 0 } };
const base = { admins: ADMINS0, reg: { r14: { tl: { open: T0 - 1e6, close: T0 + 1e9, edit: T0 + 2e9 } } } };
const who = e => ({ uid: 'u_' + e.split('@')[0], token: { email: e, email_verified: true } });
const A = 'aaa@gmail.com', B = 'bbb@gmail.com', ADM = 'nctuttc@gmail.com';
const ka = 'aaa@gmail,com', kb = 'bbb@gmail,com';
let n = 0, fail = 0;
function check(name, res, want) { n++; const ok = res.allowed === want; if (!ok) { fail++; console.log(`FAIL ${name}: allowed=${res.allowed} want=${want}\n${res.info.split('\n').filter(l => /=> (false|Error)/.test(l)).map(l => l.slice(0, 100) + ' ... ' + l.slice(-220)).join('\n')}`); } else console.log(`ok   ${name}`); return res; }
let db = DB(base, T0);
const create = (rid, me, k, extra = {}) => ({
  [`acl/${rid}`]: { [k]: { r: 'o', m: me } }, [`mine/${k}/${rid}`]: true, [`rl/${who(me).uid}`]: SV,
  [`pub/${rid}`]: { g: 'M', u: '清華大學', by: rid, c: SV, e: { e1: { ev: '男團', ts: SV }, e2: { ev: '男單', ts: SV } } },
  [`priv/${rid}`]: { contact: { name: '甲', email: me, phone: '0912' }, note: '', parking: 1, createdAt: SV, updatedAt: SV, ent: { e1: { name: '清華大學A', coach: '', leader: '', captain: '', members: ['王一', '李二'], lineup: 'online' }, e2: { players: ['陳三'] } }, log: { l1: { ts: SV, by: me, text: '送出報名' } } }, ...extra });
let r = check('A 建立報名', db.as(who(A)).update('reg/r14', create('r1', A, ka)), true); db = r.newDatabase;
check('A 30 秒內再建立', db.as(who(A)).update('reg/r14', create('r2', A, ka)), false);
const db31 = DB(db.root.val(), T0 + 31000);
check('A 31 秒後再建立', db31.as(who(A)).update('reg/r14', create('r2', A, ka)), true);
{ const c3 = create('r3', A, ka); c3['pub/r3'].e.e1.ts = T0 - 5000; check('A 偽造送出時間', DB(db.root.val(), T0 + 40000).as(who(A)).update('reg/r14', c3), false); }
check('B 讀 A 的私人資料', db.as(who(B)).read('reg/r14/priv/r1'), false);
check('B 讀 A 的 acl', db.as(who(B)).read('reg/r14/acl/r1'), false);
check('B 讀整個 priv', db.as(who(B)).read('reg/r14/priv'), false);
check('B 讀公開摘要', db.as(who(B)).read('reg/r14/pub'), true);
check('未登入讀公開摘要', db.as(null).read('reg/r14/pub'), true);
check('A 讀自己私人資料', db.as(who(A)).read('reg/r14/priv/r1'), true);
check('B 讀 A 的 mine', db.as(who(B)).read(`reg/r14/mine/${ka}`), false);
check('A 讀自己 mine', db.as(who(A)).read(`reg/r14/mine/${ka}`), true);
const later = DB(db.root.val(), T0 + 100000);
r = check('A 新增項目（伺服器時間）', later.as(who(A)).update('reg/r14', { 'pub/r1/e/e3': { ev: '男雙', ts: SV }, 'priv/r1/ent/e3': { players: ['甲', '乙'] } }), true);
check('A 新增項目（假時間）', later.as(who(A)).update('reg/r14', { 'pub/r1/e/e3': { ev: '男雙', ts: T0 - 1 } }), false);
check('A 新增別組項目', later.as(who(A)).update('reg/r14', { 'pub/r1/e/e4': { ev: '女單', ts: SV } }), false);
check('A 改送出時間', later.as(who(A)).update('reg/r14', { 'pub/r1/e/e1': { ev: '男團', ts: T0 - 99999 } }), false);
check('A 改項目', later.as(who(A)).update('reg/r14', { 'pub/r1/e/e2': { ev: '男雙', ts: T0 } }), false);
r = check('A 退出項目', later.as(who(A)).update('reg/r14', { 'pub/r1/e/e2': { ev: '男單', ts: T0, out: SV } }), true);
check('A 取消退出', r.newDatabase.as(who(A)).update('reg/r14', { 'pub/r1/e/e2': { ev: '男單', ts: T0 } }), false);
check('A 刪除項目', later.as(who(A)).write('reg/r14/pub/r1/e/e2', null), false);
check('A 自己標遞補', later.as(who(A)).update('reg/r14', { 'pub/r1/e/e2': { ev: '男單', ts: T0, p: T0 + 1 } }), false);
check('A 自己標已收款', later.as(who(A)).write('reg/r14/pub/r1/fin', { s: 'received', at: T0 }), false);
check('A 刪除整筆公開摘要', later.as(who(A)).write('reg/r14/pub/r1', null), false);
r = check('A 回報匯款', later.as(who(A)).update('reg/r14', { 'priv/r1/pays/p1': { amount: 2700, time: '2027-10-12T10:00', last5: '12345', ts: SV }, 'pub/r1/pay': SV }), true);
const paid = r.newDatabase;
check('A 改匯款時間戳', paid.as(who(A)).write('reg/r14/pub/r1/pay', T0 - 1), false);
check('A 改已回報的匯款', paid.as(who(A)).write('reg/r14/priv/r1/pays/p1/amount', 1), false);
check('A 刪除匯款回報', paid.as(who(A)).write('reg/r14/priv/r1/pays/p1', null), false);
check('A 回報假時間', later.as(who(A)).update('reg/r14', { 'priv/r1/pays/p2': { amount: 1, time: 'x', last5: '12345', ts: T0 } }), false);
check('A 刪除修改紀錄', later.as(who(A)).write('reg/r14/priv/r1/log/l1', null), false);
check('A 冒名寫紀錄', later.as(who(A)).write('reg/r14/priv/r1/log/l2', { ts: SV, by: B, text: 'x' }), false);
check('B 寫 A 的名單', later.as(who(B)).update('reg/r14', { 'priv/r1/ent/e1': { name: 'x', members: ['y'] } }), false);
check('B 寫 A 的公開摘要', later.as(who(B)).update('reg/r14', { 'pub/r1/e/e9': { ev: '男單', ts: SV } }), false);
check('B 把自己加進 A 的 acl', later.as(who(B)).update('reg/r14', { [`acl/r1/${kb}`]: { r: 'e', m: B }, [`mine/${kb}/r1`]: true }), false);
r = check('A 加 B 共同管理', later.as(who(A)).update('reg/r14', { [`acl/r1/${kb}`]: { r: 'e', m: B }, [`mine/${kb}/r1`]: true }), true);
const shared = r.newDatabase;
check('B 讀 A 的私人資料（共同管理後）', shared.as(who(B)).read('reg/r14/priv/r1'), true);
check('B 改名單（共同管理後）', shared.as(who(B)).update('reg/r14', { 'priv/r1/ent/e1': { name: '清華大學A', members: ['王一'], lineup: 'paper' } }), true);
check('B 把自己升為擁有者', shared.as(who(B)).write(`reg/r14/acl/r1/${kb}`, { r: 'o', m: B }), false);
check('B 移除 A', shared.as(who(B)).write(`reg/r14/acl/r1/${ka}`, null), false);
check('B 自行退出共同管理', shared.as(who(B)).update('reg/r14', { [`acl/r1/${kb}`]: null, [`mine/${kb}/r1`]: null }), true);
check('A 加第二位擁有者', later.as(who(A)).write(`reg/r14/acl/r1/${kb}`, { r: 'o', m: B }), false);
check('A 加信箱與 key 不符', later.as(who(A)).write(`reg/r14/acl/r1/${kb}`, { r: 'e', m: 'ccc@gmail.com' }), false);
// B 建立自己的報名，想把繳費併到 A 的報名
const dbB = DB(db.root.val(), T0 + 50000);
const cb = create('rb', B, kb); cb['pub/rb'].by = 'r1';
check('B 把繳費併到 A 的報名', dbB.as(who(B)).update('reg/r14', cb), false);
// 同一次送出兩組，第二組併到第一組
const two = create('r5', A, ka); Object.assign(two, { [`acl/r6`]: { [ka]: { r: 'o', m: A } }, [`mine/${ka}/r6`]: true, 'pub/r6': { g: 'W', u: '清華大學', by: 'r5', c: SV, e: { w1: { ev: '女單', ts: SV } } }, 'priv/r6': { contact: { name: '甲', email: A }, note: '', parking: 0, createdAt: SV, updatedAt: SV, ent: { w1: { players: ['林四'] } } } });
check('A 一次送出兩組', DB(db.root.val(), T0 + 60000).as(who(A)).update('reg/r14', two), true);
// 期限
const t = db.root.val(); const closed = DB(t, T0 + 1e9 + 10);
check('報名截止後新增項目', closed.as(who(A)).update('reg/r14', { 'pub/r1/e/e7': { ev: '男單', ts: SV } }), false);
check('報名截止後改名單', closed.as(who(A)).update('reg/r14', { 'priv/r1/ent/e1': { name: '清華大學A', members: ['王一', '趙五'], lineup: 'online' } }), true);
check('報名截止後建立報名', closed.as(who(A)).update('reg/r14', create('r8', A, ka)), false);
const ended = DB(t, T0 + 2e9 + 10);
check('名單修改截止後改名單', ended.as(who(A)).update('reg/r14', { 'priv/r1/ent/e1': { name: '清華大學A', members: ['王一'], lineup: 'online' } }), false);
check('名單修改截止後回報匯款', ended.as(who(A)).update('reg/r14', { 'priv/r1/pays/p9': { amount: 100, time: 'x', last5: '11111', ts: SV } }), true);
const early = DB({ admins: ADMINS0, reg: { r14: { tl: { open: T0 + 1e6, close: T0 + 2e6, edit: T0 + 3e6 } } } }, T0);
check('尚未開放就建立報名', early.as(who(A)).update('reg/r14', create('r9', A, ka)), false);
// 管理員
check('管理員讀全部私人資料', later.as(who(ADM)).read('reg/r14/priv'), true);
check('管理員標遞補', later.as(who(ADM)).update('reg/r14', { 'pub/r1/e/e2': { ev: '男單', ts: T0, p: SV, due: '2027-11-03T12:00' } }), true);
check('管理員標已收款', later.as(who(ADM)).update('reg/r14', { 'pub/r1/fin': { s: 'received', at: SV }, 'priv/r1/finBy': ADM }), true);
check('管理員改設定', later.as(who(ADM)).update('reg/r14', { settings: '{}', tl: { open: 1, close: 2, edit: 3 } }), true);
check('一般人改設定', later.as(who(A)).update('reg/r14', { settings: '{}' }), false);
check('未驗證信箱建立報名', DB(base, T0).as({ uid: 'u_x', token: { email: 'x@gmail.com', email_verified: false } }).update('reg/r14', create('rx', 'x@gmail.com', 'x@gmail,com')), false);
check('冒用別人信箱建立報名', DB(base, T0).as(who(B)).update('reg/r14', create('ry', A, ka)), false);
check('換到沒有設定期程的屆別就不能報名', db.as(who(A)).update('reg/r15', create('z1', A, ka)), false);
console.log(`\n${n - fail}/${n} 通過`);
