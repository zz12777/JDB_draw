// 文件頁：賽前要準備的文件（QR code 海報、生僻字表、空白球桌圖、場次與拆桌小紙條）
// 只用公開的籤表資料，不用登入；從首頁與各系統上方的切換列進來
import { getState, subscribe } from '../live/js/store.js';
import { derive } from '../live/js/model.js';
import { sysNav } from '../live/js/ui.js';
import { docsView, docsClick } from '../live/js/docs.js';

const base = new URL('../', import.meta.url).href;
const $ = s => document.querySelector(s);
function render() {
  const s = getState();
  $('#top').innerHTML = `<img src="${base}live/img/logo.png" alt="" data-brand><div><h1>${s.title || '交大盃'}</h1><div class="sub">${s.edition || ''}　文件</div></div><span class="spacer"></span><div class="top-actions">${sysNav('docs', base)}</div>`;
  const ev = ($('#docev') || {}).value;
  $('#main').innerHTML = docsView(s, derive(s));
  if (ev && $('#docev')) $('#docev').value = ev;
}
document.addEventListener('click', ev => { const t = ev.target.closest('[data-doc]'); if (t) { const s = getState(); docsClick(t.dataset, s, derive(s)); } });
subscribe(() => { if (!document.activeElement || document.activeElement.tagName !== 'SELECT') render(); });
render();
