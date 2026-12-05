/*
 * Banqi (Chinese dark chess) rules engine + simple CPU opponent.
 * Pure logic, no DOM: loaded by the webview as a <script> and by Node tests via require().
 *
 * Board: 4 rows x 8 cols, index = row * COLS + col.
 * Piece: { type: 'K'|'A'|'E'|'R'|'H'|'C'|'P', color: 'r'|'b', up: boolean }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Banqi = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ROWS = 4;
  const COLS = 8;
  const SIZE = ROWS * COLS;
  const NO_PROGRESS_LIMIT = 50; // consecutive moves without flip/capture -> draw

  const RANK = { K: 7, A: 6, E: 5, R: 4, H: 3, C: 2, P: 1 };
  const COUNTS = { K: 1, A: 2, E: 2, R: 2, H: 2, C: 2, P: 5 };
  const NAMES = {
    r: { K: '帥', A: '仕', E: '相', R: '俥', H: '傌', C: '炮', P: '兵' },
    b: { K: '將', A: '士', E: '象', R: '車', H: '馬', C: '包', P: '卒' },
  };
  // Material values used by the CPU (cannons are worth more than their rank suggests).
  const VALUE = { K: 100, A: 45, E: 25, R: 14, H: 8, C: 18, P: 5 };
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  const other = (c) => (c === 'r' ? 'b' : 'r');
  const rowOf = (i) => Math.floor(i / COLS);
  const colOf = (i) => i % COLS;

  function neighbor(i, dr, dc) {
    const r = rowOf(i) + dr;
    const c = colOf(i) + dc;
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return -1;
    return r * COLS + c;
  }

  function fullSet() {
    const pieces = [];
    for (const color of ['r', 'b']) {
      for (const type of Object.keys(COUNTS)) {
        for (let n = 0; n < COUNTS[type]; n++) pieces.push({ type, color, up: false });
      }
    }
    return pieces;
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /** players[0] moves first. colors[p] is null until that player's color is decided by the first flip. */
  function newGame(rng = Math.random) {
    return {
      board: shuffle(fullSet(), rng),
      turn: 0,
      colors: [null, null],
      captured: { r: [], b: [] }, // pieces of that color that have been captured
      noProgress: 0,
      moveNo: 0,
      winner: null, // null | 0 | 1 | 'draw'
      endReason: null,
      last: null, // last action applied, with extra info for the UI
    };
  }

  function clone(state) {
    return {
      ...state,
      board: state.board.map((p) => (p ? { ...p } : null)),
      colors: state.colors.slice(),
      captured: { r: state.captured.r.slice(), b: state.captured.b.slice() },
      last: state.last ? { ...state.last } : null,
    };
  }

  /** Can a (non-cannon) attacker capture target by normal adjacent move? */
  function canBeat(attackerType, targetType) {
    if (attackerType === 'P' && targetType === 'K') return true;
    if (attackerType === 'K' && targetType === 'P') return false;
    return RANK[attackerType] >= RANK[targetType];
  }

  /** Targets a cannon at `from` can capture: jump exactly one piece (hidden or not) in a straight line. */
  function cannonTargets(board, from) {
    const me = board[from];
    const out = [];
    for (const [dr, dc] of DIRS) {
      let i = neighbor(from, dr, dc);
      let screened = false;
      while (i !== -1) {
        const p = board[i];
        if (p) {
          if (!screened) {
            screened = true;
          } else {
            if (p.up && p.color !== me.color) out.push(i);
            break;
          }
        }
        i = neighbor(i, dr, dc);
      }
    }
    return out;
  }

  /** All destination squares (moves + captures) for the face-up piece at `from`. */
  function destinations(board, from) {
    const me = board[from];
    if (!me || !me.up) return [];
    const out = [];
    for (const [dr, dc] of DIRS) {
      const to = neighbor(from, dr, dc);
      if (to === -1) continue;
      const t = board[to];
      if (!t) {
        out.push(to);
      } else if (me.type !== 'C' && t.up && t.color !== me.color && canBeat(me.type, t.type)) {
        out.push(to);
      }
    }
    if (me.type === 'C') out.push(...cannonTargets(board, from));
    return out;
  }

  function legalActions(state, player = state.turn) {
    if (state.winner !== null) return [];
    const color = state.colors[player];
    const actions = [];
    state.board.forEach((p, i) => {
      if (!p) return;
      if (!p.up) actions.push({ kind: 'flip', at: i });
      else if (color && p.color === color) {
        for (const to of destinations(state.board, i)) actions.push({ kind: 'move', from: i, to });
      }
    });
    return actions;
  }

  function isLegal(state, action) {
    return legalActions(state).some(
      (a) => a.kind === action.kind && a.at === action.at && a.from === action.from && a.to === action.to
    );
  }

  /** Returns a new state. Throws on illegal action. */
  function apply(state, action) {
    if (!isLegal(state, action)) throw new Error('Illegal action: ' + JSON.stringify(action));
    return applyRaw(state, action);
  }

  /** apply() without the legality check, for the CPU search which only generates legal actions. */
  function applyRaw(state, action) {
    const s = clone(state);
    const player = s.turn;
    s.moveNo++;

    if (action.kind === 'flip') {
      const p = s.board[action.at];
      p.up = true;
      if (!s.colors[player]) {
        s.colors[player] = p.color;
        s.colors[1 - player] = other(p.color);
      }
      s.noProgress = 0;
      s.last = { ...action, player, piece: { ...p } };
    } else {
      const mover = s.board[action.from];
      const target = s.board[action.to];
      if (target) {
        s.captured[target.color].push(target.type);
        s.noProgress = 0;
      } else {
        s.noProgress++;
      }
      s.board[action.to] = mover;
      s.board[action.from] = null;
      s.last = { ...action, player, piece: { ...mover }, captured: target ? { ...target } : null };
    }

    s.turn = 1 - player;
    checkEnd(s);
    return s;
  }

  function checkEnd(s) {
    const next = s.turn;
    const nextColor = s.colors[next];
    if (nextColor && s.captured[nextColor].length === 16) {
      s.winner = 1 - next;
      s.endReason = 'captured-all';
    } else if (legalActions(s, next).length === 0) {
      s.winner = 1 - next;
      s.endReason = 'no-moves';
    } else if (s.noProgress >= NO_PROGRESS_LIMIT) {
      s.winner = 'draw';
      s.endReason = 'no-progress';
    }
  }

  // ---------------------------------------------------------------- CPU

  /** Highest value of a `victimColor` piece that `attackerColor` could capture right now. */
  function maxThreat(board, attackerColor, victimColor) {
    let best = 0;
    board.forEach((p, i) => {
      if (!p || !p.up || p.color !== attackerColor) return;
      for (const to of destinations(board, i)) {
        const t = board[to];
        if (t && t.color === victimColor) best = Math.max(best, VALUE[t.type]);
      }
    });
    return best;
  }

  function material(state, color) {
    let total = 0;
    for (const t of Object.keys(COUNTS)) total += COUNTS[t] * VALUE[t];
    for (const t of state.captured[color]) total -= VALUE[t];
    return total;
  }

  /**
   * CPU difficulty profiles.
   * danger/attack: weight of the biggest piece the opponent / we could capture next turn.
   * noise: random jitter added to every score. blunder: chance of playing a random legal action.
   * depth 2 also considers the opponent's best reply before scoring.
   */
  const LEVELS = {
    easy: { depth: 1, danger: 0.3, attack: 0.1, noise: 4, blunder: 0.3 },
    normal: { depth: 1, danger: 0.9, attack: 0.25, noise: 0.8, blunder: 0 },
    hard: { depth: 3, danger: 0.9, attack: 0.25, noise: 0.3, blunder: 0 },
  };

  function terminalScore(s, me) {
    if (s.winner === 'draw') return 0;
    return s.colors[s.winner] === me ? 10000 : -10000;
  }

  /** Score a position from `me`'s point of view, with the opponent to move. */
  function evaluate(s, me, level = LEVELS.normal) {
    if (s.winner !== null) return terminalScore(s, me);
    const opp = other(me);
    return (
      material(s, me) -
      material(s, opp) -
      level.danger * maxThreat(s.board, opp, me) +
      level.attack * maxThreat(s.board, me, opp)
    );
  }

  /**
   * Pressure `hunter` puts on `prey`, rewarding closing in and cornering instead of shuffling in the endgame.
   * For each revealed prey piece that some non-cannon hunter piece outranks:
   *   value / distance² of the nearest such hunter, plus value / 8 for each escape square it has lost
   *   (an escape square is an empty neighbor not adjacent to such a hunter).
   */
  function pressure(board, hunter, prey) {
    let total = 0;
    board.forEach((t, ti) => {
      if (!t || !t.up || t.color !== prey) return;
      const hunters = [];
      board.forEach((a, ai) => {
        if (a && a.up && a.color === hunter && a.type !== 'C' && canBeat(a.type, t.type)) hunters.push(ai);
      });
      if (hunters.length === 0) return;
      const dist = (x, y) => Math.abs(rowOf(x) - rowOf(y)) + Math.abs(colOf(x) - colOf(y));
      let nearest = Infinity;
      for (const h of hunters) nearest = Math.min(nearest, dist(h, ti));
      let exits = 0;
      for (const [dr, dc] of DIRS) {
        const n = neighbor(ti, dr, dc);
        if (n !== -1 && !board[n] && !hunters.some((h) => dist(h, n) === 1)) exits++;
      }
      total += VALUE[t.type] / (nearest * nearest) + (VALUE[t.type] * (4 - exits)) / 8;
    });
    return total;
  }

  /** Score a position from `me`'s point of view, with `me` to move (our threats are real, theirs can be dodged). */
  function evaluateOnMove(s, me) {
    if (s.winner !== null) return terminalScore(s, me);
    const opp = other(me);
    return (
      material(s, me) -
      material(s, opp) +
      0.5 * maxThreat(s.board, me, opp) -
      0.4 * maxThreat(s.board, opp, me) +
      0.2 * (pressure(s.board, me, opp) - pressure(s.board, opp, me))
    );
  }

  /**
   * Value for `me` of position s1 (opponent to move), assuming the opponent picks the reply that is worst for us.
   * Opponent flips are not expanded into every possible piece; flipping is treated as a quiet "pass".
   */
  function replyValue(s1, me, depth) {
    if (s1.winner !== null) return terminalScore(s1, me);
    const leaf = depth >= 3 ? (s) => followUpValue(s, me) : (s) => evaluateOnMove(s, me);
    let worst = Infinity;
    forEachMoveOrPass(s1, (s2) => {
      worst = Math.min(worst, leaf(s2));
    });
    return worst;
  }

  /** Value for `me` of position s2 (`me` to move), taking our best follow-up move. */
  function followUpValue(s2, me) {
    if (s2.winner !== null) return terminalScore(s2, me);
    const opp = other(me);
    let best = -Infinity;
    forEachMoveOrPass(s2, (s3) => {
      const v = evaluate(s3, me) + 0.2 * (pressure(s3.board, me, opp) - pressure(s3.board, opp, me));
      best = Math.max(best, v);
    });
    return best;
  }

  /**
   * Calls fn with the position after each move of the side to move, plus one "pass" position
   * standing in for all of its flips (hidden pieces are not expanded inside the search).
   */
  function forEachMoveOrPass(s, fn) {
    const color = s.colors[s.turn];
    let canFlip = false;
    s.board.forEach((p, i) => {
      if (!p) return;
      if (!p.up) canFlip = true;
      else if (p.color === color) {
        for (const to of destinations(s.board, i)) fn(applyRaw(s, { kind: 'move', from: i, to }));
      }
    });
    if (canFlip) fn({ ...s, turn: 1 - s.turn });
  }

  /** Distribution of identities among still-hidden pieces (what anyone could deduce). */
  function hiddenPool(state) {
    const pool = new Map();
    for (const p of state.board) {
      if (p && !p.up) {
        const key = p.color + p.type;
        pool.set(key, (pool.get(key) || 0) + 1);
      }
    }
    return pool;
  }

  /**
   * Pick an action for the side to move at the given difficulty ('easy' | 'normal' | 'hard').
   * Flips are scored as the expectation over the hidden pool, so the CPU never peeks.
   */
  function chooseAction(state, rng = Math.random, difficulty = 'normal') {
    const level = LEVELS[difficulty] || LEVELS.normal;
    const actions = legalActions(state);
    if (actions.length === 0) return null;
    const me = state.colors[state.turn];
    if (!me || rng() < level.blunder) return actions[Math.floor(rng() * actions.length)];

    const score = level.depth >= 2 ? (s) => replyValue(s, me, level.depth) : (s) => evaluate(s, me, level);
    const pool = hiddenPool(state);
    let hiddenTotal = 0;
    for (const n of pool.values()) hiddenTotal += n;

    let best = null;
    let bestScore = -Infinity;
    for (const a of actions) {
      let value;
      if (a.kind === 'flip') {
        value = 0;
        for (const [key, n] of pool) {
          const s = clone(state);
          s.board[a.at] = { color: key[0], type: key[1], up: true };
          s.turn = 1 - s.turn;
          s.noProgress = 0;
          value += (n / hiddenTotal) * score(s);
        }
        value += 1.5; // mild preference for developing over shuffling
      } else {
        value = score(applyRaw(state, a));
        if (!state.board[a.to]) value -= 0.5; // discourage aimless walking
      }
      value += rng() * level.noise; // break ties, vary play
      if (value > bestScore) {
        bestScore = value;
        best = a;
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- helpers for UI

  function pieceName(p) {
    return NAMES[p.color][p.type];
  }

  function squareName(i) {
    return String.fromCharCode(97 + colOf(i)) + (rowOf(i) + 1);
  }

  return {
    ROWS,
    COLS,
    SIZE,
    RANK,
    NAMES,
    NO_PROGRESS_LIMIT,
    newGame,
    legalActions,
    destinations,
    isLegal,
    apply,
    chooseAction,
    DIFFICULTIES: Object.keys(LEVELS),
    canBeat,
    pieceName,
    squareName,
    other,
  };
});
