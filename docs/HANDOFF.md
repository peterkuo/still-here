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
- `version.js`：`const RELEASE = 'v002';`（頁首顯示 `v002 · Beta by TaiOne`）。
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
- **目前狀態（2026-12-25T08:38Z 實測）**：本機 `v001 Beta` 程式與驗收均已完成並提交於乾淨 `main` 分支（初始機能提交 `d527e59f46eaf667c56527574c58ee11dfd2a460`），`git remote -v` 為空、`peterkuo/still-here` 尚未建倉、`directory-queue` 尚未入列。因帳號跨對話連續建倉已第三度觸發 GitHub secondary rate limit 全域冷卻（最新冷卻至 `2026-12-25T09:08:29Z`，由 `f8fdc8e7-ac18-4514-a828-144ee16f4f8c` 設定），依規範不繞過節流、不佔鎖、不無限排程，已釋放鎖交回給冷卻結束後的排程或使用者一鍵發布。

## 如何查核線上版本與本機待發布內容
冷卻結束後依序執行以下指令即可一次發布並入列：
```powershell
Set-Location C:\projects\webApp\webapp-kit
node tools/lock.mjs acquire still-here "publish-still-here" "發布 still-here v001 Beta" 120
node tools/gh-throttle.mjs acquire --wait 600 --owner still-here
Set-Location C:\projects\webApp\still-here
gh repo create peterkuo/still-here --public --source=. --remote=origin --push
gh repo edit peterkuo/still-here --description "100% local-first photo status marker & remaining-items checklist generator for resellers and collectors (1080px PNG export)." --homepage "https://peterkuo.github.io/still-here/"
gh api --method POST repos/peterkuo/still-here/pages -f "source[branch]=main" -f "source[path]=/"
# 驗證 https://peterkuo.github.io/still-here/ 與 version.js 回傳 HTTP 200 後：
Set-Location C:\projects\webApp\webapp-kit
node tools/directory-queue.mjs enqueue still-here --version v001 --url https://peterkuo.github.io/still-here/
node tools/catalog.mjs --refresh
node tools/lock.mjs release <token> "v001 Beta 已上線並送入目錄投遞箱"
```

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count?p=/still-here/&t=still-here`（僅正式站連線時送出一次）。
- Google Search Console：尚未個別設定。

## 已測項目與結果、實機待測項目
- **v002 修繕摘要（2026-12-26，依 `docs/REVIEW.md`）**：
  1. 空狀態收合 `.project-bar`、`.side-pane` 與 `.stats-row`（`.workspace.empty-only` 單欄置中），單一綠色主焦點；空專案停用 `#exportPng` / `#copyList` 並防呆不複製 `noItemsYet` 提示字。
  2. 選項各歸其位：`#currencySelect` 移至 `#itemsPanel` 頂端選項列；`#showHeaderFooter` 移入 `#exportDialog` 預覽圖下方並支援勾選即時重繪預覽 Canvas。
  3. 重整匯出預覽流：按 `#exportPng` 先開 `#exportDialog` 預覽，移除自動下載避免手機雙彈窗衝突，由使用者點「下載 PNG」或「分享圖片」觸發；`#toast` 升級為 Top Layer `popover="manual"`（R098）。
  4. 修補互動與防誤觸：`endDrag` 補叫 `renderMarkers()`、列表輸入框 `onfocus` 同步高亮對應圓點、`.row-price` 改 `type="text" inputmode="decimal"` 寫回正規化字串、移除原生 `confirm()` 改為清空圓點／刪除專案＋Toast 一鍵「復原」（R099）、補桌面 `Ctrl+Z / ⌘Z` 與 `Delete` 快捷鍵、貼邊圓點徽章與價格膠囊防裁切、手機 `.status-chip` / `.row-del` / `.seg-btn` 44px 熱區（R100）、範例圖清空冗餘 Undo 快照與換照片提示清空舊圓點。
- `node tools/offline.mjs`：已重建 `v002` 離線單檔。
- `node --test tools/verify.mjs`：PASS（19/19，含 18 語系完整度、離線單檔一致性、SW 快取隔離、GoatCounter 隱私範圍、歷史版本封存隔離、預覽放行清單、互動控件接線）。
- `node ..\webapp-kit\tools\stability-lint.mjs still-here`：PASS（0 error, 0 warn）。
- `node ..\webapp-kit\tools\stability-smoke.mjs still-here`：PASS（5/5 gates）。
- 實機待測：iOS Safari / Android Chrome 相機拍照 EXIF 旋轉、Web Share Files 分享 PNG 至 IG/Threads/LINE、加入主畫面手動更新與離線啟動。

## 已知限制與下一步
- `localStorage` 多專案圖片容量上限約 5MB（已實作 1440px JPEG 壓縮與超額自動降質至 1080px Q0.65，仍建議提醒使用者定期刪除舊專案）。
- 待實機測試：iPhone Safari / Android Chrome 相機拍照 EXIF 旋轉、Web Share Files 分享 PNG 至 IG/LINE 與加入主畫面後離線使用。
- 下一步：依使用者實測回饋打磨細節、補齊 18 語系長文案後評估轉正（移除 `Beta` 標記）。
