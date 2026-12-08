// 生僻字讀音：大會台與文件頁共用。
// 只存「字 → 同音字」，名單從目前的籤表即時找出來（不把姓名寫進程式碼）
export const RARE = { 貽: '宜', 亘: '宣', 晟: '成', 恂: '旬', 璿: '旋', 驊: '華', 潁: '影', 粘: '黏', 閎: '宏', 榞: '元', 宬: '成', 琮: '從', 岦: '立', 崴: '威', 昜: '陽', 旻: '民', 䧮: '憲', 浤: '宏', 丰: '風', 浡: '勃', 巽: '訊',
  伃: '于', 雰: '芬', 彣: '文', 苡: '以', 霈: '配', 歆: '欣', 錞: '純', 楹: '迎', 媗: '宣', 緁: '捷', 玗: '于', 倢: '捷', 珈: '家', 熏: '勳', 媞: '提', 淯: '育', 堻: '堅', 紓: '書', 芓: '子', 姸: '研', 扈: '戶', 蒨: '欠', 琬: '晚', 玠: '介', 葳: '威', 崨: '捷', 瀞: '靜' };

import { sideText } from './model.js';
const PILL = ['男單', '女單', '男雙', '女雙', '男團', '女團', '社團'];
/** 從籤表找出有生僻字的隊名或姓名：[{ ev, no, full, chars }] */
export function rareListOf(D) {
  const out = [], seen = new Set();
  D.events.slice().sort((a, b) => PILL.indexOf(a.name) - PILL.indexOf(b.name)).forEach(e => e.matches.slice().sort((a, b) => (a.stage === 'F') - (b.stage === 'F') || a.num - b.num).forEach(m => [m.A, m.B].forEach(S => {
    if (!S || !S.name) return;
    const full = sideText(S, m.team), key = `${e.name}|${full}`;
    if (seen.has(key)) return;
    const chars = [...new Set([...String(S.name)].filter(c => RARE[c]))];
    if (!chars.length) return;
    seen.add(key); out.push({ ev: e.name, no: m.no, full, chars });
  })));
  return out;
}
