// 場佈地圖：立體的場地圖（可拖曳旋轉、縮放、上下移動），依圍布片數估算每桌範圍，附依比例的單桌圖、場佈流程與張貼清單。
// 方位：北邊是電子看板時鐘，南邊是大會台；面對大會台時，左手邊（東）貼賽程圖，右手邊（西）二樓看台中央掛紅布條。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { icon } from '../live/js/ui.js';

const base = new URL('../', import.meta.url).href;
const $ = s => document.querySelector(s);
$('#top').innerHTML = `<img src="${base}live/img/logo.png" alt="" data-brand><div><h1>交大盃</h1><div class="sub">場佈地圖</div></div><span class="spacer"></span><div class="top-actions"><div class="top-group"><a href="${base}">${icon('home')}首頁</a></div></div>`; // 首頁要管理員登入，場佈地圖本身公開
$('#cams').insertAdjacentHTML('afterend', `<div class="pills"><button data-move="1" title="往北" aria-label="往北">${icon('chevup')}</button><button data-move="-1" title="往南" aria-label="往南">${icon('chevdown')}</button></div>`);

// ---------------- 參數：圍布片數 → 每桌範圍 ----------------
// 第十三屆：一長條（8 桌）37 片、一橫排（三排球桌，不含走道）14 片、走道約一片寬
const KEY = 'jdb-venue2';
const DEF = { panel: 1.4, long: 37, short: 14, aisle: 1 };
let P = { ...DEF };
try { P = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* 用預設 */ }
P.panel = DEF.panel; // 一片圍布的長度只用來畫圖，畫面上一律以片為單位
const T = { L: 2.74, W: 1.525, H: 0.76 }; // 球桌（公尺）
const PER = 8, COLS = 3;
const dims = () => {
  const len = P.long * P.panel, w = P.short * P.panel / COLS, pitch = len / PER;
  return { len, w, pitch, gap: pitch - T.W, end: (w - T.L) / 2, aisle: P.aisle * P.panel, perL: P.long / PER, perS: P.short / COLS };
};
const f1 = n => (Math.round(n * 10) / 10).toString(), f2 = n => (Math.round(n * 100) / 100).toString();
// 長條 5 道（1-16 桌三道、17-24 桌兩道），橫排上下各一道，加上二樓休息區的隔板 4 片
const totalPanels = () => P.long * 5 + P.short * 2 + 4;

