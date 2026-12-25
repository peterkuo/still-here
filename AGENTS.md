# still-here（哪張還在？）

本專案為獨立靜態 Web App，遵循同層 `../webapp-kit/AGENTS.md`、`docs/TASTE.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md`；無法存取共用庫時參考 `docs/WEBAPP-RULES.md`。

## 專案定位與例外
- **名稱**：繁體中文顯示名稱「哪張還在？」／資料夾與 Repo 名稱 `still-here`。
- **用途**：二手商品、韓星小卡、盲盒出清的一鍵標記圖與清單文案生成器（100% 本機零上傳）。
- **分享歸類（R053）**：屬於成果／生成器型工具，分享按鈕放主頁頁首（`#shareBtn`），匯出預覽窗支援 Web Share Files（若裝置支援）。
- **Beta 標記**：`v001 · Beta`（沿用 `version.js` 的 `const RELEASE = 'v001';`，頁首低調顯示 `v001 · Beta` 與純文字 `by TaiOne`）。
- **語系政策**：以繁體中文（台灣）與英文為主（中/簡/日/韓已完整翻譯，其餘 13 語系核心狀態完整在地化、長說明暫以英文回退，待轉正時補齊）。
- **雙 `<dialog>`**：主頁含 `exportDialog` 與 `helpDialog`，`site.js` 明確鎖定 `#helpDialog`，避免 `querySelector('dialog')` 誤抓匯出預覽窗。
- **離線與歷史封存限制**：禁止在 `index.html` / `app.js` / `locales.js` 出現靜態 `href=`、`src=`、`fetch(` 或非 `getItem`/`setItem`/`removeItem` 之 `localStorage` 呼叫，確保 `offline.html` 與 `history.mjs` `fixedHTML` 嚴格通過隔離檢查。

## 常用指令
```powershell
node tools/icons.mjs
node tools/offline.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
