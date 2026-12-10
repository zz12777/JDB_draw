// 場佈地圖：立體的場地圖（可拖曳旋轉、縮放），依圍布片數估算每桌間距，附場佈流程與張貼清單。
// 方位：北邊是電子看板時鐘，南邊是大會台；面對大會台時，左手邊（東）貼賽程圖，右手邊（西）二樓掛紅布條。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { sysNav } from '../live/js/ui.js';

const base = new URL('../', import.meta.url).href;
const $ = s => document.querySelector(s);
$('#top').innerHTML = `<img src="${base}live/img/logo.png" alt="" data-brand><div><h1>交大盃</h1><div class="sub">場佈地圖</div></div><span class="spacer"></span><div class="top-actions">${sysNav('venue', base)}</div>`;

// ---------------- 參數：圍布片數 → 每桌間距 ----------------
// 第十三屆：每排 8 桌、共 3 排；預設片數可以在右邊改（只存在這台電腦）
const KEY = 'jdb-venue';
const DEF = { panel: 2, long: 16, short: 3, aisle: 1.6 };
let P = { ...DEF };
try { P = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* 用預設 */ }
const T = { L: 2.74, W: 1.525, H: 0.76 }; // 球桌（公尺）
const PER = 8, COLS = 3;
const dims = () => {
  const len = P.long * P.panel, w = P.short * P.panel, pitch = len / PER;
  return { len, w, pitch, gap: pitch - T.W, end: (w - T.L) / 2 };
};

function calcView() {
  const d = dims(), f = n => (Math.round(n * 100) / 100).toString();
  $('#calc').innerHTML = `<h2>圍布與間距</h2>
    <div class="vcalc">
      <label for="pp">每片圍布長</label><input id="pp" type="number" step="0.1" min="0.5" value="${P.panel}"><span class="u">公尺</span>
      <label for="pl">一長條 8 桌幾片</label><input id="pl" type="number" min="1" value="${P.long}"><span class="u">片</span>
      <label for="ps">一橫排幾片</label><input id="ps" type="number" min="1" value="${P.short}"><span class="u">片</span>
      <label for="pa">中間走道寬</label><input id="pa" type="number" step="0.1" min="0" value="${P.aisle}"><span class="u">公尺</span>
    </div>
    <div class="vres">一長條 <b>${f(d.len)}</b> 公尺、一橫排 <b>${f(d.w)}</b> 公尺<br>
      每桌占 <b>${f(d.pitch)}</b> × <b>${f(d.w)}</b> 公尺<br>
      前後兩桌桌邊相距 <b>${f(d.gap)}</b> 公尺<br>
      球桌兩端到圍布各 <b>${f(d.end)}</b> 公尺<br>
      圍布總數約 <b>${totalPanels()}</b> 片</div>
    <p class="small muted" style="margin:8px 0 0">場佈時從第一桌量起，每 ${f(d.pitch)} 公尺放一桌。</p>`;
}
// 1-16 桌兩排共用中間一道；17-24 桌和中間走道兩側各一道
const totalPanels = () => P.long * 5 + P.short * 2 * COLS;

