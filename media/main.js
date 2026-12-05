/* global Banqi, acquireVsCodeApi */
(function () {
  'use strict';

  const vscode = acquireVsCodeApi();
  const B = Banqi;
  const app = document.getElementById('app');
  const PROMPT = document.body.dataset.prompt || '$';

  const ASCII = { K: 'K', A: 'A', E: 'E', R: 'R', H: 'H', C: 'C', P: 'P' };
  const CPU_DELAY = [450, 900];
  const MAX_LOG = 200;

  // ---------------------------------------------------------------- state

  const saved = vscode.getState() || {};
  const settings = Object.assign({ mode: 'cpu', first: 'human', glyph: 'han', difficulty: 'normal' }, saved.settings);
  const DIFFICULTY_LABEL = { easy: '簡單', normal: '普通', hard: '困難' };
  let game = saved.game || null;
  let humanSeat = saved.humanSeat ?? 0;
  let log = saved.log || [];
  let selected = null;
  let hidden = false; // "boss key" fake screen
  let cpuTimer = null;

  function persist() {
    vscode.setState({ settings, game, humanSeat, log });
  }

  function isCpuTurn() {
    return settings.mode === 'cpu' && game.winner === null && game.turn !== humanSeat;
  }

  const END_REASON = {
    'captured-all': '吃光對方棋子',
    'no-moves': '對方無棋可走',
    'no-progress': `連續 ${B.NO_PROGRESS_LIMIT} 步未翻棋或吃子`,
  };

  function seatLabel(seat) {
    if (settings.mode === 'cpu') return seat === humanSeat ? '你' : '電腦';
    return seat === 0 ? '玩家一' : '玩家二';
  }

  function colorLabel(c) {
    return c === 'r' ? '紅方' : '黑方';
  }

  /** Terminal display width: CJK / full-width characters take two columns. */
  function textWidth(s) {
    let w = 0;
    for (const ch of s) w += /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(ch) ? 2 : 1;
    return w;
  }

  function padWidth(s, width) {
    return s + ' '.repeat(Math.max(0, width - textWidth(s)));
  }

  // ---------------------------------------------------------------- game flow

  function newGame() {
    clearTimeout(cpuTimer);
    game = B.newGame();
    humanSeat = settings.mode === 'cpu' && settings.first === 'cpu' ? 1 : 0;
    selected = null;
    log = [];
    addLog(
      'info',
      '新局：' +
        (settings.mode === 'cpu'
          ? `對電腦（${DIFFICULTY_LABEL[settings.difficulty]}），${seatLabel(0)}先手`
          : '雙人對戰，玩家一先手')
    );
    afterAction();
  }

  function play(action) {
    game = B.apply(game, action);
    selected = null;
    describe(game.last);
    if (game.winner !== null) {
      if (game.winner === 'draw') addLog('warn', `和局（${END_REASON[game.endReason]}）`);
      else addLog(winnerIsGood() ? 'ok' : 'err', `${winText()}（${END_REASON[game.endReason]}）`);
    }
    afterAction();
  }

  function winnerIsGood() {
    return settings.mode !== 'cpu' || game.winner === humanSeat;
  }

  function winText() {
    if (settings.mode === 'cpu') return game.winner === humanSeat ? '你贏了' : '電腦獲勝';
    return seatLabel(game.winner) + '獲勝';
  }

  function afterAction() {
    persist();
    render();
    if (isCpuTurn()) {
      const delay = CPU_DELAY[0] + Math.random() * (CPU_DELAY[1] - CPU_DELAY[0]);
      cpuTimer = setTimeout(() => {
        const a = B.chooseAction(game, Math.random, settings.difficulty);
        if (a) play(a);
      }, delay);
    }
  }

  function describe(last) {
    const who = seatLabel(last.player);
    const name = glyph(last.piece);
    if (last.kind === 'flip') {
      let msg = `翻 ${B.squareName(last.at)} 得 ${name}`;
      if (game.moveNo === 1) msg += `　（${who}執${colorLabel(last.piece.color)}）`;
      addLog('dim', msg, who);
    } else if (last.captured) {
      addLog('cap', `${name} ${B.squareName(last.from)} 吃 ${B.squareName(last.to)} ${glyph(last.captured)}`, who);
    } else {
      addLog('dim', `${name} ${B.squareName(last.from)} → ${B.squareName(last.to)}`, who);
    }
  }

  function addLog(level, text, who) {
    const t = new Date();
    const ts = [t.getHours(), t.getMinutes(), t.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
    log.push({ ts, level, text, who: who || '' });
    if (log.length > MAX_LOG) log.splice(0, log.length - MAX_LOG);
  }

  // ---------------------------------------------------------------- input

  function onCell(i) {
    if (!game || game.winner !== null || isCpuTurn()) return;
    const p = game.board[i];
    const myColor = game.colors[game.turn];

    if (selected !== null) {
      const dests = B.destinations(game.board, selected);
      if (dests.includes(i)) return play({ kind: 'move', from: selected, to: i });
      if (i === selected || !p || !p.up || p.color !== myColor) {
        selected = null; // a click on a hidden piece while selecting only cancels; flip needs a fresh click
        return render();
      }
    }
    if (!p) return;
    if (!p.up) return play({ kind: 'flip', at: i });
    if (p.color === myColor) {
      selected = i;
      render();
    }
  }

  function onCommand(cmd) {
    switch (cmd) {
      case 'new':
        return newGame();
      case 'mode':
        settings.mode = settings.mode === 'cpu' ? 'pvp' : 'cpu';
        return newGame();
      case 'first':
        settings.first = settings.first === 'human' ? 'cpu' : 'human';
        return newGame();
      case 'difficulty': {
        // takes effect from the cpu's next move; no restart needed
        const levels = B.DIFFICULTIES;
        settings.difficulty = levels[(levels.indexOf(settings.difficulty) + 1) % levels.length];
        addLog('info', `難度改為 ${DIFFICULTY_LABEL[settings.difficulty]}`);
        persist();
        return render();
      }
      case 'glyph':
        settings.glyph = settings.glyph === 'han' ? 'ascii' : 'han';
        persist();
        return render();
      case 'hide':
        return setHidden(true);
    }
  }

  function setHidden(v) {
    hidden = v;
    render();
  }

  app.addEventListener('click', (e) => {
    if (hidden) return;
    const cell = e.target.closest('[data-i]');
    if (cell) return onCell(Number(cell.dataset.i));
    const cmd = e.target.closest('[data-cmd]');
    if (cmd) onCommand(cmd.dataset.cmd);
  });
  app.addEventListener('dblclick', () => hidden && setHidden(false));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setHidden(!hidden);
  });
  window.addEventListener('message', (e) => {
    const msg = e.data || {};
    if (msg.type === 'newGame') newGame();
    if (msg.type === 'toggleHide') setHidden(!hidden);
  });

  // ---------------------------------------------------------------- render

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  }

  function glyph(p) {
    if (settings.glyph === 'ascii') return p.color === 'r' ? ASCII[p.type] : ASCII[p.type].toLowerCase();
    return B.pieceName(p);
  }

  function renderBoard() {
    const dests = selected !== null ? B.destinations(game.board, selected) : [];
    const last = game.last;
    const lastSquares = last ? (last.kind === 'flip' ? [last.at] : [last.from, last.to]) : [];
    const canAct = game.winner === null && !isCpuTurn();

    let html = '<div class="row head"><span class="lbl"></span>';
    for (let c = 0; c < B.COLS; c++) html += `<span class="cell">${String.fromCharCode(97 + c)}</span>`;
    html += '</div>';

    for (let r = 0; r < B.ROWS; r++) {
      html += `<div class="row"><span class="lbl">${r + 1}</span>`;
      for (let c = 0; c < B.COLS; c++) {
        const i = r * B.COLS + c;
        const p = game.board[i];
        const cls = ['cell', 'sq'];
        let text;
        if (!p) {
          text = dests.includes(i) ? '*' : '.';
          cls.push(dests.includes(i) ? 'target' : 'empty');
        } else if (!p.up) {
          text = '░░';
          cls.push('hidden');
        } else {
          text = glyph(p);
          cls.push(p.color === 'r' ? 'red' : 'black');
          if (dests.includes(i)) cls.push('capture');
        }
        if (i === selected) cls.push('sel');
        if (lastSquares.includes(i)) cls.push('last');
        if (canAct) cls.push('clickable');
        html += `<span class="${cls.join(' ')}" data-i="${i}">${text}</span>`;
      }
      html += '</div>';
    }
    return html;
  }

  function renderStatus() {
    const cpu = settings.mode === 'cpu';
    let line;
    if (game.winner === 'draw') {
      line = `<span class="warn">和局（${END_REASON[game.endReason]}），程序結束</span>`;
    } else if (game.winner !== null) {
      const good = winnerIsGood();
      line = `<span class="${good ? 'ok' : 'err'}">${winText()}（${END_REASON[game.endReason]}），程序結束，代碼 ${good ? 0 : 1}</span>`;
    } else {
      const c = game.colors[game.turn];
      const who = seatLabel(game.turn);
      const side = c ? `<span class="${c === 'r' ? 'red' : 'black'}">${colorLabel(c)}</span>` : '顏色未定';
      line = isCpuTurn() ? `電腦（${side}）思考中 <span class="spin"></span>` : `輪到${who}（${side}）`;
    }
    const caps = ['r', 'b']
      .map((c) => {
        const list = game.captured[c].map((t) => glyph({ type: t, color: c })).join(' ');
        return `<span class="${c === 'r' ? 'red' : 'black'}">${colorLabel(c)}</span>[${list}]`;
      })
      .join(' ');
    return (
      `<div class="line">&gt; ${line}</div>` +
      `<div class="line dim">  第 ${game.moveNo} 手 | 無進展 ${game.noProgress}/${B.NO_PROGRESS_LIMIT} | 被吃 ${caps}</div>` +
      `<div class="line cmds">` +
      `<span class="cmd" data-cmd="new">[新局]</span> ` +
      `<span class="cmd" data-cmd="mode">[模式:${cpu ? '對電腦' : '雙人'}]</span> ` +
      (cpu ? `<span class="cmd" data-cmd="first">[先手:${settings.first === 'human' ? '你' : '電腦'}]</span> ` : '') +
      (cpu ? `<span class="cmd" data-cmd="difficulty">[難度:${DIFFICULTY_LABEL[settings.difficulty]}]</span> ` : '') +
      `<span class="cmd" data-cmd="glyph">[棋子:${settings.glyph === 'han' ? '中文' : '字母'}]</span> ` +
      `<span class="cmd" data-cmd="hide">[隱藏:esc]</span>` +
      `</div>`
    );
  }

  function renderLog() {
    return log
      .map(
        (l) =>
          `<div class="line ${l.level}"><span class="dim">${l.ts}</span> ` +
          `<span class="who">[${esc(padWidth(l.who || '系統', 6))}]</span> ` +
          `${esc(l.text)}</div>`
      )
      .join('');
  }

  function renderFake() {
    return `
      <div class="line">${esc(PROMPT)} npm run build</div>
      <div class="line">&nbsp;</div>
      <div class="line">&gt; build</div>
      <div class="line">&gt; tsc -p ./ &amp;&amp; node scripts/bundle.js</div>
      <div class="line">&nbsp;</div>
      <div class="line dim">[bundle] resolving 214 modules...</div>
      <div class="line dim">[bundle] dist/index.js  412.7 kB</div>
      <div class="line ok">✓ built in 3.42s</div>
      <div class="line">&nbsp;</div>
      <div class="line">${esc(PROMPT)} <span class="cursor"></span></div>`;
  }

  function render() {
    if (hidden) {
      app.className = 'fake';
      app.innerHTML = renderFake();
      return;
    }
    app.className = '';
    app.innerHTML = `
      <div class="line">${esc(PROMPT)} npm run dev</div>
      <div class="main">
        <div class="left">
          <div class="board">${renderBoard()}</div>
          <div class="status">${renderStatus()}</div>
        </div>
        <div class="log" id="log">${renderLog()}</div>
      </div>`;
    const el = document.getElementById('log');
    el.scrollTop = el.scrollHeight;
  }

  // ---------------------------------------------------------------- boot

  if (!game) newGame();
  else afterAction(); // resumes a pending cpu turn after reload
})();
