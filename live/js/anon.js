// 參賽者送出回饋或聯繫表單前先匿名登入（只在送出時載入，平常不影響頁面）
import { FIREBASE } from './config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
let authP = null;
export function anon() {
  authP = authP || (async () => {
    const [app, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-auth.js`)]);
    const a = au.getAuth(app.getApps().find(x => x.name === 'fb') || app.initializeApp(FIREBASE, 'fb'));
    if (a.authStateReady) await a.authStateReady();
    return a.currentUser || (await au.signInAnonymously(a)).user;
  })().catch(err => { authP = null; throw err; });
  return authP.then(async u => ({ uid: u.uid, token: await u.getIdToken() }));
}