// ---------------- 場佈流程與張貼清單（第十三屆場佈地圖注意事項） ----------------
$('#notes').innerHTML = `<h2>場佈流程</h2><div class="vnote">
  <ol><li>先組圍布</li><li>桌子跟裁判椅進球場抓距離，桌子先不放下來</li><li>排圍布，不要交叉</li><li>裝網子、放並檢查計分板</li><li>調整桌腳、檢查網高、貼桌號、放踩水盤、貼賽程跟 QR code</li></ol>
  <h3>擺放</h3><ul>
    <li>裁判椅面向大會台，放在球桌北側</li>
    <li>踩水盤、擦桌子抹布每桌一組</li>
    <li>桌號貼靠近網子，兩面都要，右手側身位，每桌同一位置</li>
    <li>大會台前一排：醫護、點單、大會、報到</li>
    <li>裁判休息區：體育館綠色長板凳全部搬過來</li>
    <li>紅布條：面對大會台，二樓右邊欄杆</li></ul>
  <h3>要貼的文件</h3><ul>
    <li>全部用無痕膠帶</li>
    <li><span class="k">A</span>交大休息區：二樓看台靠近大會三排，用圍布圍起來</li>
    <li><span class="k">B</span>男廁、女廁、飲水機、製冰機：一樓牆上看得到的地方</li>
    <li><span class="k">C</span>桌次 1-24</li>
    <li><span class="k">D</span>賽程圖：面對大會台左邊的牆，容易閱讀的高度</li>
    <li><span class="k">E</span>一樓請勿飲食，用餐請至二樓看台區</li>
    <li><span class="k">F</span>即時賽程 QR code：二樓看台、廁所門口、樓梯，離賽程圖遠一點</li>
    <li><span class="k">G</span>大會台、報到處、點單繳交處、失物招領、醫藥站：大會台前</li></ul></div>`;

// ---------------- 立體場地 ----------------
const stage = $('#stage'), canvas = $('#cv');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9eef6');
const camera = new THREE.PerspectiveCamera(42, 4 / 3, 0.1, 400);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.05;
scene.add(new THREE.HemisphereLight('#ffffff', '#b9a37a', 1.6));
const sun = new THREE.DirectionalLight('#ffffff', 1.4); sun.position.set(-20, 40, 15); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40 }); scene.add(sun);

const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
const MAT = { floor: M('#d9a868'), blue: M('#1f4fa8'), fence: M('#1c3f99'), line: M('#ffffff'), leg: M('#222831'), chair: M('#c9ced6'), red: M('#d23b2f'), wallBlue: M('#1e4fae'), wall: M('#f3f4f2'), stair: M('#f4dfa8'), mat: M('#3f6fc9'), green: M('#4f8a5b'), desk: M('#eaeef4'), seat: M('#9bb8dd'), ax: M('#7aa36b'), dark: M('#2b2f36') };
const box = (w, h, d, mat, x, y, z, parent = world) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
let world = new THREE.Group(); scene.add(world);
const labels = [];
/** 文字標示（永遠面向鏡頭） */
function label(text, x, y, z, opt = {}) {
  const fs = 64, pad = 18, c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = `700 ${fs}px 'Noto Sans TC', sans-serif`;
  const w = Math.ceil(g.measureText(text).width) + pad * 2; c.width = w; c.height = fs + pad * 2;
  g.font = `700 ${fs}px 'Noto Sans TC', sans-serif`;
  g.fillStyle = opt.bg || 'rgba(255,255,255,.92)'; g.beginPath(); g.roundRect(0, 0, w, c.height, 18); g.fill();
  g.fillStyle = opt.color || '#14233b'; g.textBaseline = 'middle'; g.fillText(text, pad, c.height / 2 + 3);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  const h = (opt.size || 0.7) * 1.5; s.scale.set(h * w / c.height, h, 1); s.position.set(x, y, z); s.renderOrder = 10;
  world.add(s); labels.push(s); return s;
}
/** 球桌：藍色桌面、白線、網子、桌腳；桌面上印桌號 */
function table(n, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  box(T.L, 0.03, T.W, MAT.blue, 0, T.H - 0.03, 0, g);
  box(T.L, 0.004, 0.02, MAT.line, 0, T.H, 0, g); // 中線
  [[-T.L / 2 + 0.01, 0, 0.02, T.W], [T.L / 2 - 0.01, 0, 0.02, T.W]].forEach(([lx, , w, d]) => box(w, 0.004, d, MAT.line, lx, T.H, 0, g));
  [-1, 1].forEach(s => box(T.L, 0.004, 0.02, MAT.line, 0, T.H, s * (T.W / 2 - 0.01), g));
  box(0.02, 0.15, T.W + 0.3, M('#f5f5f5'), 0, T.H, 0, g); // 網子
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => box(0.06, T.H - 0.03, 0.06, MAT.leg, a * (T.L / 2 - 0.3), 0, b * (T.W / 2 - 0.15), g));
  // 桌號（桌面上）
  const c = document.createElement('canvas'); c.width = c.height = 128; const x2 = c.getContext('2d');
  x2.fillStyle = '#fff'; x2.fillRect(0, 0, 128, 128); x2.fillStyle = '#14233b'; x2.font = "700 84px 'Noto Sans TC', sans-serif"; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText(n, 64, 70);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: tex }));
  plate.rotation.x = -Math.PI / 2; plate.position.set(T.L / 4, T.H + 0.01, 0); g.add(plate);
  return g;
}
/** 裁判椅＋記分板，面向南（大會台） */
function refChair(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  box(0.45, 0.04, 0.45, MAT.chair, 0, 0.62, 0, g); box(0.45, 0.5, 0.04, MAT.chair, 0, 0.66, -0.22, g);
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => box(0.03, 0.62, 0.03, MAT.dark, a * 0.2, 0, b * 0.2, g));
  box(0.4, 0.28, 0.06, MAT.dark, 0, 0.8, 0.25, g); // 記分板
  return g;
}
/** 圍布：一片一片排（片與片之間留細縫，方便數片數） */
function fence(x1, z1, x2, z2) {
  const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / P.panel)), dx = (x2 - x1) / n, dz = (z2 - z1) / n, ang = Math.atan2(z2 - z1, x2 - x1);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(len / n - 0.04, 0.75, 0.04), MAT.fence);
    m.position.set(x1 + dx * (i + 0.5), 0.375 + 0.05, z1 + dz * (i + 0.5)); m.rotation.y = -ang; m.castShadow = true; world.add(m);
  }
}

