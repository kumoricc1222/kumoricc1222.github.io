# 石山巔林

GitHub Pages 靜態 Set 卡牌遊戲，提供經典三張配對、進階四張配對與趣味文案模式。

直接開啟 `index.html`，或以任意靜態 HTTP server 預覽。網站使用原生 HTML、CSS 與 JavaScript，不需安裝套件或建置。

- `index.html` 首頁、玩法入口與每日挑戰
- `gameyaritai.html` 規則、互動小測驗
- `normalmode.html`、`hardmode.html`、`crazmode.html` 三種遊戲入口
- `engine.js` 牌庫、配對判斷與固定種子洗牌
- `game.js` 牌局狀態、計時、提示與本機歷史紀錄
- `site.js` 主題、每日連結與小互動
- `style.css` 共用響應式版面

執行測試需要 Node.js 18 以上。

```sh
node --test tests/*.test.cjs
```

每日牌局以 `normalmode.html?daily=YYYY-MM-DD` 分享，同一日期與模式使用相同牌序。完成紀錄儲存於瀏覽器 localStorage，舊版 `setGameHistory` 可繼續閱讀。

GitHub Pages 使用 `main` 分支根目錄，合併後由 GitHub 建立網站。
