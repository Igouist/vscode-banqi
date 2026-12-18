const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../media/banqi-core.js');

const P = (type, color, up = true) => ({ type, color, up });

/** Build a mid-game state with players' colors set: player 0 = red. */
function stateWith(pieces, { turn = 0 } = {}) {
  const s = B.newGame(() => 0.5);
  s.board = Array(B.SIZE).fill(null);
  for (const [i, p] of Object.entries(pieces)) s.board[i] = p;
  s.colors = ['r', 'b'];
  s.turn = turn;
  return s;
}

function seeded(seed) {
  return () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
}

test('new game has 32 hidden pieces with correct counts', () => {
  const s = B.newGame();
  assert.equal(s.board.length, 32);
  assert.ok(s.board.every((p) => p && !p.up));
  const count = (c, t) => s.board.filter((p) => p.color === c && p.type === t).length;
  for (const c of ['r', 'b']) {
    assert.equal(count(c, 'K'), 1);
    assert.equal(count(c, 'P'), 5);
    assert.equal(count(c, 'C'), 2);
  }
});

test('first player has only flips; first flip decides colors', () => {
  const s = B.newGame();
  const acts = B.legalActions(s);
  assert.equal(acts.length, 32);
  assert.ok(acts.every((a) => a.kind === 'flip'));
  const s2 = B.apply(s, { kind: 'flip', at: 5 });
  assert.equal(s2.colors[0], s.board[5].color);
  assert.equal(s2.colors[1], B.other(s.board[5].color));
  assert.equal(s2.turn, 1);
});

test('rank captures: higher or equal beats lower', () => {
  assert.ok(B.canBeat('K', 'A'));
  assert.ok(B.canBeat('R', 'R'));
  assert.ok(!B.canBeat('H', 'R'));
  assert.ok(B.canBeat('H', 'C'));
  assert.ok(!B.canBeat('P', 'C'));
});

test('soldier beats king, king cannot take soldier', () => {
  assert.ok(B.canBeat('P', 'K'));
  assert.ok(!B.canBeat('K', 'P'));
  const s = stateWith({ 0: P('P', 'r'), 1: P('K', 'b') });
  assert.ok(B.isLegal(s, { kind: 'move', from: 0, to: 1 }));
  const s2 = stateWith({ 0: P('P', 'b'), 1: P('K', 'r') });
  assert.ok(!B.isLegal(s2, { kind: 'move', from: 1, to: 0 }));
});

test('cannot capture hidden or own pieces', () => {
  const s = stateWith({ 0: P('K', 'r'), 1: P('P', 'b', false), 8: P('A', 'r') });
  const dests = B.destinations(s.board, 0);
  assert.ok(!dests.includes(1));
  assert.ok(!dests.includes(8));
});

test('pieces move one orthogonal step only', () => {
  const s = stateWith({ 9: P('R', 'r') });
  assert.deepEqual(B.destinations(s.board, 9).sort((a, b) => a - b), [1, 8, 10, 17]);
});

test('cannon captures by jumping exactly one screen, any rank, any distance', () => {
  // row 0: C(r) at 0, screen hidden at 2, empty 3..5, black king at 6
  const s = stateWith({ 0: P('C', 'r'), 2: P('P', 'b', false), 6: P('K', 'b') });
  assert.ok(B.destinations(s.board, 0).includes(6));
  // no screen -> no capture; two screens -> no capture
  const s2 = stateWith({ 0: P('C', 'r'), 6: P('K', 'b') });
  assert.ok(!B.destinations(s2.board, 0).includes(6));
  const s3 = stateWith({ 0: P('C', 'r'), 2: P('P', 'b'), 4: P('P', 'r'), 6: P('K', 'b') });
  assert.ok(!B.destinations(s3.board, 0).includes(6));
});

