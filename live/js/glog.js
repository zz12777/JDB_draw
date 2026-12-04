// 比分修改紀錄：一局已有完整比分，之後被改掉時記下改前、改後與修改者（大會台成績視窗可查）。
// 逐字輸入不會每一下都記：游標離開這一局的兩格時才比對一次。
import { fmtTime } from './model.js';
import { esc, icon } from './ui.js';

const GN = '一二三四五';
const val = (box, key) => [...box.querySelectorAll('input[data-g]')].filter(i => keyOf(i) === key).map(i => i.value.trim());
let keyOf = () => '';
const pending = new Map();

/**
 * opt.key(input) → 這一局的識別（同一局兩格相同）
 * opt.save(input, from, to) → 寫入紀錄
 */
export function trackGameEdits(opt) {
  keyOf = opt.key;
  document.addEventListener('focusin', ev => {
    const t = ev.target; if (!(t.dataset && t.dataset.g)) return;
    const k = keyOf(t); if (pending.has(k)) return;
    pending.set(k, val(document, k).join(':'));
  });
  document.addEventListener('focusout', ev => {
    const t = ev.target; if (!(t.dataset && t.dataset.g)) return;
    const k = keyOf(t), r = ev.relatedTarget;
    if (r && r.dataset && r.dataset.g && keyOf(r) === k) return; // 還在同一局
    const from = pending.get(k); pending.delete(k);
    const to = val(document, k).join(':');
    // 改前要是完整比分（兩邊都有數字）才算修改
    if (!from || !/^\d+:\d+$/.test(from) || from === to) return;
    opt.save(t, from, to);
  });
}

/** 加一筆到紀錄（保留最近 25 筆） */
export const glogAdd = (r, e) => { r.glog = (Array.isArray(r.glog) ? r.glog : []).concat(e).slice(-25); };

/** 成績視窗用：和裁判變動同樣格式（依時間由上而下，最新一筆粗體），預設收起 */
export function glogHtml(m, open) {
  const l = Array.isArray(m.rec.glog) ? m.rec.glog : [];
  if (!l.length) return '';
  const list = open ? `<div><ul>${l.map((x, i) => `<li${i === l.length - 1 ? ' class="cur"' : ''}>${fmtTime(x.ts)} ${esc(x.n)}　${m.team && x.p != null ? `第${GN[x.p] || ''}點 ` : ''}第${GN[x.gi] || ''}局 ${esc(x.f)} → ${esc(x.t && x.t !== ':' ? x.t : '清除')}</li>`).join('')}</ul></div>` : '';
  return `<div class="refline small"><span class="muted">比分修改</span>${list}<button class="btn ghost sm" data-glogopen aria-expanded="${!!open}">${icon(open ? 'chevup' : 'chevdown')}${open ? '收合' : `${l.length} 筆`}</button></div>`;
}
