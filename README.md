# Banqi (Chinese Dark Chess) for VSCode · Terminal Style

**English** | [正體中文](README.zh-TW.md) · [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=igouist.vscode-banqi)

Play **Banqi** (暗棋, also known as **Chinese Dark Chess** or Half Chess) in the VSCode bottom panel, right next to your terminal. It looks exactly like ordinary terminal output, so anyone walking past will think you're just running `npm run dev`.

![Playing Banqi in the VSCode bottom panel](docs/screenshot-en.png)

## What is Banqi?

Banqi is a Chinese / Taiwanese game played with xiangqi (Chinese chess) pieces on half a board. All 32 pieces start face down in random positions, and players take turns either flipping a piece or moving one of their own revealed pieces. It's quick, full of luck and bluffing, and very popular in Taiwan.

## Features

- **Lives in the bottom panel**: sits in the same row as Terminal and Output, never takes space from your editor.
- **Looks like a terminal**: uses your own terminal font, font size and color theme, with a fake shell prompt at the top.
- **Mouse only**: click a face-down piece to flip it; click your piece, then a destination, to move or capture.
- **Vs CPU or local 2-player**: play against the computer at three difficulty levels, or take turns with a friend on the same machine.
- **Boss key**: press `Esc` to switch to a fake `npm run build` output screen. Double-click or press `Esc` again to come back.
- **English or Traditional Chinese**: the whole interface follows your VSCode display language. Pieces keep their traditional characters (red 帥仕相俥傌炮兵, black 將士象車馬包卒), or switch them to Latin letters for an even lower profile.
- **Keeps your game**: switch to another panel tab and come back, and the game is still there.

## Install

### From the VS Code Marketplace (recommended)