test('cannon cannot capture adjacent piece and cannot take hidden targets', () => {
  const s = stateWith({ 0: P('C', 'r'), 1: P('P', 'b') });
  assert.ok(!B.destinations(s.board, 0).includes(1));
  const s2 = stateWith({ 0: P('C', 'r'), 1: P('P', 'b'), 2: P('K', 'b', false) });
  assert.ok(!B.destinations(s2.board, 0).includes(2));
});

test('cannon screens work vertically', () => {
  // col 0: C at row0 (0), screen row1 (8), target row3 (24)
  const s = stateWith({ 0: P('C', 'r'), 8: P('A', 'r'), 24: P('A', 'b') });
  assert.ok(B.destinations(s.board, 0).includes(24));
});

test('capturing the last enemy piece wins', () => {
  const s = stateWith({ 0: P('R', 'r'), 1: P('H', 'b') });
  s.captured.b = Array(15).fill('P');
  const s2 = B.apply(s, { kind: 'move', from: 0, to: 1 });
  assert.equal(s2.winner, 0);
});

test('side with no legal moves loses', () => {
  // black soldier boxed in by red pieces it cannot capture, no hidden pieces left
  const s = stateWith({ 0: P('P', 'b'), 1: P('A', 'r'), 8: P('A', 'r'), 31: P('R', 'r') }, { turn: 0 });
  const s2 = B.apply(s, { kind: 'move', from: 31, to: 30 });
  assert.equal(s2.winner, 0);
  assert.equal(s2.endReason, 'no-moves');
});

test('50 non-progress moves is a draw', () => {
  let s = stateWith({ 0: P('R', 'r'), 31: P('R', 'b') });
  s.noProgress = B.NO_PROGRESS_LIMIT - 1;
  s = B.apply(s, { kind: 'move', from: 0, to: 1 });
  assert.equal(s.winner, 'draw');
});

test('illegal actions throw', () => {
  const s = stateWith({ 0: P('R', 'b'), 1: P('R', 'r') });
  assert.throws(() => B.apply(s, { kind: 'move', from: 0, to: 8 })); // not your piece
  assert.throws(() => B.apply(s, { kind: 'move', from: 1, to: 3 })); // two steps
});

test('cpu takes a free high-value capture', () => {
  // black king next to a red advisor; the red chariot can't retake the king
  const s = stateWith({ 0: P('R', 'r'), 1: P('A', 'r'), 2: P('K', 'b'), 20: P('P', 'r', false) }, { turn: 1 });
  const a = B.chooseAction(s, seeded(1));
  assert.deepEqual(a, { kind: 'move', from: 2, to: 1 });
});

test('cpu does not hang a piece to a soldier when it can avoid it', () => {
  // black king at 9 is attacked by red soldier at 1; it should step to a square the soldier can't reach
  const s = stateWith({ 1: P('P', 'r'), 9: P('K', 'b'), 30: P('R', 'r') }, { turn: 1 });
  const s2 = B.apply(s, B.chooseAction(s, seeded(3)));
  const kingAt = s2.board.findIndex((p) => p && p.type === 'K');
  const soldierAt = s2.board.findIndex((p) => p && p.type === 'P');
  assert.ok(!B.destinations(s2.board, soldierAt).includes(kingAt));
});

for (const level of ['normal', 'hard']) {
  test(`${level} cpu takes a free capture and steps out of danger`, () => {
    const free = stateWith({ 0: P('R', 'r'), 1: P('A', 'r'), 2: P('K', 'b'), 20: P('P', 'r', false) }, { turn: 1 });
    assert.deepEqual(B.chooseAction(free, seeded(1), level), { kind: 'move', from: 2, to: 1 });

    const threatened = stateWith({ 1: P('P', 'r'), 9: P('K', 'b'), 30: P('R', 'r') }, { turn: 1 });
    const s2 = B.apply(threatened, B.chooseAction(threatened, seeded(3), level));
    const kingAt = s2.board.findIndex((p) => p && p.type === 'K');
    const soldierAt = s2.board.findIndex((p) => p && p.type === 'P');
    assert.ok(!B.destinations(s2.board, soldierAt).includes(kingAt));
  });
}

