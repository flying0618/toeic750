# 淡水今天吃什麼：上線設定步驟

不設定也能用：會改用內建的 32 家店，紀錄只存在各自的瀏覽器。
照下面三步做完，就有 Google 地圖即時評分與評論、雲端紀錄、群組共用、照片。

## 1. Google 地圖金鑰（即時評分、評論、營業狀態）

1. 到 Google Cloud Console 建一個專案，綁定帳單帳戶（Places API 一定要綁卡，每個 SKU 每月有免費額度）。
2. 「API 和服務 → 程式庫」啟用 **Maps JavaScript API** 和 **Places API (New)**。
3. 「憑證 → 建立憑證 → API 金鑰」。
4. 一定要限制金鑰：
   - 應用程式限制：**網站**，加入 `https://flying0618.github.io/*`（之後改用別的網址就換掉）
   - API 限制：只勾 Maps JavaScript API、Places API (New)
5. 建議在「配額」把 Places API 每日請求數設上限（例如每天 100 次），避免被刷爆帳單。
6. 把金鑰填進 `config.js` 的 `mapsKey`。

這個金鑰會出現在網頁原始碼裡（Google 的瀏覽器金鑰都是這樣），所以第 4 步的網址限制一定要做。

**大約會用掉多少次**（價格請以官方價目表為準）：
- 每換一次「分類 × 地區」組合 = 1 次 Text Search（有要評分，所以算 Enterprise 級）。同一次開啟頁面重複選同一組不會再查。
- 按「看最新評論」= 1 次 Place Details（含評論）。
- 轉到店家時查「現在營業中」= 1 次 Place Details。
- 打開「地圖」分頁 = 1 次地圖載入。

## 2. Firebase（雲端紀錄、群組、照片）

1. 到 Firebase 主控台用同一個 Google Cloud 專案（或新建）。
2. **Authentication → 登入方式**：開啟 **Google**。
   **Authentication → 設定 → 授權網域**：加入 `flying0618.github.io`。
3. **Firestore Database → 建立資料庫**（選台灣 asia-east1 或附近的區域，正式版模式）。
4. **Firestore → 規則**：把本資料夾的 `firestore.rules` 整份貼上，按發布。
5. **專案設定 → 一般 → 你的應用程式 → 新增網頁應用程式**，複製 `firebaseConfig` 那一段，貼到 `config.js` 的 `firebase:`。

照片不用 Cloud Storage：上傳時先在手機縮成約 300 KB 以內的 JPG，存在那筆紀錄裡（Firestore 一筆上限 1 MiB）。
這樣免費的 Spark 方案就能用（Cloud Storage 現在要升級 Blaze 方案才能用）。

## 3. 上架

這個資料夾放在 GitHub 的 `toeic750` 專案裡。合併到 `main` 後，若 GitHub Pages 是從 `main` 根目錄發布，網址會是：

`https://flying0618.github.io/toeic750/tamsui-food/`

（請到 GitHub → Settings → Pages 確認發布來源。）

## 群組怎麼用

登入後到「群組」分頁 → 建立群組 → 複製邀請連結貼到 LINE。
朋友點連結、用 Google 登入，就會加入同一本帳。
每個人只能修改、刪除自己記的那幾筆；只有群組成員看得到紀錄和照片。