function calcView() {
  const d = dims();
  $('#calc').innerHTML = `<h2>圍布與間距</h2>
    <div class="vcalc">
      <label for="pl">一長條 8 桌</label><input id="pl" type="number" min="1" value="${P.long}"><span class="u">片</span>
      <label for="ps">一橫排 3 桌</label><input id="ps" type="number" min="1" value="${P.short}"><span class="u">片</span>
      <label for="pa">中間走道</label><input id="pa" type="number" step="0.5" min="0" value="${P.aisle}"><span class="u">片</span>
    </div>
    <div class="vres">每桌直向約 <b>${f1(d.perL)}</b> 片、橫向約 <b>${f1(d.perS)}</b> 片<br>
      圍布總數約 <b>${totalPanels()}</b> 片</div>
    ${cellSvg(d)}`;
}
/** 依比例畫一桌：圍布一格一片，球桌、網子、桌號、裁判椅、踩水盤 */
function cellSvg(d) {
  const s = 220 / Math.max(d.w, d.pitch), W = d.w * s, Hh = d.pitch * s, ox = 34, oy = 26, pl = P.panel * s;
  const ticks = (len, n, horiz) => Array.from({ length: Math.floor(n) + 1 }, (_, i) => {
    const t = Math.min(i * pl, len);
    return horiz ? `<line x1="${ox + t}" y1="${oy - 4}" x2="${ox + t}" y2="${oy + 4}"/>` : `<line x1="${ox + W - 4}" y1="${oy + t}" x2="${ox + W + 4}" y2="${oy + t}"/>`;
  }).join('');
  const tx = ox + (W - T.L * s) / 2, ty = oy + (Hh - T.W * s) / 2 + 0.25 * s, cx = ox + W / 2;
  const chairY = ty - 0.55 * s - 0.22 * s, trayY = chairY - 0.45 * s;
  return `<svg class="vcell" viewBox="0 0 ${W + 90} ${Hh + 60}" role="img" aria-label="單桌比例圖">
    <rect x="${ox}" y="${oy}" width="${W}" height="${Hh}" fill="#f6e7cf" stroke="#1c3f99" stroke-width="3"/>
    <g stroke="#1c3f99" stroke-width="1.5">${ticks(W, d.perS, true)}${ticks(Hh, d.perL, false)}</g>
    <rect x="${tx}" y="${ty}" width="${T.L * s}" height="${T.W * s}" fill="#1f4fa8" stroke="#fff" stroke-width="1.5"/>
    <line x1="${cx}" y1="${ty - 0.15 * s}" x2="${cx}" y2="${ty + T.W * s + 0.15 * s}" stroke="#14233b" stroke-width="2"/>
    <rect x="${cx + 3}" y="${ty + T.W * s - 2}" width="${0.3 * s}" height="7" fill="#fff" stroke="#14233b"/>
    <rect x="${cx - 3 - 0.3 * s}" y="${ty - 5}" width="${0.3 * s}" height="7" fill="#fff" stroke="#14233b"/>
    <rect x="${cx - 0.22 * s}" y="${chairY}" width="${0.45 * s}" height="${0.45 * s}" fill="#c9ced6" stroke="#2b2f36"/>
    <rect x="${cx - 0.2 * s}" y="${trayY}" width="${0.4 * s}" height="${0.3 * s}" fill="#d23b2f"/>
    <text x="${ox + W / 2}" y="${oy - 10}" text-anchor="middle">橫向約 ${f1(d.perS)} 片</text>
    <text x="${ox + W + 12}" y="${oy + Hh / 2}" text-anchor="middle" transform="rotate(90 ${ox + W + 12} ${oy + Hh / 2})">直向約 ${f1(d.perL)} 片</text>
    <text x="${cx}" y="${ty + T.W * s + 0.15 * s + 16}" text-anchor="middle" fill="#14233b">球桌</text>
    <text x="${ox + W / 2}" y="${oy + Hh + 22}" text-anchor="middle" class="m">往南是大會台</text>
  </svg>
  <div class="vlegend small"><span><i style="background:#c9ced6"></i>裁判椅</span><span><i style="background:#d23b2f"></i>踩水盤</span><span><i style="background:#fff;border:1px solid #14233b"></i>桌次紙</span><span><i style="background:#1c3f99"></i>一格一片</span></div>`;
}

// ---------------- 場佈流程與張貼清單 ----------------
$('#notes').innerHTML = `<h2>場佈流程</h2><div class="vnote">
  <div><h3>順序</h3><ol><li>先組圍布</li><li>桌子跟裁判椅進球場抓距離，桌子先不放下來</li><li>排圍布，不要交叉</li><li>裝網子、放並檢查計分板</li><li>調整桌腳、檢查網高、貼桌號、放踩水盤、貼賽程跟 QR code</li></ol></div>
  <div><h3>擺放</h3><ul>
    <li>裁判椅面向大會台，放在球桌北側</li>
    <li>踩水盤放在裁判椅後方，擦桌子抹布每桌一條</li>
    <li>桌次紙貼在球桌側邊，沿桌面往下直貼，在網子右邊，球桌兩側都要</li>
    <li>大會台桌子併成一長排：醫護、紀錄組、大會、報到</li>
    <li>裁判休息區：體育館綠色長板凳全部搬過來</li>
    <li>紅布條：二樓看台中央欄杆，面對大會台右邊</li>
    <li>中間走道約一片圍布寬</li></ul></div>
  <div><h3>要貼的文件</h3><ul>
    <li>全部用無痕膠帶</li>
    <li><span class="k">A</span>陽明交大休息區：二樓看台，用四片圍布隔出來</li>
    <li><span class="k">B</span>男廁、女廁、飲水機、製冰機：一樓牆上看得到的地方</li>
    <li><span class="k">C</span>桌次 1-24</li>
    <li><span class="k">D</span>賽程圖：面對大會台左邊、靠近大會台的一樓牆，容易閱讀的高度</li>
    <li><span class="k">E</span>一樓請勿飲食，用餐請至二樓看台區</li>
    <li><span class="k">F</span>即時賽程 QR code：二樓看台、廁所門口、樓梯，離賽程圖遠一點</li>
    <li><span class="k">G</span>大會台、報到處、紀錄組、失物招領、醫藥站：大會台前</li></ul></div></div>`;