let H = {}; // 場地範圍
function build() {
  scene.remove(world); world = new THREE.Group(); scene.add(world); labels.length = 0;
  const d = dims(), walkW = 2.2, walkE = 2.6, north = 2.2, deskZone = 9;
  const xs = [walkW, walkW + d.w, walkW + 2 * d.w, walkW + 2 * d.w + P.aisle, walkW + 3 * d.w + P.aisle];
  const hallW = xs[4] + walkE, hallD = north + d.len + deskZone;
  const ox = -hallW / 2, oz = -hallD / 2; // 原點放在場地中央
  H = { hallW, hallD, ox, oz };
  const X = v => ox + v, Z = v => oz + v;
  // 地板與場邊藍色地墊
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hallW, hallD), MAT.floor); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; world.add(floor);
  box(hallW, 0.01, 1.2, MAT.mat, 0, 0, Z(hallD - 0.6)); box(1.0, 0.01, hallD - 6, MAT.mat, X(0.5), 0, 0); box(1.0, 0.01, hallD - 6, MAT.mat, X(hallW - 0.5), 0, 0);
  // 牆：一樓下半藍、上半白；四個角落樓梯
  const wallH = 4.2;
  [[0, Z(0), hallW, 0.2], [0, Z(hallD), hallW, 0.2]].forEach(([x, z, w, dd]) => { box(w, 1.4, dd, MAT.wallBlue, x, 0, z); box(w, wallH - 1.4, dd, MAT.wall, x, 1.4, z); });
  [[X(0), 0.2], [X(hallW), 0.2]].forEach(([x]) => { box(0.2, 1.4, hallD, MAT.wallBlue, x, 0, 0); box(0.2, wallH - 1.4, hallD, MAT.wall, x, 1.4, 0); });
  [[X(1.6), Z(1.6)], [X(hallW - 1.6), Z(1.6)], [X(1.6), Z(hallD - 1.6)], [X(hallW - 1.6), Z(hallD - 1.6)]].forEach(([x, z]) => { box(3, 0.05, 3, MAT.stair, x, 0, z); label('樓梯', x, 1.2, z, { size: 0.55 }); });
  // 二樓看台（東西兩側）與紅布條
  [[X(-1.6), -1], [X(hallW + 1.6), 1]].forEach(([x, s]) => {
    box(3.2, 0.3, hallD - 8, MAT.wall, x, wallH, 0);
    for (let i = 0; i < 4; i++) box(0.7, 0.4 + i * 0.4, hallD - 9, MAT.seat, x + s * (i * 0.7 - 1.0), wallH + 0.3, 0);
    box(0.05, 1.0, hallD - 8, M('#c9d2dc'), x - s * 1.6, wallH + 0.3, 0);
  });
  label('二樓看台', X(-1.6), wallH + 2.6, 0, { size: 0.6 });
  label('二樓看台', X(hallW + 1.6), wallH + 2.6, 0, { size: 0.6 });
  const banner = box(0.04, 0.6, 6, MAT.red, X(-0.05), wallH + 0.55, Z(hallD - 9)); banner.castShadow = false;
  label('紅布條', X(0.2), wallH + 1.9, Z(hallD - 9), { color: '#b4231b' });
  label('A 交大休息區', X(hallW + 1.6), wallH + 1.8, Z(hallD - 6), { color: '#b4231b', size: 0.55 });
  // 北牆電子看板時鐘
  box(4, 1.0, 0.1, MAT.dark, 0, wallH + 0.6, Z(0.15)); label('電子看板時鐘', 0, wallH + 2.0, Z(0.3), { size: 0.55 });
  // 球桌、裁判椅、踩水盤：每排 8 桌，第一桌在南邊（靠大會台）
  const z0 = Z(north), cols = [xs[0], xs[1], xs[3]];
  cols.forEach((cx, ci) => {
    for (let i = 0; i < PER; i++) {
      const n = ci * PER + PER - i; // 北邊是 8、16、24
      const zc = z0 + d.pitch * (i + 0.5) + 0.25, xc = X(cx + d.w / 2);
      table(n, xc, zc);
      refChair(xc, zc - T.W / 2 - 0.55);
      box(0.4, 0.04, 0.3, MAT.red, xc + T.L / 2 + 0.35, 0, zc + T.W / 2 + 0.1); // 踩水盤
    }
  });
  // 圍布：1-16 桌一個大框（中間共用一道），17-24 桌一個框，中間留走道
  const zA = z0, zB = z0 + d.len;
  fence(X(xs[0]), zA, X(xs[2]), zA); fence(X(xs[0]), zB, X(xs[2]), zB);
  fence(X(xs[0]), zA, X(xs[0]), zB); fence(X(xs[1]), zA, X(xs[1]), zB); fence(X(xs[2]), zA, X(xs[2]), zB);
  fence(X(xs[3]), zA, X(xs[4]), zA); fence(X(xs[3]), zB, X(xs[4]), zB);
  fence(X(xs[3]), zA, X(xs[3]), zB); fence(X(xs[4]), zA, X(xs[4]), zB);
  label('中間走道', X(xs[2] + P.aisle / 2), 1.6, Z(north + d.len / 2), { size: 0.5 });
  // 大會台區：前一排醫護、點單、大會、報到；後面大會台、裁判休息區、音響
  const zd = zB + 1.6, mid = X(hallW / 2) - X(0) + ox;
  box(hallW - 7, 0.01, deskZone - 2.2, M('#cfe3c4'), 0, 0, zd + (deskZone - 2.2) / 2 - 0.3);
  ['醫護', '點單', '大會', '報到'].forEach((t, i) => { const x = mid + (i - 1.5) * 2.2; box(1.8, 0.74, 0.7, MAT.desk, x, 0, zd + 0.6); label(t, x, 1.4, zd + 0.6, { size: 0.5 }); });
  box(5, 0.74, 1.2, MAT.desk, mid, 0, zd + 2.8); label('G 大會台', mid, 1.8, zd + 2.8, { color: '#1e4b8f' });
  for (let i = 0; i < 3; i++) box(4.5, 0.42, 0.35, MAT.green, mid - 3 + (i % 2) * 6, 0, zd + 4.8 + Math.floor(i / 2) * 1.0);
  box(4.5, 0.42, 0.35, MAT.green, mid + 3, 0, zd + 5.8);
  label('裁判休息區', mid, 1.4, zd + 5.3, { size: 0.55 });
  box(0.6, 1.0, 0.5, MAT.dark, X(hallW - 4.5), 0, zd + 4.5); label('音響', X(hallW - 4.5), 1.6, zd + 4.5, { size: 0.5 });
  // 牆上張貼
  box(0.05, 1.2, 4, M('#ffffff'), X(hallW - 0.12), 1.0, Z(north + d.len * 0.55)); label('D 賽程圖', X(hallW - 0.6), 2.6, Z(north + d.len * 0.55), { color: '#b4231b' });
  label('E 請勿飲食', X(hallW - 0.6), 2.2, Z(north + d.len * 0.2), { color: '#b4231b', size: 0.5 });
  label('男廁', X(-0.2), 2.0, Z(north + d.len * 0.3), { size: 0.55 });
  label('女廁', X(-0.2), 2.0, Z(north + d.len * 0.72), { size: 0.55 });
  label('冰水', X(-0.2), 2.0, Z(north + 0.4), { size: 0.5 });
  label('北', 0, 0.3, Z(-1.2), { size: 0.6, bg: 'rgba(30,75,143,.9)', color: '#fff' });
  labels.forEach(s => { s.visible = $('#lbl').checked; });
  legend();
}
function legend() {
  const it = [['#1f4fa8', '球桌'], ['#1c3f99', '圍布'], ['#c9ced6', '裁判椅與記分板'], ['#d23b2f', '踩水盤、紅布條'], ['#3f6fc9', '地墊'], ['#cfe3c4', '大會台區'], ['#4f8a5b', '裁判休息區長板凳']];
  $('#legend').innerHTML = it.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('');
}