Install it from the [Marketplace page](https://marketplace.visualstudio.com/items?itemName=igouist.vscode-banqi), or search for **Banqi** in the VSCode Extensions view (`Ctrl+Shift+X`).

Or from the command line:

```bash
code --install-extension igouist.vscode-banqi
```

### From a release

1. Download the latest `vscode-banqi-x.y.z.vsix` from the [Releases page](https://github.com/Igouist/vscode-banqi/releases).
2. In VSCode, open the Command Palette (`Ctrl+Shift+P`), run **Extensions: Install from VSIX...**, and pick the file.

Or from the command line:

```bash
code --install-extension vscode-banqi-0.3.0.vsix
```

### From source

Requires Node.js 20 or later.

```bash
git clone https://github.com/Igouist/vscode-banqi.git
cd vscode-banqi
npm run package
code --install-extension vscode-banqi-0.3.0.vsix
```

`npm run package` fetches [`@vscode/vsce`](https://github.com/microsoft/vscode-vsce) through `npx`, so there's no need to run `npm install` first.

## Playing

After installing, a new tab named **Task Log** appears in the bottom panel (**工作日誌** if VSCode is set to Traditional Chinese). Click it to start. You can also type `banqi` in the Command Palette:

| Command | In Traditional Chinese | What it does |
| --- | --- | --- |
| `Banqi: Open Board` | `暗棋：開啟棋盤` | Open and focus the board |
| `Banqi: New Game` | `暗棋：新局` | Start a new game |
| `Banqi: Toggle Disguise Screen` | `暗棋：切換偽裝畫面` | Toggle the fake build-output screen |

### Controls

- Click a face-down piece `░░` to flip it. The very first piece flipped in a game decides whether the player who flipped it plays red or black.
- Click one of your revealed pieces to select it. Empty squares you can move to show a green `*`; enemy pieces you can capture get a yellow background.
- Click a destination to move or capture. Click anywhere else to cancel.
- While a piece is selected, clicking a face-down piece only cancels the selection; it won't flip, so you can't flip by accident.

### Command bar

| Button | Meaning |
| --- | --- |
| `[new]` | New game |
| `[mode:cpu]` / `[mode:2p]` | Vs CPU / local 2-player (starts a new game) |
| `[first:you]` / `[first:cpu]` | Who moves first vs the CPU (starts a new game) |
| `[level:easy]` / `[level:normal]` / `[level:hard]` | CPU difficulty (applies from the CPU's next move, no restart) |
| `[pieces:hanzi]` / `[pieces:abc]` | Show pieces as Chinese characters or letters |
| `[hide:esc]` | Hide behind the fake screen |

### Status line and move log

| Text | Meaning |
| --- | --- |
| `idle N/50` | Moves since the last flip or capture (50 is a draw) |
| `captured red[…] black[…]` | Pieces each side has lost |
| `flip c2 -> 炮` | Flipped c2, revealing a cannon |
| `俥 c4 x b4  takes 包` | Chariot on c4 captures the cannon on b4 |
| `卒 b2 - b3` | Soldier moves from b2 to b3 |

### Language

The board, status line and move log follow your VSCode display language: Traditional Chinese for any Chinese display language, English otherwise. To pick one yourself, set **Banqi › Language** (`banqi.language`) in Settings to `auto`, `en` or `zh-tw`; an open board switches right away, including earlier log lines.

### Pieces

In letter mode, red pieces are uppercase and black pieces are lowercase:

| Letter | Piece | Red | Black | Rank |
| --- | --- | --- | --- | --- |
| K | General (King) | 帥 | 將 | 7 (highest) |
| A | Advisor | 仕 | 士 | 6 |
| E | Elephant | 相 | 象 | 5 |
| R | Chariot (Rook) | 俥 | 車 | 4 |
| H | Horse | 傌 | 馬 | 3 |
| C | Cannon | 炮 | 包 | 2 |
| P | Soldier (Pawn) | 兵 | 卒 | 1 (lowest) |

Columns are `a`–`h` and rows are `1`–`4`; the move log on the right uses these coordinates.

## Rules

This extension uses the common Taiwanese ruleset:

- 4×8 board, 16 pieces per side, all face down and shuffled at the start.
- On your turn, either **flip one face-down piece** or **move one of your revealed pieces**.
- Every piece moves one square up, down, left or right.
- Higher rank captures lower rank, and equal ranks can capture each other.
- Exceptions: **a Soldier can capture the General**, and **the General cannot capture a Soldier**.
- **Cannons** also move one square, but capture only by jumping over exactly one piece (face up or face down) in a straight line, at any distance. A cannon can capture any revealed enemy piece regardless of rank, but never an adjacent one.
- Face-down pieces can't be captured.
- **Winning**: capture all of your opponent's pieces, or leave them with no legal action on their turn.
- **Draw**: 50 consecutive moves without a flip or capture.

### CPU opponent

The CPU scores every legal action and plays the best one. When it considers flipping, it estimates odds only from the pieces that are still hidden. **It never peeks at face-down pieces, at any level.**

| Level | How it thinks |
| --- | --- |
| 簡單 Easy | Like Normal, but about 30% of the time it plays a random move, and it cares less about leaving pieces hanging. |
| 普通 Normal | Looks one move ahead: grabs valuable pieces, runs from threats, avoids squares where it would be captured right away. |
| 困難 Hard | Looks three moves ahead (its move, your best reply, its follow-up), so it sees recaptures and simple traps, and in the endgame it closes in on your pieces and cuts off their escape squares. |

Hard takes tens of milliseconds per move on average (about 0.3 s at worst), well inside the CPU's short "thinking" pause.

## Staying under the radar

- The panel tab is called "Task Log" ("工作日誌" in Traditional Chinese). To rename it, change `banqi.panel.title` in `package.nls.json` (English) or `package.nls.zh-tw.json` (Traditional Chinese).
- You can drag the tab next to Terminal, or into the same panel group as the terminal.
- The fake prompt matches your OS: `PS C:\your-project>` on Windows, `user@host:~/project$` elsewhere, using the path of the workspace you have open.

## Development

```text
src/extension.js      Extension entry: registers the panel and commands, builds the webview HTML
media/banqi-core.js   Rules engine and CPU (pure logic, shared by the webview and Node tests)
media/main.js         Webview UI: board rendering, clicks, move log, fake screen
media/i18n.js         Board UI strings in English and Traditional Chinese
media/style.css       Terminal styling (uses VSCode's terminal color variables)
test/core.test.js     Rules engine unit tests (node:test)
package.nls*.json     Panel, command and setting titles in English (default) and Traditional Chinese
```

There's no build step and no dependencies: the source is plain JavaScript loaded as-is.

- **Run tests**: `npm test`
- **Debug**: open this folder in VSCode and press `F5` to launch an Extension Development Host.
- **Package**: `npm run package`

## Known limitations

- Only one ruleset (the common Taiwanese one): no chain captures, and chariots can't slide.
- No undo.
- Even on Hard, the CPU only looks three moves ahead and doesn't expand face-down pieces inside its search, so it can't plan long traps.

## License

[MIT](LICENSE)
