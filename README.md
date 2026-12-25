# 哪張還在？ · Still Here?

**Live URL:** https://peterkuo.github.io/still-here/

**Public Directory:** https://peterkuo.github.io/webApps/

**Version:** `v001 · Beta`

二手商品、韓星小卡、盲盒出清的一鍵標記圖與清單文案生成器。拍一張攤開的合照，點擊自動放上編號圓點，一鍵切換「販售中／保留中／已售出」，立即匯出 **1080px 高解析 PNG 更新圖**，並產生可直接貼到 IG / Threads / LINE 的剩餘商品清單。

A local-first photo status marker & checklist generator for resellers, K-pop photocard traders, and blind-box clear-outs. Import or snap one group photo, tap to place numbered dots, drag to adjust, toggle Available / Hold / Sold, and export a crisp 1080px PNG plus a ready-to-paste text checklist.

## Key Features
- **100% 本機零上傳**：照片僅在瀏覽器內縮放並儲存於 `localStorage`，不傳送到任何伺服器，不需登入帳號。
- **一鍵標記與狀態切換**：點擊圖片自動遞增編號（1, 2, 3…）、按住圓點拖曳微調、輕點圓點循環切換「販售中 / 保留中 / 已售出」（克制細線 `×` 與保留小標）。
- **選填品項備註與單價**：支援圖上顯示單價膠囊、幣別切換（`$`、`NT$`、`¥`、`₩`、`USD`）與剩餘總額自動加總。
- **高解析 1080px PNG 匯出**：支援極簡標題與統計日期底列，並提供預覽視窗、重新下載與支援裝置的系統圖片分享（Web Share）。
- **社群清單一鍵複製**：同步產生 IG / Threads / LINE 貼文文字，可切換是否含保留中／已售出。
- **多組出清專案與復原**：支援多組專案自動保存、拖放／貼上圖片匯入、內建範例圖與 30 步復原（Undo）。
- **離線可用與單檔下載**：內建 Service Worker 離線快取，並可於「？」說明頁下載單檔離線 `still-here.html`（`Ctrl+S` / `⌘S`）。

## Privacy & Analytics
- Photos, marker positions, prices, titles, and preferences stay strictly in your browser’s `localStorage`.
- On the official GitHub Pages URL (`https://peterkuo.github.io/still-here/`), anonymous page views are counted once per visit via [GoatCounter](https://www.goatcounter.com/help/pixel) without query strings, hashes, or user data. Offline HTML downloads and local previews never send analytics.
- See [docs/RIGHTS.md](docs/RIGHTS.md) for asset and privacy details.

## Platforms & Installation
- Works on modern mobile and desktop browsers (Safari, Chrome, Edge, Firefox).
- **iPhone / iPad:** Safari → Share → Add to Home Screen.
- **Android:** Chrome → ⋮ menu → Install or Add to Home screen.
- **Offline HTML:** Open `?` Help and click “下載離線版 HTML” (`Ctrl+S` / `⌘S`).

## Languages
Default interface is Traditional Chinese (Taiwan), with built-in support for English and 16 additional locales via the header selector (18 locales total in `locales.js`). Note: during `v001 · Beta`, secondary European/South Asian locales use English fallback for newer UI strings.

## Limitations
- `localStorage` capacity is typically ~5 MB across all sets; large photos are automatically resized (up to 1440px JPEG) and re-compressed when approaching quota. Delete old sets to free space if needed.
- Clearing browser site data removes saved sets.

## Development & Verification
```bash
node tools/icons.mjs
node tools/offline.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## License & Author
I write under the pen name **TaiOne**, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

Licensed under the [MIT License](LICENSE).