// ---------------- 實拍照片（第十三屆場佈完成與比賽中） ----------------
const PHOTOS = 16;
/** 顯示順序：場佈完成的照片在前，比賽中的照片在後 */
const ORDER = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 1, 2, 3, 4, 5, 6];
let photoOpen = false, lb = -1;
const pn = i => String(i).padStart(2, '0');
function photosView() {
  $('#photos').innerHTML = `<div class="row phead" data-photos role="button" tabindex="0" aria-expanded="${photoOpen}"><h2 style="margin:0">${icon('camera')}實拍照片</h2><span class="spacer"></span>${icon(photoOpen ? 'chevup' : 'chevdown')}</div>
    ${photoOpen ? `<div class="vphotos">${Array.from({ length: PHOTOS }, (_, i) => `<button data-ph="${i + 1}" aria-label="照片 ${i + 1}"><img src="img/t${pn(ORDER[i])}.jpg" alt="" loading="lazy"></button>`).join('')}</div>` : ''}`;
}
function lightbox() {
  let h = $('#vlb');
  if (lb < 0) { if (h) h.remove(); return; }
  if (!h) { h = document.createElement('div'); h.id = 'vlb'; h.className = 'vlb'; document.body.appendChild(h); }
  h.innerHTML = `<img src="img/p${pn(ORDER[lb - 1])}.jpg" alt="實拍照片 ${lb}"><button class="vlbx" data-lbx aria-label="關閉">${icon('close')}</button>
    <button class="vlbp" data-lbm="-1" aria-label="上一張">${icon('chevleft')}</button><button class="vlbn" data-lbm="1" aria-label="下一張">${icon('chevright')}</button><span class="vlbc">${lb} / ${PHOTOS}</span>`;
}
photosView();
document.addEventListener('click', ev => {
  if (ev.target.closest('[data-photos]')) { photoOpen = !photoOpen; photosView(); return; }
  const ph = ev.target.closest('[data-ph]'); if (ph) { lb = Number(ph.dataset.ph); lightbox(); return; }
  const mv = ev.target.closest('[data-lbm]'); if (mv) { lb = (lb - 1 + Number(mv.dataset.lbm) + PHOTOS) % PHOTOS + 1; lightbox(); return; }
  if (ev.target.closest('[data-lbx]') || ev.target.id === 'vlb') { lb = -1; lightbox(); }
});
document.addEventListener('keydown', ev => {
  if (lb < 0) return;
  if (ev.key === 'Escape') lb = -1; else if (ev.key === 'ArrowLeft') lb = (lb + PHOTOS - 2) % PHOTOS + 1; else if (ev.key === 'ArrowRight') lb = lb % PHOTOS + 1; else return;
  lightbox();
});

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
controls.screenSpacePanning = false; // 平移時貼著地板移動
scene.add(new THREE.HemisphereLight('#ffffff', '#b9a37a', 1.6));
const sun = new THREE.DirectionalLight('#ffffff', 1.4); sun.position.set(-20, 40, 15); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45 }); scene.add(sun);

const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
const MAT = { floor: M('#d9a868'), blue: M('#1f4fa8'), fence: M('#1c3f99'), line: M('#ffffff'), leg: M('#222831'), chair: M('#c9ced6'), red: M('#d23b2f'), wallBlue: M('#1e4fae'), wall: M('#f3f4f2'), stair: M('#f4dfa8'), mat: M('#3f6fc9'), green: M('#4f8a5b'), desk: M('#eaeef4'), seat: M('#9bb8dd'), dark: M('#2b2f36') };
let world = new THREE.Group(); scene.add(world);
const box = (w, h, d, mat, x, y, z, parent = world) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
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
/** 桌號小卡貼圖 */
function numTex(n) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#14233b'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122);
  g.fillStyle = '#14233b'; g.font = "700 84px 'Noto Sans TC', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** 球桌：藍色桌面、白線、網子、桌腳；桌次紙貼在球桌兩側邊，沿桌面往下，在網子右邊 */
