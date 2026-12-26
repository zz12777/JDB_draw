// 標誌固定用網站上的圖檔（live/img/logo.png），管理首頁不再提供更換。
// 只剩舊版大會台還會載入這支：清掉瀏覽器裡以前上傳過的圖。
try { localStorage.removeItem('jdb-brand'); } catch (e) { /* 無痕 */ }
