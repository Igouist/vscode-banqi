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
  const settings = Object.assign({ mode: 'cpu', first: 'human', glyph: 'han' }, saved.settings);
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

  function seatLabel(seat) {
    if (settings.mode === 'cpu') return seat === humanSeat ? 'you' : 'cpu';
    return seat === 0 ? 'p1' : 'p2';
  }

  function colorLabel(c) {
    return c === 'r' ? 'red' : 'black';
  }

  // ---------------------------------------------------------------- game flow

  function newGame() {
    clearTimeout(cpuTimer);
    game = B.newGame();
    humanSeat = settings.mode === 'cpu' && settings.first === 'cpu' ? 1 : 0;
    selected = null;
    log = [];
    addLog('info', 'new game: ' + (settings.mode === 'cpu' ? 'vs cpu, ' + seatLabel(0) + ' first' : 'local 2p'));
    afterAction();
  }

  function play(action) {
    game = B.apply(game, action);
    selected = null;
    describe(game.last);
    if (game.winner !== null) {
      if (game.winner === 'draw') addLog('warn', 'draw: ' + game.endReason);
      else addLog(winnerIsGood() ? 'ok' : 'err', seatLabel(game.winner) + ' wins: ' + game.endReason);
    }
    afterAction();
  }

  function winnerIsGood() {
    return settings.mode !== 'cpu' || game.winner === humanSeat;
  }

  function afterAction() {
    persist();
    render();
    if (isCpuTurn()) {
      const delay = CPU_DELAY[0] + Math.random() * (CPU_DELAY[1] - CPU_DELAY[0]);
      cpuTimer = setTimeout(() => {
        const a = B.chooseAction(game);
        if (a) play(a);
      }, delay);
    }
  }

  function describe(last) {
    const who = seatLabel(last.player);
    const name = glyph(last.piece);
    if (last.kind === 'flip') {
      let msg = `flip  ${B.squareName(last.at)}  -> ${name}`;
      if (game.moveNo === 1) msg += `   (${who} = ${colorLabel(last.piece.color)})`;
      addLog('dim', msg, who);
    } else if (last.captured) {
      addLog('cap', `${name} ${B.squareName(last.from)} x ${B.squareName(last.to)}  takes ${glyph(last.captured)}`, who);
    } else {
      addLog('dim', `${name} ${B.squareName(last.from)} - ${B.squareName(last.to)}`, who);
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
      line = `<span class="warn">process exited (draw: ${esc(game.endReason)})</span>`;
    } else if (game.winner !== null) {
      const good = winnerIsGood();
      line = `<span class="${good ? 'ok' : 'err'}">${seatLabel(game.winner)} wins (${esc(game.endReason)}) - process exited with code ${good ? 0 : 1}</span>`;
    } else {
      const c = game.colors[game.turn];
      const who = seatLabel(game.turn);
      const side = c ? `<span class="${c === 'r' ? 'red' : 'black'}">${colorLabel(c)}</span>` : 'color tbd';
      line = isCpuTurn() ? `cpu (${side}) is working<span class="spin"></span>` : `waiting for ${who} (${side})`;
    }
    const caps = ['r', 'b']
      .map((c) => {
        const list = game.captured[c].map((t) => glyph({ type: t, color: c })).join(' ');
        return `<span class="${c === 'r' ? 'red' : 'black'}">${colorLabel(c)}</span>:[${list}]`;
      })
      .join('  ');
    return (
      `<div class="line">&gt; ${line}</div>` +
      `<div class="line dim">  move ${game.moveNo} | idle ${game.noProgress}/${B.NO_PROGRESS_LIMIT} | captured ${caps}</div>` +
      `<div class="line cmds">` +
      `<span class="cmd" data-cmd="new">[new]</span> ` +
      `<span class="cmd" data-cmd="mode">[mode:${cpu ? 'cpu' : '2p'}]</span> ` +
      (cpu ? `<span class="cmd" data-cmd="first">[first:${settings.first === 'human' ? 'you' : 'cpu'}]</span> ` : '') +
      `<span class="cmd" data-cmd="glyph">[glyph:${settings.glyph === 'han' ? '漢' : 'abc'}]</span> ` +
      `<span class="cmd" data-cmd="hide">[hide:esc]</span>` +
      `</div>`
    );
  }

  function renderLog() {
    return log
      .map(
        (l) =>
          `<div class="line ${l.level}"><span class="dim">${l.ts}</span> ` +
          (l.who ? `<span class="who">[${esc(l.who.padEnd(3))}]</span> ` : `<span class="who">[sys]</span> `) +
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