function table(n, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  box(T.L, 0.03, T.W, MAT.blue, 0, T.H - 0.03, 0, g);
  box(T.L, 0.004, 0.02, MAT.line, 0, T.H, 0, g);
  [-1, 1].forEach(s => { box(0.02, 0.004, T.W, MAT.line, s * (T.L / 2 - 0.01), T.H, 0, g); box(T.L, 0.004, 0.02, MAT.line, 0, T.H, s * (T.W / 2 - 0.01), g); });
  box(0.02, 0.15, T.W + 0.3, M('#f5f5f5'), 0, T.H, 0, g);
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => box(0.06, T.H - 0.03, 0.06, MAT.leg, a * (T.L / 2 - 0.3), 0, b * (T.W / 2 - 0.15), g));
  const mat = new THREE.MeshBasicMaterial({ map: numTex(n) });
  // 南側（從南邊看網子右邊是東）、北側（從北邊看網子右邊是西）
  [[1, 1], [-1, -1]].forEach(([sx, sz]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), mat);
    p.rotation.y = sz > 0 ? 0 : Math.PI; p.position.set(sx * 0.2, T.H - 0.15, sz * (T.W / 2 + 0.006)); g.add(p);
  });
  return g;
}
/** 裁判椅＋記分板，面向南（大會台）；踩水盤在椅子後方 */
function refChair(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  box(0.45, 0.04, 0.45, MAT.chair, 0, 0.62, 0, g); box(0.45, 0.5, 0.04, MAT.chair, 0, 0.66, -0.22, g);
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => box(0.03, 0.62, 0.03, MAT.dark, a * 0.2, 0, b * 0.2, g));
  box(0.4, 0.28, 0.06, MAT.dark, 0, 0.8, 0.25, g);
  box(0.4, 0.04, 0.3, MAT.red, 0, 0, -0.55, g);
  return g;
}
/** 圍布：n 片排成一道，片與片之間留細縫，方便數片數 */
function fence(x1, z1, x2, z2, n, y0 = 0) {
  const len = Math.hypot(x2 - x1, z2 - z1); n = Math.max(1, Math.round(n));
  const dx = (x2 - x1) / n, dz = (z2 - z1) / n, ang = Math.atan2(z2 - z1, x2 - x1);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(len / n - 0.05, 0.75, 0.04), MAT.fence);
    m.position.set(x1 + dx * (i + 0.5), y0 + 0.425, z1 + dz * (i + 0.5)); m.rotation.y = -ang; m.castShadow = true; world.add(m);
  }
}

