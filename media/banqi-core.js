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
      s.endReason = 'all pieces captured';
    } else if (legalActions(s, next).length === 0) {
      s.winner = 1 - next;
      s.endReason = 'no legal moves';
    } else if (s.noProgress >= NO_PROGRESS_LIMIT) {
      s.winner = 'draw';
      s.endReason = NO_PROGRESS_LIMIT + ' moves without flip or capture';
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

  /** Score a position from `me`'s point of view, with the opponent to move. */
  function evaluate(s, me) {
    if (s.winner !== null) {
      if (s.winner === 'draw') return 0;
      return s.colors[s.winner] === me ? 10000 : -10000;
    }
    const opp = other(me);
    return (
      material(s, me) -
      material(s, opp) -
      0.9 * maxThreat(s.board, opp, me) +
      0.25 * maxThreat(s.board, me, opp)
    );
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
   * Pick an action for the side to move. Captures/moves are scored one ply ahead;
   * flips are scored as the expectation over the hidden pool, so the CPU never peeks.
   */
  function chooseAction(state, rng = Math.random) {
    const actions = legalActions(state);
    if (actions.length === 0) return null;
    const me = state.colors[state.turn];
    if (!me) return actions[Math.floor(rng() * actions.length)];

    const pool = hiddenPool(state);
    let hiddenTotal = 0;
    for (const n of pool.values()) hiddenTotal += n;

    let best = null;
    let bestScore = -Infinity;
    for (const a of actions) {
      let score;
      if (a.kind === 'flip') {
        score = 0;
        for (const [key, n] of pool) {
          const s = clone(state);
          s.board[a.at] = { color: key[0], type: key[1], up: true };
          s.turn = 1 - s.turn;
          score += (n / hiddenTotal) * evaluate(s, me);
        }
        score += 1.5; // mild preference for developing over shuffling
      } else {
        score = evaluate(apply(state, a), me);
        if (!state.board[a.to]) score -= 0.5; // discourage aimless walking
      }
      score += rng() * 0.8; // break ties, vary play
      if (score > bestScore) {
        bestScore = score;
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
    canBeat,
    pieceName,
    squareName,
    other,
  };
});
