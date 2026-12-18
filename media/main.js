/* global Banqi, BanqiI18n, acquireVsCodeApi */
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
  let game = saved.game || null;
  let humanSeat = saved.humanSeat ?? 0;
  let log = saved.log || [];
  let selected = null;
  let hidden = false; // "boss key" fake screen
  let cpuTimer = null;
  let t = BanqiI18n.translator(document.body.dataset.lang);

  function persist() {
    vscode.setState({ settings, game, humanSeat, log });
  }

  function isCpuTurn() {
    return settings.mode === 'cpu' && game.winner === null && game.turn !== humanSeat;
  }

  function seatLabel(seat) {
    if (settings.mode === 'cpu') return t(seat === humanSeat ? 'seat.you' : 'seat.cpu');
    return t(seat === 0 ? 'seat.p1' : 'seat.p2');
  }

  function colorLabel(c) {
    return t('color.' + c);
  }

  function reasonText(reason) {
    return t('end.' + reason, { limit: B.NO_PROGRESS_LIMIT });
  }

  function winText(seat) {
    if (settings.mode === 'cpu') return t(seat === humanSeat ? 'win.you' : 'win.cpu');
    return t('win.seat', { who: seatLabel(seat) });
  }

  /** Terminal display width: CJK / full-width characters take two columns. */
  function textWidth(s) {
    let w = 0;
    for (const ch of s) w += /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(ch) ? 2 : 1;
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
    if (settings.mode === 'cpu') addLog('info', null, 'log.newGameCpu', { difficulty: { d: settings.difficulty }, first: { s: 0 } });
    else addLog('info', null, 'log.newGamePvp');
    afterAction();
  }

  function play(action) {
    game = B.apply(game, action);
    selected = null;
    describe(game.last);
    if (game.winner !== null) {
      const reason = { r: game.endReason };
      if (game.winner === 'draw') addLog('warn', null, 'log.draw', { reason });
      else addLog(winnerIsGood() ? 'ok' : 'err', null, 'log.win', { winner: { w: game.winner }, reason });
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
        const a = B.chooseAction(game, Math.random, settings.difficulty);
        if (a) play(a);
      }, delay);
    }
  }

  function describe(last) {
    const piece = { p: last.piece };
    if (last.kind === 'flip') {
      const at = B.squareName(last.at);
      if (game.moveNo === 1) {
        addLog('dim', last.player, 'log.flipColor', { at, piece, who: { s: last.player }, color: { c: last.piece.color } });
      } else {
        addLog('dim', last.player, 'log.flip', { at, piece });
      }
    } else {
      const from = B.squareName(last.from);
      const to = B.squareName(last.to);
      if (last.captured) addLog('cap', last.player, 'log.capture', { piece, from, to, target: { p: last.captured } });
      else addLog('dim', last.player, 'log.move', { piece, from, to });
    }
  }

  /**
   * Log entries are stored as events and turned into text when rendered, so switching the language
   * (or the piece glyphs) also rewrites earlier lines. Object params are resolved at render time:
   * { p: piece } { c: color } { s: seat } { d: difficulty } { r: end reason } { w: winning seat }.
   */
  function addLog(level, seat, key, params = {}) {
    const d = new Date();
    const ts = [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
    log.push({ ts, level, seat, key, params });
    if (log.length > MAX_LOG) log.splice(0, log.length - MAX_LOG);
  }

  function resolveParam(v) {
    if (v === null || typeof v !== 'object') return v;
    if ('p' in v) return glyph(v.p);
    if ('c' in v) return colorLabel(v.c);
    if ('s' in v) return seatLabel(v.s);
    if ('d' in v) return t('difficulty.' + v.d);
    if ('r' in v) return reasonText(v.r);
    if ('w' in v) return winText(v.w);
    return '';
  }

  function logText(entry) {
    const params = {};
    for (const [k, v] of Object.entries(entry.params || {})) params[k] = resolveParam(v);
    return t(entry.key, params);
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
        addLog('info', null, 'log.difficulty', { difficulty: { d: settings.difficulty } });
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
    if (msg.type === 'setLang') {
      t = BanqiI18n.translator(msg.lang);
      render();
    }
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

  function colored(c, text) {
    return `<span class="${c === 'r' ? 'red' : 'black'}">${esc(text)}</span>`;
  }

  function renderStatus() {
    const cpu = settings.mode === 'cpu';
    let line;
    if (game.winner === 'draw') {
      line = `<span class="warn">${esc(t('status.draw', { reason: reasonText(game.endReason) }))}</span>`;
    } else if (game.winner !== null) {
      const good = winnerIsGood();
      const text = t('status.win', { winner: winText(game.winner), reason: reasonText(game.endReason), code: good ? 0 : 1 });
      line = `<span class="${good ? 'ok' : 'err'}">${esc(text)}</span>`;
    } else {
      const c = game.colors[game.turn];
      const side = c ? colored(c, colorLabel(c)) : esc(t('status.noColor'));
      line = isCpuTurn()
        ? t('status.thinking', { side }) + '<span class="spin"></span>'
        : t('status.waiting', { who: esc(seatLabel(game.turn)), side });
    }
    const captured = ['r', 'b']
      .map((c) => colored(c, colorLabel(c)) + `[${esc(game.captured[c].map((type) => glyph({ type, color: c })).join(' '))}]`)
      .join(' ');
    const counters = t('status.counters', { move: game.moveNo, idle: game.noProgress, limit: B.NO_PROGRESS_LIMIT, captured });
    const button = (cmd, label, value) =>
      `<span class="cmd" data-cmd="${cmd}">[${esc(t(label))}${value === undefined ? '' : ':' + esc(value)}]</span> `;
    return (
      `<div class="line">&gt; ${line}</div>` +
      `<div class="line dim">  ${counters}</div>` +
      `<div class="line cmds">` +
      button('new', 'cmd.new') +
      button('mode', 'cmd.mode', t(cpu ? 'mode.cpu' : 'mode.pvp')) +
      (cpu ? button('first', 'cmd.first', t(settings.first === 'human' ? 'seat.you' : 'seat.cpu')) : '') +
      (cpu ? button('difficulty', 'cmd.difficulty', t('difficulty.' + settings.difficulty)) : '') +
      button('glyph', 'cmd.glyph', t(settings.glyph === 'han' ? 'glyph.han' : 'glyph.ascii')) +
      button('hide', 'cmd.hide', 'esc') +
      `</div>`
    );
  }

  function renderLog() {
    const seatKeys = ['seat.you', 'seat.cpu', 'seat.p1', 'seat.p2', 'seat.sys'];
    const width = Math.max(...seatKeys.map((k) => textWidth(t(k))));
    return log
      .map((l) => {
        // entries saved by versions before 0.3.0 hold finished text
        const who = l.key ? (l.seat === null || l.seat === undefined ? t('seat.sys') : seatLabel(l.seat)) : l.who || t('seat.sys');
        const text = l.key ? logText(l) : l.text;
        return (
          `<div class="line ${l.level}"><span class="dim">${l.ts}</span> ` +
          `<span class="who">[${esc(padWidth(who, width))}]</span> ${esc(text)}</div>`
        );
      })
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