let H = {};
function build() {
  scene.remove(world); world = new THREE.Group(); scene.add(world); labels.length = 0;
  const d = dims(), walkW = 3, walkE = 2.6, north = 2.2, deskZone = 9;
  const xs = [walkW, walkW + d.w, walkW + 2 * d.w, walkW + 2 * d.w + d.aisle, walkW + 3 * d.w + d.aisle];
  const hallW = xs[4] + walkE, hallD = north + d.len + deskZone;
  const ox = -hallW / 2, oz = -hallD / 2, X = v => ox + v, Z = v => oz + v;
  H = { hallW, hallD, ox, oz, aisleX: X(xs[2] + d.aisle / 2) };
  // 地板、場邊地墊
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hallW, hallD), MAT.floor); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; world.add(floor);
  box(1.0, 0.01, hallD - 6, MAT.mat, X(0.5), 0, 0); box(1.0, 0.01, hallD - 6, MAT.mat, X(hallW - 0.5), 0, 0);
  // 牆：一樓下半藍、上半白；四個角落樓梯
  const wallH = 4.2;
  [Z(0), Z(hallD)].forEach(z => { box(hallW, 1.4, 0.2, MAT.wallBlue, 0, 0, z); box(hallW, wallH - 1.4, 0.2, MAT.wall, 0, 1.4, z); });
  [X(0), X(hallW)].forEach(x => { box(0.2, 1.4, hallD, MAT.wallBlue, x, 0, 0); box(0.2, wallH - 1.4, hallD, MAT.wall, x, 1.4, 0); });
  [[X(1.6), Z(1.6)], [X(hallW - 1.6), Z(1.6)], [X(1.6), Z(hallD - 1.6)], [X(hallW - 1.6), Z(hallD - 1.6)]].forEach(([x, z]) => { box(3, 0.05, 3, MAT.stair, x, 0, z); });
  // 二樓看台（東西兩側）
  const standD = hallD - 8;
  [[X(-1.6), -1], [X(hallW + 1.6), 1]].forEach(([x, s]) => {
    box(3.2, 0.3, standD, MAT.wall, x, wallH, 0);
    for (let i = 0; i < 4; i++) box(0.7, 0.4 + i * 0.4, standD - 1, MAT.seat, x + s * (i * 0.7 - 1.0), wallH + 0.3, 0);
    box(0.05, 1.0, standD, M('#c9d2dc'), x - s * 1.6, wallH + 0.3, 0);
  });
  label('二樓看台', X(-1.6), wallH + 2.9, Z(hallD * 0.25), { size: 0.6 });
  label('二樓看台', X(hallW + 1.6), wallH + 2.9, Z(hallD * 0.3), { size: 0.6 });
  // 紅布條：西側二樓看台中央的欄杆上
  box(0.04, 0.9, 9, MAT.red, X(0.04), wallH + 0.35, 0);
  label('紅布條', X(0.3), wallH + 2.0, 0, { color: '#b4231b' });
  // 陽明交大休息區：東側二樓看台靠大會台那端，用四片圍布隔出來
  const zr = oz + 4 + standD - 8;
  fence(X(hallW + 3.2), zr, X(hallW), zr, 4, wallH + 1.9);
  label('陽明交大休息區', X(hallW + 1.6), wallH + 4.6, zr + 3, { color: '#b4231b', size: 0.6 });
  // 北牆電子看板時鐘
  box(4, 1.0, 0.1, MAT.dark, 0, wallH + 0.6, Z(0.15)); label('電子看板時鐘', 0, wallH + 2.0, Z(0.3), { size: 0.55 });
  // 球桌：每排 8 桌，第一桌在南邊（靠大會台）
  const z0 = Z(north), zA = z0, zB = z0 + d.len;
  [xs[0], xs[1], xs[3]].forEach((cx, ci) => {
    for (let i = 0; i < PER; i++) {
      const n = ci * PER + PER - i, zc = z0 + d.pitch * (i + 0.5) + 0.25, xc = X(cx + d.w / 2);
      table(n, xc, zc); refChair(xc, zc - T.W / 2 - 0.55);
    }
  });
  // 圍布：長條每道 P.long 片；橫排共 P.short 片，依寬度分給兩個框
  const nA = Math.round(P.short * 2 / 3), nB = P.short - nA;
  fence(X(xs[0]), zA, X(xs[2]), zA, nA); fence(X(xs[0]), zB, X(xs[2]), zB, nA);
  fence(X(xs[3]), zA, X(xs[4]), zA, nB); fence(X(xs[3]), zB, X(xs[4]), zB, nB);
  [xs[0], xs[1], xs[2], xs[3], xs[4]].forEach(x => fence(X(x), zA, X(x), zB, P.long));
  label('中間走道', H.aisleX, 1.6, Z(north + d.len / 2), { size: 0.5 });
  // 大會台：桌子併成一長排；後面裁判休息區、音響
  const zd = zB + 1.6; H.zDesk = zd + 0.6;
  const segs = ['醫護', '紀錄組', '大會', '報到'], sw = 2.2;
  box(hallW - 7, 0.01, deskZone - 2.2, M('#cfe3c4'), 0, 0, zd + (deskZone - 2.2) / 2 - 0.3);
  box(sw * segs.length, 0.74, 0.8, MAT.desk, 0, 0, zd + 1.2);
  segs.forEach((t, i) => label(t, (i - 1.5) * sw, 1.35, zd + 1.2, { size: 0.45 }));
  label('G 大會台', 0, 3.0, zd + 1.2, { color: '#1e4b8f' });
  for (let i = 0; i < 8; i++) box(2.4, 0.42, 0.3, MAT.green, ((i % 4) - 1.5) * 2.9, 0, zd + 3.2 + Math.floor(i / 4) * 0.9); // 一排 4 條、共 2 排
  label('裁判休息區', 0, 1.6, zd + 3.65, { size: 0.55 });
  box(0.6, 1.0, 0.5, MAT.dark, X(hallW - 4.5), 0, zd + 4.5); label('音響', X(hallW - 4.5), 1.6, zd + 4.5, { size: 0.5 });
  // 牆上張貼：賽程圖在東牆靠大會台那端
  const zD = zB - 4;
  box(0.05, 1.2, 4, M('#ffffff'), X(hallW - 0.12), 1.0, zD); label('D 賽程圖', X(hallW - 0.6), 2.6, zD, { color: '#b4231b' });
  label('E 請勿飲食', X(hallW - 0.6), 2.2, Z(north + d.len * 0.2), { color: '#b4231b', size: 0.5 });
  label('男廁', X(-0.2), 2.0, Z(north + d.len * 0.3), { size: 0.55 });
  label('女廁', X(-0.2), 2.0, Z(north + d.len * 0.72), { size: 0.55 });
  labels.forEach(s => { s.visible = $('#lbl').checked; });
  legend();
}
function legend() {
  const it = [['#1f4fa8', '球桌'], ['#1c3f99', '圍布'], ['#c9ced6', '裁判椅與記分板'], ['#d23b2f', '踩水盤、紅布條'], ['#3f6fc9', '地墊'], ['#cfe3c4', '大會台區'], ['#4f8a5b', '長板凳']];
  $('#legend').innerHTML = it.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('');
}