// ---------------- 視角 ----------------
const CAMS = {
  bird: () => [[H.hallW * 0.6, H.hallD * 0.8, H.hallD * 0.95], [0, 0, 2]],
  desk: () => [[0, 4.5, H.oz + H.hallD - 2], [0, 0.5, H.oz + H.hallD * 0.4]],
  top: () => [[0, Math.max(H.hallW, H.hallD) * 1.25, 0.01], [0, 0, 0]],
  aisle: () => [[0, 1.7, H.oz + H.hallD - 9.5], [0, 1.0, H.oz]],
};
let anim = null;
function setCam(k, now) {
  const [p, t] = CAMS[k](); const from = camera.position.clone(), ft = controls.target.clone(), to = new THREE.Vector3(...p), tt = new THREE.Vector3(...t);
  if (k === 'aisle') { to.x = H.ox + (2.2 + 2 * dims().w + P.aisle / 2); tt.x = to.x; }
  if (now) { camera.position.copy(to); controls.target.copy(tt); controls.update(); return; }
  const t0 = performance.now(); anim = () => { const a = Math.min(1, (performance.now() - t0) / 700), e = a * a * (3 - 2 * a); camera.position.lerpVectors(from, to, e); controls.target.lerpVectors(ft, tt, e); if (a >= 1) anim = null; };
  document.querySelectorAll('#cams button').forEach(b => b.classList.toggle('on', b.dataset.cam === k));
}
function resize() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage);
(function loop() { requestAnimationFrame(loop); if (anim) anim(); controls.update(); renderer.render(scene, camera); })();

document.addEventListener('click', ev => { const b = ev.target.closest('[data-cam]'); if (b) setCam(b.dataset.cam); });
$('#lbl').addEventListener('change', ev => labels.forEach(s => { s.visible = ev.target.checked; }));
document.addEventListener('change', ev => {
  const m = { pp: 'panel', pl: 'long', ps: 'short', pa: 'aisle' }[ev.target.id]; if (!m) return;
  const v = Number(ev.target.value); if (!(v > 0) && m !== 'aisle') return;
  P[m] = v; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* 無法暫存 */ }
  calcView(); build();
});
calcView();
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { build(); resize(); setCam('bird', true); });
