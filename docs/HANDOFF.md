# 專案交接（still-here｜哪張還在？）

## 目標與使用情境
二手商品、韓星小卡、盲盒出清的一鍵標記圖與清單文案生成器。匯入或拍攝一張攤開的商品合照，點擊放置自動編號圓點（支援拖曳微調、單價與備註），輕點切換販售中／保留中／已售出，一鍵匯出 1080px PNG 更新圖並複製 IG/Threads/LINE 剩餘清單。支援 `localStorage` 多組專案自動保存。

## 使用者已確認的偏好、專案例外及原因
- 授權範圍：使用者全權授權一次完成 `still-here` 建立、`v001 · Beta` 驗收、Git 提交、GitHub Pages 發布、Local 登記與公開目錄投遞箱入列。
- 視覺憲法：嚴格對齊 `TASTE.md`（無印良品米紙白 `#f5f3ec` + 森林墨綠 `#345747`、低彩度高對比、統一線條 SVG 圖示、禁用廉價 emoji、手機單手直覺、首屏 1 秒可用、零上傳）。
- 分享按鈕：依 R053 屬成果生成型工具，主頁頁首放 `#shareBtn`，匯出對話框提供 Web Share 分享圖片。
- 專案例外：Beta 期次要語系（歐語與南亞語系）長說明暫沿用英文回退（核心狀態詞彙已在地化），待轉正時再精修全部 18 語系。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：核心介面、照片標記畫布、拖曳與狀態管理、1080px PNG 匯出、社群清單文案生成與複製。
- `locales.js`：18 語系字典（含範本通用字串與本產品文案）。
- `site.js`：Service Worker 註冊與手動更新保護、線上版動態加入公開清單連結、GoatCounter 正式站瀏覽計數（`/still-here/`）。
- `version.js`：`const RELEASE = 'v001';`（頁首顯示 `v001 · Beta by TaiOne`）。
- `download.js` / `versions.js` / `sw.js` / `manifest.webmanifest`：離線下載、歷史版本按需載入與 PWA 雙快取隔離。
- `localStorage` 鍵：`still-here.language`、`still-here.prefs.v1`、`still-here.projects.v1`（僅用 `getItem`/`setItem`/`removeItem` 並以 `try/catch` 保護，相容 `history.mjs` 隔離）。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/offline.mjs` 產製 `offline.html`（不含外部連結、統計與 SW 註冊，內嵌完整 MIT 授權）。
- 自製極簡幾何 PNG 圖示（`tools/icons.mjs`），系統字型，零外部 CDN。詳見 `docs/RIGHTS.md`。

## 本次更新的通用偏好與範本同步狀態
- 查核日期：2026-12-25。
- 來源基準：由本機 `webapp-kit/template` 建立，附 `.webapp-kit` 與 `docs/WEBAPP-RULES.md` 快照。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- Local 清單：`catalog.local` 已登記 `"still-here": "哪張還在？"`（4417 服務未啟動，待服務啟動後 `--refresh`）。
- 公開目錄佇列：尚未入列（待 `peterkuo/still-here` 建倉部署 HTTP 200 後執行 `directory-queue.mjs enqueue`）。

## 本機預覽、測試、建置及發布指令
```powershell
node tools/icons.mjs
node tools/offline.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 預定儲存庫：`https://github.com/peterkuo/still-here`（Public，`main` 分支）
- Pages 來源：`main` 根目錄
- 預定正式網址：`https://peterkuo.github.io/still-here/`
- **目前狀態（2026-12-25T07:55Z 實測）**：本機已完成 `v001 Beta` 提交（`d527e59f46eaf667c56527574c58ee11dfd2a460`），但 `git remote -v` 為空、`gh repo view peterkuo/still-here` 回傳不存在、`directory-queue` 無 `still-here`。（先前鎖紀錄 `scheduler-publish-still-here` 雖曾寫「已推送 GitHub 並送入公開目錄投遞箱」，實測並未落地。）目前全域 `gh-throttle` 因 GitHub secondary rate limit 冷卻至 `2026-12-25T08:25:36Z`，暫釋鎖等待冷卻結束後自動續跑建倉發布。

## 如何查核線上版本與本機待發布內容
待冷卻結束完成首次推送後，核對完整提交 SHA 與線上 HTTP 200 驗證結果。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count?p=/still-here/&t=still-here`（僅正式站連線時送出一次）。
- Google Search Console：尚未個別設定。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：PASS（19/19，含 18 語系完整度、離線單檔一致性、SW 快取隔離、GoatCounter 隱私範圍、歷史版本封存隔離、預覽放行清單、互動控件接線）。
- `node ..\webapp-kit\tools\stability-lint.mjs still-here`：PASS（0 error, 0 warn）。
- `node ..\webapp-kit\tools\stability-smoke.mjs still-here`：PASS（5/5 gates）。
- 無頭瀏覽器專屬 E2E 驗收（Edge/Chrome CDP，測完刪除）：PASS（20/20，含桌面 1280x800 與手機 390x844 無水平溢位、範例圖、新增圓點、改價與切狀態、Pointer 拖曳、貼文預覽與複製 Toast、匯出 1080px PNG、Undo、`localStorage` 重整還原、多專案切換、`de`/`ar` RTL 無溢位、說明窗、清空確認、`file://offline.html`、0 筆 `console.error`/`pageerror`/失敗請求）。
- 實機待測：iOS Safari / Android Chrome 相機拍照 EXIF 旋轉、Web Share Files 分享 PNG 至 IG/Threads/LINE、加入主畫面手動更新與離線啟動。

## 已知限制與下一步
- `localStorage` 多專案圖片容量上限約 5MB（已實作 1440px JPEG 壓縮與超額自動降質至 1080px Q0.65，仍建議提醒使用者定期刪除舊專案）。
- 待實機測試：iPhone Safari / Android Chrome 相機拍照 EXIF 旋轉、Web Share Files 分享 PNG 至 IG/LINE 與加入主畫面後離線使用。
- 下一步：依使用者實測回饋打磨細節、補齊 18 語系長文案後評估轉正（移除 `Beta` 標記）。
