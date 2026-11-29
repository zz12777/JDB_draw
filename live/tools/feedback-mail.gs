// 交大盃網頁「問題與建議回報」寄信通知（Google Apps Script）
// 每 5 分鐘檢查資料庫 t13/feedback 有沒有新的回饋，有的話寄一封信給執行這份程式的 Google 帳號。
// 用執行者自己的 Google 帳號權限讀資料庫，所以執行者必須是 Firebase 專案的擁有者或編輯者。
// 設定步驟：
// 1. 到 script.google.com 新增專案，把這份程式貼進 Code.gs。
// 2. 專案設定勾選「在編輯器中顯示 appsscript.json」，把下方 MANIFEST 的內容貼進 appsscript.json。
// 3. 選擇函式 setup 按「執行」，依畫面授權。之後就會自動每 5 分鐘檢查一次。

const DB = 'https://nctu-ttc-default-rtdb.asia-southeast1.firebasedatabase.app';
const PATH = 't13/feedback';

function check() {
  const props = PropertiesService.getScriptProperties();
  const last = Number(props.getProperty('last') || 0);
  const url = `${DB}/${PATH}.json?orderBy=%22ts%22&startAt=${last + 1}&access_token=${ScriptApp.getOAuthToken()}`;
  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error(res.getContentText());
  const list = Object.values(JSON.parse(res.getContentText()) || {}).sort((a, b) => a.ts - b.ts);
  if (!list.length) return;
  const body = list.map(x => `${Utilities.formatDate(new Date(x.ts), 'Asia/Taipei', 'yyyy/MM/dd HH:mm')}　${x.p || ''}\n${x.t}`).join('\n\n');
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), `交大盃網頁收到 ${list.length} 則回饋`, body);
  props.setProperty('last', String(list[list.length - 1].ts));
}

function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('check').timeBased().everyMinutes(5).create();
  check();
}

/* MANIFEST（appsscript.json）
{
  "timeZone": "Asia/Taipei",
  "runtimeVersion": "V8",
  "oauthScopes": [
    "https://www.googleapis.com/auth/firebase.database",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/script.external_request",
    "https://www.googleapis.com/auth/script.send_mail",
    "https://www.googleapis.com/auth/script.scriptapp"
  ]
}
*/
