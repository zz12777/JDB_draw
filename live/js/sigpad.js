// 簽名板（大會台用；和裁判紀錄區相同的畫法）：手指或滑鼠畫線，送出時縮成 360 像素寬的 PNG
export function initPad(c) {
  if (!c || c.dataset.ready) return;
  c.dataset.ready = '1';
  const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * k; c.height = h * k;
  const g = c.getContext('2d'); g.scale(k, k); g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#14233b';
  // 每次只畫一小段，清除後不會冒出舊筆畫
  let down = false, last = null;
  const pt = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.clientWidth / b.width, (e.clientY - b.top) * c.clientHeight / b.height]; };
  const seg = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  c.addEventListener('pointerdown', e => { if (e.button > 0) return; down = true; try { c.setPointerCapture(e.pointerId); } catch (err) { /* 略過 */ } last = pt(e); seg(last, [last[0] + 0.1, last[1] + 0.1]); c.dataset.ink = '1'; e.preventDefault(); });
  c.addEventListener('pointermove', e => { if (!down || !e.buttons && e.pointerType === 'mouse') { down = false; return; } const p = pt(e); seg(last, p); last = p; e.preventDefault(); });
  const up = () => { down = false; last = null; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => c.addEventListener(n, up));
  c._reset = () => { up(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore(); delete c.dataset.ink; };
}
export function sigImage(c) {
  const o = document.createElement('canvas'), W = 360;
  o.width = W; o.height = Math.round(W * c.height / c.width);
  const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}

/**
 * 放大簽名：整個畫面變成簽名板。手機直拿時畫面轉 90 度，橫拿手機簽；
 * 按「確認」後把簽名縮放填回原本的小簽名板（之後照原本流程送出）。
 */
export function bigPad(target, done) {
  let rot = innerHeight > innerWidth;
  const W = rot ? innerHeight : innerWidth, H = rot ? innerWidth : innerHeight;
  const ov = document.createElement('div');
  ov.className = 'bigpad';
  ov.innerHTML = `<div class="bigbox" style="width:${W}px;height:${H}px;${rot ? 'transform:rotate(90deg) translateY(-100%);transform-origin:0 0;' : ''}">
    <canvas></canvas>
    <div class="bigbar"><button class="btn ghost sm" data-bclear>清除重簽</button><button class="btn ghost sm" data-bcancel>取消</button><span class="spacer"></span><button class="btn yellow" data-bok>確認</button></div></div>`;
  document.body.append(ov);
  const box = ov.firstElementChild, c = ov.querySelector('canvas');
  const k = Math.min(2, window.devicePixelRatio || 1), cw = c.clientWidth, ch = c.clientHeight;
  c.width = cw * k; c.height = ch * k;
  const g = c.getContext('2d'); g.scale(k, k); g.lineWidth = 3.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#14233b';
  let down = false, last = null, ink = false, box4 = null;
  // 手機自動轉向時，簽名板大小不變，只改旋轉
  const fit = () => { rot = innerHeight > innerWidth; box.style.transform = rot ? 'rotate(90deg) translateY(-100%)' : ''; box.style.transformOrigin = '0 0'; };
  addEventListener('resize', fit);
  // 記下筆跡範圍，縮回小簽名板時只取有簽的部分
  const grow = p => { const r = 6; box4 = box4 ? [Math.min(box4[0], p[0] - r), Math.min(box4[1], p[1] - r), Math.max(box4[2], p[0] + r), Math.max(box4[3], p[1] + r)] : [p[0] - r, p[1] - r, p[0] + r, p[1] + r]; };
  // 轉 90 度時，手指在螢幕上的位置要換算回簽名板座標
  const pt = e => {
    const x = rot ? e.clientY : e.clientX, y = rot ? innerWidth - e.clientX : e.clientY;
    return [x - c.offsetLeft, y - c.offsetTop];
  };
  const seg = (a, b) => { grow(a); grow(b); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  c.addEventListener('pointerdown', e => { down = true; try { c.setPointerCapture(e.pointerId); } catch (err) { /* 略過 */ } last = pt(e); seg(last, [last[0] + 0.1, last[1] + 0.1]); ink = true; e.preventDefault(); });
  c.addEventListener('pointermove', e => { if (!down) return; const p = pt(e); seg(last, p); last = p; e.preventDefault(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => c.addEventListener(n, () => { down = false; last = null; }));
  const close = () => { removeEventListener('resize', fit); ov.remove(); };
  ov.querySelector('[data-bclear]').onclick = () => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore(); ink = false; box4 = null; };
  ov.querySelector('[data-bcancel]').onclick = close;
  ov.querySelector('[data-bok]').onclick = () => {
    if (ink && target) {
      // 等比例縮小放回原本的簽名板
      const x0 = Math.max(0, box4[0]) * k, y0 = Math.max(0, box4[1]) * k;
      const sw = Math.min(c.width, box4[2] * k) - x0, sh = Math.min(c.height, box4[3] * k) - y0;
      const t = target.getContext('2d'), sc = Math.min(target.width * 0.9 / sw, target.height * 0.9 / sh);
      const w = sw * sc, h = sh * sc;
      t.save(); t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, target.width, target.height);
      t.drawImage(c, x0, y0, sw, sh, (target.width - w) / 2, (target.height - h) / 2, w, h); t.restore();
      target.dataset.ink = '1';
    }
    close();
    if (done) done(ink);
  };
}
