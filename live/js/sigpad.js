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
