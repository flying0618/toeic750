// Firebase 免費 Spark 方案（不用綁卡）。這段設定本來就會公開在網頁裡，不是密碼；
// 資料靠 firestore.rules 保護：只有拿到群組網址的人才讀寫得到。
window.TSF_CONFIG = {
  // Google 地圖金鑰（獨立的 Google Cloud 專案，每日用量上限設在免費額度內）
  mapsKey: "AIzaSyBM5vZBJ_XWa_EFXpTNFw4jAOkDNRJZFos",
  firebase: {
    "apiKey": "AIzaSyATkpiBdSy7Fl82Ec76GameHLARqbFSB_E",
    "authDomain": "tamsui-food-55bc9d.firebaseapp.com",
    "projectId": "tamsui-food-55bc9d",
    "appId": "1:480560548197:web:096d5143bd22eb22dd398c",
    "messagingSenderId": "480560548197"
  }
};