// ---------------- 視角 ----------------
const CAMS = {
  bird: () => [[H.hallW * 0.45, H.hallD * 0.6, H.hallD * 0.62], [0, 0, 4]],
  desk: () => [[0, 3.2, H.zDesk], [0, 0.5, H.oz + H.hallD * 0.4]],
  top: () => [[0, Math.max(H.hallW, H.hallD) * 1.25, 0.01], [0, 0, 0]],
  aisle: () => [[H.aisleX, 1.7, H.oz + H.hallD - 9.5], [H.aisleX, 1.0, H.oz]],
};
let anim = null;
function tween(to, tt) {
  const from = camera.position.clone(), ft = controls.target.clone(), t0 = performance.now();
  anim = () => { const a = Math.min(1, (performance.now() - t0) / 600), e = a * a * (3 - 2 * a); camera.position.lerpVectors(from, to, e); controls.target.lerpVectors(ft, tt, e); if (a >= 1) anim = null; };
}
function setCam(k, now) {
  const [p, t] = CAMS[k](), to = new THREE.Vector3(...p), tt = new THREE.Vector3(...t);
  document.querySelectorAll('#cams button').forEach(b => b.classList.toggle('on', b.dataset.cam === k));
  if (now) { camera.position.copy(to); controls.target.copy(tt); controls.update(); return; }
  tween(to, tt);
}
/** 往北或往南平移，鏡頭和注視點一起移動 */
function move(dir) {
  const step = new THREE.Vector3(0, 0, -dir * Math.max(3, H.hallD / 8));
  tween(camera.position.clone().add(step), controls.target.clone().add(step));
}
function resize() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage);
(function loop() { requestAnimationFrame(loop); if (anim) anim(); controls.update(); renderer.render(scene, camera); })();

document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-cam]'); if (b) setCam(b.dataset.cam);
  const m = ev.target.closest('[data-move]'); if (m) move(Number(m.dataset.move));
});
$('#lbl').addEventListener('change', ev => labels.forEach(s => { s.visible = ev.target.checked; }));
document.addEventListener('change', ev => {
  const m = { pl: 'long', ps: 'short', pa: 'aisle' }[ev.target.id]; if (!m) return;
  const v = Number(ev.target.value); if (!(v > 0) && !(m === 'aisle' && v === 0)) return;
  P[m] = v; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* 無法暫存 */ }
  calcView(); build();
});
calcView();
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { build(); resize(); setCam('bird', true); });
