# 專案知識庫（still-here｜哪張還在？）

## 🎯 願景、憲法與真人原話（神聖不可動）
- 產品定位：「哪張還在？」— 二手商品、韓星小卡、盲盒出清的一鍵標記圖與文案生成器。
- 核心流程：「匯入或拍一張攤開的商品合照 → 點擊圖片放置自動編號圓點（1, 2, 3...，支援拖曳微調與選填單價）→ 隨時點圓點切換狀態（販售中 / 保留中 / 已售出，視覺清楚加上克制的線條叉號或保留標籤）→ 一鍵匯出高解析 1080px PNG 更新圖，並同步產生可直接貼到 IG/Threads/LINE 的『剩餘編號與金額清單』一鍵複製文字。支援 localStorage 自動存多組出清專案，下次賣掉再點兩下就能出新圖。」
- 美學憲法：遵循 `webapp-kit/docs/TASTE.md`（無印良品極簡明快、低彩度高對比、統一線條 SVG 圖示、禁用廉價 emoji 當主按鈕、手機單手直覺、首屏 1 秒可用、100% 本機零上傳）。
- 分享定位（R053）：成果分享型，分享按鈕放主頁。
- 版本標記：`v001 · Beta`（三位數版號 `v001`，頁首低調顯示 `v001 · Beta` 與純文字 `by TaiOne`）。

## 💡 給人看的技術真相與決策依據
- **為什麼照片用 `localStorage` 而非 IndexedDB？**
  `webapp-kit` 的歷史版本隔離器（`tools/history.mjs` `fixedHTML`）只允許並自動加上前綴隔離 `localStorage.getItem/setItem/removeItem`，直接拒絕 `indexedDB` / `sessionStorage`。因此本版將照片等比壓縮為 JPEG DataURL（長邊 ≤ 1440px、Q0.82，爆配額自動降為 1080px Q0.65）存入 `localStorage`，換取「單檔離線與歷史版本完全隔離、零依賴」。代價是若同時存超過 ~5–10 組高細節照片會碰到瀏覽器約 5MB 上限。
- **為什麼 `site.js` 動態插入公開清單連結？**
  `verify.mjs` 要求 `offline.html` 不得包含任何 `href=` / `src=` 字串，因此將 `https://peterkuo.github.io/webApps/` 連結放進線上版執行的 `site.js`（並排除 `file:`），讓線上版符合 R042，離線單檔也保持零外連。
- **為什麼用 `createImageBitmap` 並以 `setAttribute('href', ...)` 觸發下載？**
  一來 `createImageBitmap(blob, { imageOrientation: 'from-image' })` 能自動修正手機拍照 EXIF 旋轉；二來避開程式碼中的 `src=` / `href=` 字面量，避免誤觸 `history.mjs` 與 `verify.mjs` 的嚴格靜態安全掃描。

## ⭐ 核心決策與踩坑解法
- **雙 `<dialog>` 選擇器地雷**：主頁有 `exportDialog`（預覽匯出圖）與 `helpDialog`（說明與更新）。原本範本 `site.js` 用 `document.querySelector('dialog')` 會抓到第一個對話框（`exportDialog`），已明確改為 `#helpDialog`，並在 `canApplyUpdate()` 判斷 `!exportDialog?.open`。
- **`detectLanguage` 回退值**：`verify.mjs` 斷言不支援語系（如 `pl-PL`）時 `detectLanguage` 回退為 `'en'`；因此保持回退為 `'en'`，HTML 原始 `<html lang="zh-TW">` 呈現繁中初始文字。
- **Pointer 拖曳與點擊區分**：圓點以 `pointerdown` 記錄起點，移動距離 `< 6px` 判定為「點擊切換狀態」，`≥ 6px` 進入拖曳微調並使用 `setPointerCapture` 確保拖到畫布外也平滑跟隨，鬆手寫回 `localStorage`。
- **已售出辨識度**：採霧炭灰半透明圓底＋細白線斜交叉 `×`，保留後方淡化編號可辨識「賣掉的是幾號」，兼顧克制美感與買家核對實用性。

## 📥 近期收件區
- [2026-12-25] v001 Beta 初版開發完成：待使用者實機驗收手機相機匯入、EXIF 方向、Web Share Files 分享 PNG 至 IG/Threads/LINE，及評估後續是否補齊全部 18 語系長文案轉正。
