# Banqi (Terminal Style)

在 VSCode 下方面板（終端機旁邊）玩暗棋，畫面看起來就是一般的終端機輸出。

## 安裝與開啟

```bash
npm run package
code --install-extension vscode-banqi-0.1.0.vsix
```

安裝後，下方面板會多一個叫 **Task Log** 的分頁；或從命令選擇區執行 `Banqi: Open Board`。

開發時也可以直接在 VSCode 開啟這個資料夾，按 `F5` 啟動 Extension Development Host。

## 操作（全部用滑鼠）

- 點暗子（`░░`）：翻棋。第一個翻開的棋子決定你的顏色。
- 點自己的明子：選取，可走的位置會顯示綠色 `*`，可吃的子會反白成黃色。
- 再點目的地：移動或吃子。點其他地方取消選取。
- 底部指令列：
  - `[new]` 重新開局
  - `[mode:cpu|2p]` 對電腦／本機雙人（切換時會重開）
  - `[first:you|cpu]` 誰先手（對電腦模式）
  - `[glyph:漢|abc]` 棋子用中文或英文字母（紅大寫、黑小寫：K 帥、A 仕、E 相、R 俥、H 傌、C 炮、P 兵）
  - `[hide:esc]` 切到假的 build 輸出畫面；按 `Esc` 或雙擊畫面回來

## 規則（台灣常見暗棋）

- 4×8 棋盤，32 子全部蓋著。每回合可以翻一子，或走一步自己的明子。
- 每子只能上下左右走一格。
- 大吃小、同級可互吃：帥 > 仕 > 相 > 俥 > 傌 > 炮 > 兵；但兵可以吃帥，帥不能吃兵。
- 炮吃子必須隔一子（明暗皆可）跳吃，距離不限，可吃任何等級的敵方明子；炮不能直接吃相鄰的子。
- 不能吃暗子。
- 勝負：吃光對方，或對方輪到時無棋可走就贏；連續 50 步沒有翻棋或吃子判和。

## 偽裝

- 面板標題是「Task Log」，字型與顏色取自終端機設定（`terminal.integrated.fontFamily`、終端機配色）。
- 想改面板名稱，修改 `package.json` 裡 `viewsContainers.panel[0].title`。

## 測試

```bash
npm test
```