test('easy cpu sometimes plays a random action', () => {
  // first rng draw below the blunder rate -> random pick; free capture is available but not guaranteed
  const s = stateWith({ 0: P('R', 'r'), 1: P('A', 'r'), 2: P('K', 'b'), 20: P('P', 'r', false) }, { turn: 1 });
  const draws = [0.1, 0.99];
  const a = B.chooseAction(s, () => draws.shift(), 'easy');
  assert.ok(B.isLegal(s, a));
  assert.notDeepEqual(a, { kind: 'move', from: 2, to: 1 });
});

test('unknown difficulty falls back to normal', () => {
  const s = stateWith({ 0: P('R', 'r'), 1: P('A', 'r'), 2: P('K', 'b'), 20: P('P', 'r', false) }, { turn: 1 });
  assert.deepEqual(B.chooseAction(s, seeded(1), 'nope'), { kind: 'move', from: 2, to: 1 });
  assert.deepEqual(B.DIFFICULTIES, ['easy', 'normal', 'hard']);
});

test('hard cpu finishes games and stays fast', () => {
  for (let g = 0; g < 3; g++) {
    const rng = seeded(g + 40);
    let s = B.newGame(rng);
    let slowest = 0;
    while (s.winner === null) {
      const t = Date.now();
      const a = B.chooseAction(s, rng, s.turn === 0 ? 'hard' : 'easy');
      slowest = Math.max(slowest, Date.now() - t);
      s = B.apply(s, a);
    }
    assert.ok(slowest < 1000, `slowest move took ${slowest}ms`);
  }
});

test('every %placeholder% in package.json is translated in every language file', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  const used = [...fs.readFileSync(path.join(root, 'package.json'), 'utf8').matchAll(/"%([^%"]+)%"/g)].map((m) => m[1]);
  assert.ok(used.length > 0);
  const files = fs.readdirSync(root).filter((f) => /^package\.nls(\.[\w-]+)?\.json$/.test(f));
  assert.deepEqual(files.sort(), ['package.nls.json', 'package.nls.zh-tw.json']);
  for (const f of files) {
    const strings = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
    for (const key of used) assert.ok(strings[key], `${f} is missing ${key}`);
    assert.deepEqual(Object.keys(strings).sort(), [...new Set(used)].sort(), `${f} has unused keys`);
  }
});

test('board UI strings: every language has the same keys and placeholders', () => {
  const I18n = require('../media/i18n.js');
  assert.deepEqual(I18n.LANGUAGES, ['en', 'zh-tw']);
  const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  const en = I18n.STRINGS.en;
  for (const lang of I18n.LANGUAGES) {
    const table = I18n.STRINGS[lang];
    assert.deepEqual(Object.keys(table).sort(), Object.keys(en).sort(), `${lang} keys differ from en`);
    for (const key of Object.keys(en)) {
      assert.ok(table[key].trim(), `${lang} ${key} is empty`);
      assert.deepEqual(placeholders(table[key]), placeholders(en[key]), `${lang} ${key} placeholders differ`);
    }
  }
});

test('board UI translator fills placeholders and falls back to English', () => {
  const I18n = require('../media/i18n.js');
  assert.equal(I18n.translator('zh-tw')('status.waiting', { who: '你', side: '紅方' }), '輪到你（紅方）');
  assert.equal(I18n.translator('en')('status.waiting', { who: 'you', side: 'red' }), 'waiting for you (red)');
  assert.equal(I18n.translator('fr')('cmd.new'), 'new');
  assert.equal(I18n.format('{a} {b}', { a: 1 }), '1 {b}');
});

test('cpu plays full games to completion without errors', () => {
  for (let g = 0; g < 20; g++) {
    const rng = seeded(g + 7);
    let s = B.newGame(rng);
    let guard = 0;
    while (s.winner === null && guard++ < 2000) {
      s = B.apply(s, B.chooseAction(s, rng));
    }
    assert.notEqual(s.winner, null, 'game ' + g + ' did not finish');
  }
});
