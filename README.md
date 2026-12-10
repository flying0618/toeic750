# 飛往 750

多益單字練習網頁：3,004 個字（每字附實用例句與中文翻譯）、分級測驗、每日挑戰、字卡、選擇題、聽力、聽寫拼字、句子重組、我的最愛、自組考卷、目標規劃、背景音樂、與朋友即時對戰。

網址：https://flying0618.github.io/toeic750/

## 單字來源

- **TOEIC Service List (TSL) 1.2**，Browne, C. & Culligan, B.（1,247 字）
- **New General Service List (NGSL) 1.2**，Browne, C., Culligan, B. & Phillips, J.（選用排名第 1,381 名以後的 1,757 字，加上舊版保留的常用字）
- 官方網站：https://www.newgeneralservicelist.com
- 兩份詞表皆以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 授權。依此授權，`words.js`（詞表加上本專案自編的中文解釋與例句）同樣以 CC BY-SA 4.0 釋出。

依官方頻率排名分成 4 個航段。中文解釋、例句、例句翻譯與文法題為本專案自編，非 ETS 官方試題。背景音樂與音效以 Web Audio 即時合成，為本專案自創。

## 紀錄保存

- 進度存在各自的瀏覽器（localStorage + IndexedDB 雙份）
- 可加入主畫面當 App 使用，可離線
- 可下載備份檔或複製進度代碼，在其他裝置還原

## 對戰

- 五種玩法：經典對決、血量戰、搶答賽、聽寫競速、道具戰。玩法參考了 Kahoot（依速度計分）、Wayground／Quizizz（道具）、Blooket（多種遊戲模式）的公開說明，計分與段位規則是本專案自行設計。
- 段位：青銅、白銀、黃金、白金、鑽石、大師，每級 3 星，記錄在各自的瀏覽器。

- 機器人對戰、挑戰連結（把自己的作答錄影做成網址傳給朋友）不需要任何伺服器。
- 即時對戰使用 [PeerJS](https://github.com/peers/peerjs) 1.5.5（MIT License，檔案 `peerjs.min.js`），透過 PeerJS 的免費公用配對伺服器（0.peerjs.com）建立 WebRTC 點對點連線。公用伺服器沒有服務保證；部分公司、學校網路會擋點對點連線，此時請改用挑戰連結。
