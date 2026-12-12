// 雲端資料庫設定（Firebase）。這段設定本來就會隨網頁公開，權限由資料庫的安全性規則控管。
export const FIREBASE = {
  apiKey: 'AIzaSyCIO7LlDIzBjSPnuGvI2XdcePWUV6A7QfE',
  authDomain: 'nctu-ttc.firebaseapp.com',
  databaseURL: 'https://nctu-ttc-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'nctu-ttc',
  storageBucket: 'nctu-ttc.firebasestorage.app',
  messagingSenderId: '425980244667',
  appId: '1:425980244667:web:09eaca0e99e9b232442f9e',
};
/**
 * 現在是第幾屆：存在資料庫 cur（大家可讀、管理員可改），首頁「封存」按下後會自動換到下一屆，不用改程式。
 * cur = { live: 't14', reg: 'r14', arch: { 13: 封存時間 } }；讀不到時用上次記住的值，再不行用下面的預設。
 * 網址加 ?ed=13 可以看已封存那一屆的賽程與成績（唯讀）。
 */
const DEF_CUR = { live: 't13', reg: 'r14' };
const CUR_KEY = 'jdb-cur';
const cur = await (async () => {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(CUR_KEY) || 'null'); } catch (e) { /* 無法讀取 */ }
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2500);
    const r = await fetch(`${FIREBASE.databaseURL}/cur.json`, { signal: ctl.signal }); clearTimeout(t);
    const v = r.ok ? await r.json() : null;
    if (v && /^t\d+$/.test(v.live || '')) { try { localStorage.setItem(CUR_KEY, JSON.stringify(v)); } catch (e) { /* 無法暫存 */ } return v; }
  } catch (e) { /* 離線或逾時 */ }
  return saved || DEF_CUR;
})();
const askEd = Number(new URLSearchParams(location.search).get('ed')) || 0;
/** 目前這一屆的編號（13、14…） */
export const CUR_ED = Number(String(cur.live).slice(1));
/** 已封存的屆數，例如 [13] */
export const ARCHIVED = Object.keys(cur.arch || {}).map(Number).sort((a, b) => a - b);
/** 正在看已封存的那一屆（網址 ?ed=13） */
export const VIEW_ED = askEd && askEd !== CUR_ED && ARCHIVED.includes(askEd) ? askEd : 0;
/** 比賽資料的位置（資料庫 t13、t14…） */
export const ROOT = VIEW_ED ? `t${VIEW_ED}` : cur.live;
/** 報名系統這一屆的資料位置（資料庫 reg/這個值） */
export const REG_ROOT = cur.reg || DEF_CUR.reg;
/** 可登入大會台的帳號（實際權限以資料庫規則為準，這裡只用來顯示提示） */
export const ADMINS = ['nctugtt@gmail.com', 'nctuttc@gmail.com'];
/** 公開頁每隔幾秒更新一次 */
export const POLL_SECONDS = 15;
