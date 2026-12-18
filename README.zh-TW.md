# 暗棋 Banqi（Chinese Dark Chess）· VSCode 終端機風格

[English](README.md) | **正體中文** · [VS Code 市集](https://marketplace.visualstudio.com/items?itemName=igouist.vscode-banqi)

在 VSCode 下方面板（就是終端機那一格）下暗棋。畫面長得跟一般的終端機輸出一樣，路過的人只會以為你在跑 `npm run dev`。

暗棋的英文是 **Banqi**，也叫 **Chinese Dark Chess** 或 Half Chess（半棋），是用象棋棋子在半張棋盤上玩、棋子一開始全部蓋著的遊戲。

![在 VSCode 下方面板下暗棋的畫面](docs/screenshot.png)

## 特色

- **放在下方面板**：和「終端機」「輸出」同一排，不佔編輯區。
- **看起來就是終端機**：字型、字級、配色都沿用你自己的終端機設定，開頭還有一行假的 shell 提示字元。
- **全部用滑鼠下**：點暗子翻棋，點自己的棋子再點目的地就移動或吃子。
- **對電腦或雙人**：可以對電腦下（三種難度），也可以兩個人在同一台電腦輪流下。
- **一鍵偽裝**：按 `Esc` 切到假的 `npm run build` 輸出畫面，雙擊或再按一次 `Esc` 回到棋局。
- **正體中文介面**：紅方「帥仕相俥傌炮兵」，黑方「將士象車馬包卒」；也可以改用英文字母顯示棋子，更不顯眼。
- **切走也不會中斷**：切到別的面板分頁再回來，棋局都還在。

## 安裝

### 從 VS Code 市集安裝（建議）

到[市集頁面](https://marketplace.visualstudio.com/items?itemName=igouist.vscode-banqi)按安裝，或在 VSCode 的擴充功能面板（`Ctrl+Shift+X`）搜尋 **Banqi** 或「暗棋」。

或用命令列：

```bash
code --install-extension igouist.vscode-banqi
```

### 從 Release 安裝

1. 到本專案的 [Releases 頁面](https://github.com/Igouist/vscode-banqi/releases)下載最新的 `vscode-banqi-x.y.z.vsix`。
2. 在 VSCode 開啟命令選擇區（`Ctrl+Shift+P`），執行 **Extensions: Install from VSIX...**，選剛剛下載的檔案。

或用命令列：

```bash
code --install-extension vscode-banqi-0.2.1.vsix
```

### 從原始碼打包

需要 Node.js 20 以上。

```bash
git clone https://github.com/Igouist/vscode-banqi.git
cd vscode-banqi
npm run package
code --install-extension vscode-banqi-0.2.1.vsix
```

`npm run package` 會用 `npx` 下載 [`@vscode/vsce`](https://github.com/microsoft/vscode-vsce) 打包，不需要先 `npm install`。

## 開始下棋

裝好後，下方面板會多一個 **工作日誌** 分頁，點進去就能開始。也可以在命令選擇區輸入「暗棋」執行：

| 指令 | 作用 |
| --- | --- |
| `暗棋：開啟棋盤` | 打開並切換到棋盤 |
| `暗棋：新局` | 重新開一局 |
| `暗棋：切換偽裝畫面` | 切換假的 build 輸出畫面 |

分頁名稱和命令會跟著 VSCode 的介面語言切換：介面是英文時，分頁叫 **Task Log**，命令是 `Banqi: Open Board`、`Banqi: New Game`、`Banqi: Toggle Disguise Screen`。棋盤裡的文字一律是中文。

### 操作

- 點暗子 `░░`：翻棋。整局第一個被翻開的棋子決定翻的人執紅還是執黑。
- 點自己的明子：選取。可以走的空格會出現綠色 `*`，可以吃的子會變成黃底。
- 再點目的地：移動或吃子。點別的地方取消選取。
- 選取棋子時點暗子只會取消選取，不會翻棋，避免誤翻。

### 底部指令列

| 按鈕 | 作用 |
| --- | --- |
| `[新局]` | 重新開局 |
| `[模式:對電腦]` / `[模式:雙人]` | 切換對電腦或雙人對戰（會重新開局） |
| `[先手:你]` / `[先手:電腦]` | 對電腦時誰先下（會重新開局） |
| `[難度:簡單]` / `[難度:普通]` / `[難度:困難]` | 電腦難度，點一下切換；從電腦的下一步開始生效，不用重開局 |
| `[棋子:中文]` / `[棋子:字母]` | 棋子用中文或英文字母顯示 |
| `[隱藏:esc]` | 切到偽裝畫面 |

字母模式下，紅方用大寫、黑方用小寫：

| 字母 | K | A | E | R | H | C | P |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 紅方 | 帥 | 仕 | 相 | 俥 | 傌 | 炮 | 兵 |
| 黑方 | 將 | 士 | 象 | 車 | 馬 | 包 | 卒 |

棋盤座標是欄 `a`–`h`、列 `1`–`4`，右邊的對局紀錄用這組座標記錄每一步。

## 規則

採用台灣常見的暗棋規則：

- 4×8 棋盤，雙方各 16 子，一開始全部蓋著、隨機擺放。
- 每回合可以**翻開一枚暗子**，或**走一步自己的明子**。
- 每子只能上下左右走一格。
- 吃子看大小：帥（將）> 仕（士）> 相（象）> 俥（車）> 傌（馬）> 炮（包）> 兵（卒），大可以吃小，同級可以互吃。
- 例外：**兵（卒）可以吃帥（將）**，**帥（將）不能吃兵（卒）**。
- **炮（包）**平常也只走一格；吃子時要隔著剛好一枚棋子（明子暗子都算）跳吃，距離不限，任何大小的敵方明子都能吃。炮不能直接吃相鄰的子。
- 不能吃暗子。
- **勝負**：吃光對方所有棋子，或輪到對方時對方沒有任何合法動作，就獲勝。
- **和局**：連續 50 步都沒有翻棋也沒有吃子。

### 電腦對手

電腦會替每個合法動作打分數，選分數最高的。考慮翻棋時，它只根據還沒翻開的棋子估算機率，**任何難度都不會偷看暗子**。

| 難度 | 怎麼想 |
| --- | --- |
| 簡單 | 和普通一樣，但大約三成機率隨便下一步，也比較不在意棋子被吃 |
| 普通 | 往前看一步：搶大子、被威脅會逃、避開走完馬上被吃的位置 |
| 困難 | 往前看三步（自己走、你最好的回應、自己再走），看得到吃回來和簡單陷阱；殘局會主動逼近你的棋子、封住退路 |

困難平均每步幾十毫秒，最慢約 0.3 秒，都在電腦原本的「思考」停頓時間內。

## 偽裝小技巧

- 面板分頁名稱是「工作日誌」（英文介面是「Task Log」），想換名字可以改 `package.nls.zh-tw.json`（中文）或 `package.nls.json`（英文）裡的 `banqi.panel.title`。
- 可以把「工作日誌」分頁拖到終端機旁邊，或拖進終端機同一個面板群組。
- 提示字元會依作業系統顯示成 `PS C:\你的專案>` 或 `user@host:~/project$`，路徑取自目前開啟的工作區。

## 開發

```text
src/extension.js      擴充套件進入點：註冊面板與指令、產生 webview HTML
media/banqi-core.js   規則引擎與電腦 AI（純邏輯，webview 與 Node 測試共用）
media/main.js         webview 介面：繪製棋盤、處理點擊、對局紀錄、偽裝畫面
media/style.css       終端機風格樣式（使用 VSCode 終端機的配色變數）
test/core.test.js     規則引擎單元測試（node:test）
package.nls*.json     面板與命令名稱的英文（預設）和正體中文版本
```

這個專案沒有建置步驟，也沒有任何相依套件，原始碼就是直接載入的 JavaScript。

- **執行測試**：`npm test`
- **偵錯**：用 VSCode 開啟本資料夾，按 `F5` 啟動 Extension Development Host。
- **打包**：`npm run package`

## 已知限制

- 目前只支援一種規則（台灣常見玩法）：沒有連吃，車不能直衝。
- 沒有悔棋。
- 就算是困難，電腦也只看三步，搜尋時不會展開暗子的各種可能，所以不會規劃很長的陷阱。

## 授權

[MIT](LICENSE)
