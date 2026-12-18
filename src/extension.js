const vscode = require('vscode');
const os = require('os');
const crypto = require('crypto');

const VIEW_ID = 'banqi.board';

class BanqiViewProvider {
  constructor(extensionUri) {
    this.extensionUri = extensionUri;
    this.view = null;
  }

  resolveWebviewView(view) {
    this.view = view;
    const media = vscode.Uri.joinPath(this.extensionUri, 'media');
    view.webview.options = { enableScripts: true, localResourceRoots: [media] };
    view.webview.html = this.html(view.webview, media);
    view.onDidDispose(() => (this.view = null));
  }

  post(message) {
    if (this.view) this.view.webview.postMessage(message);
  }

  html(webview, media) {
    const nonce = crypto.randomBytes(16).toString('base64');
    const uri = (file) => webview.asWebviewUri(vscode.Uri.joinPath(media, file));
    const term = vscode.workspace.getConfiguration('terminal.integrated');
    const fontFamily = term.get('fontFamily') || '';
    const fontSize = term.get('fontSize') || 0;
    const fontVars = [
      fontFamily ? `--term-font: ${cssString(fontFamily)};` : '',
      fontSize ? `--term-size: ${Number(fontSize)}px;` : '',
    ].join(' ');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="${uri('style.css')}">
  <style>:root { ${fontVars} }</style>
</head>
<body data-prompt="${escapeAttr(fakePrompt())}" data-lang="${uiLanguage()}">
  <div id="app"></div>
  <script nonce="${nonce}" src="${uri('banqi-core.js')}"></script>
  <script nonce="${nonce}" src="${uri('i18n.js')}"></script>
  <script nonce="${nonce}" src="${uri('main.js')}"></script>
</body>
</html>`;
  }
}

/** Board UI language: the banqi.language setting, or VSCode's display language when it is 'auto'. */
function uiLanguage() {
  const setting = vscode.workspace.getConfiguration('banqi').get('language', 'auto');
  if (setting === 'en' || setting === 'zh-tw') return setting;
  return vscode.env.language.toLowerCase().startsWith('zh') ? 'zh-tw' : 'en';
}

/** A shell prompt that looks like the user's own terminal. */
function fakePrompt() {
  const folder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || os.homedir();
  if (process.platform === 'win32') return `PS ${folder}>`;
  const home = os.homedir();
  const shown = folder.startsWith(home) ? '~' + folder.slice(home.length) : folder;
  return `${os.userInfo().username}@${os.hostname().split('.')[0]}:${shown}$`;
}

function cssString(s) {
  // fontFamily is a comma list that may already contain quotes; strip characters that could break out of the rule
  return s.replace(/[;{}<>]/g, '');
}

function escapeAttr(s) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function activate(context) {
  const provider = new BanqiViewProvider(context.extensionUri);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(VIEW_ID, provider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('banqi.open', () =>
      vscode.commands.executeCommand(`${VIEW_ID}.focus`)
    ),
    vscode.commands.registerCommand('banqi.newGame', async () => {
      await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
      provider.post({ type: 'newGame' });
    }),
    vscode.commands.registerCommand('banqi.toggleHide', () => provider.post({ type: 'toggleHide' })),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('banqi.language')) provider.post({ type: 'setLang', lang: uiLanguage() });
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
