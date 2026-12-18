/*
 * UI strings for the webview, keyed by language ('en' | 'zh-tw').
 * {name} placeholders are filled by format(). Loaded by the webview as a <script> and by Node tests via require().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BanqiI18n = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STRINGS = {
    en: {
      'seat.you': 'you',
      'seat.cpu': 'cpu',
      'seat.p1': 'p1',
      'seat.p2': 'p2',
      'seat.sys': 'sys',
      'color.r': 'red',
      'color.b': 'black',
      'difficulty.easy': 'easy',
      'difficulty.normal': 'normal',
      'difficulty.hard': 'hard',
      'end.captured-all': 'all pieces captured',
      'end.no-moves': 'no legal moves left',
      'end.no-progress': '{limit} moves without flip or capture',
      'win.you': 'you win',
      'win.cpu': 'cpu wins',
      'win.seat': '{who} wins',

      'log.newGameCpu': 'new game: vs cpu ({difficulty}), {first} first',
      'log.newGamePvp': 'new game: 2 players, p1 first',
      'log.difficulty': 'difficulty set to {difficulty}',
      'log.flip': 'flip {at} -> {piece}',
      'log.flipColor': 'flip {at} -> {piece}   ({who} = {color})',
      'log.move': '{piece} {from} - {to}',
      'log.capture': '{piece} {from} x {to}  takes {target}',
      'log.draw': 'draw ({reason})',
      'log.win': '{winner} ({reason})',

      'status.draw': 'draw ({reason}) - process exited',
      'status.win': '{winner} ({reason}) - process exited with code {code}',
      'status.thinking': 'cpu ({side}) is working ',
      'status.waiting': 'waiting for {who} ({side})',
      'status.noColor': 'color tbd',
      'status.counters': 'move {move} | idle {idle}/{limit} | captured {captured}',

      'cmd.new': 'new',
      'cmd.mode': 'mode',
      'cmd.first': 'first',
      'cmd.difficulty': 'level',
      'cmd.glyph': 'pieces',
      'cmd.hide': 'hide',
      'mode.cpu': 'cpu',
      'mode.pvp': '2p',
      'glyph.han': 'hanzi',
      'glyph.ascii': 'abc',
    },
    'zh-tw': {
      'seat.you': '你',
      'seat.cpu': '電腦',
      'seat.p1': '玩家一',
      'seat.p2': '玩家二',
      'seat.sys': '系統',
      'color.r': '紅方',
      'color.b': '黑方',
      'difficulty.easy': '簡單',
      'difficulty.normal': '普通',
      'difficulty.hard': '困難',
      'end.captured-all': '吃光對方棋子',
      'end.no-moves': '對方無棋可走',
      'end.no-progress': '連續 {limit} 步未翻棋或吃子',
      'win.you': '你贏了',
      'win.cpu': '電腦獲勝',
      'win.seat': '{who}獲勝',

      'log.newGameCpu': '新局：對電腦（{difficulty}），{first}先手',
      'log.newGamePvp': '新局：雙人對戰，玩家一先手',
      'log.difficulty': '難度改為 {difficulty}',
      'log.flip': '翻 {at} 得 {piece}',
      'log.flipColor': '翻 {at} 得 {piece}　（{who}執{color}）',
      'log.move': '{piece} {from} → {to}',
      'log.capture': '{piece} {from} 吃 {to} {target}',
      'log.draw': '和局（{reason}）',
      'log.win': '{winner}（{reason}）',

      'status.draw': '和局（{reason}），程序結束',
      'status.win': '{winner}（{reason}），程序結束，代碼 {code}',
      'status.thinking': '電腦（{side}）思考中 ',
      'status.waiting': '輪到{who}（{side}）',
      'status.noColor': '顏色未定',
      'status.counters': '第 {move} 手 | 無進展 {idle}/{limit} | 被吃 {captured}',

      'cmd.new': '新局',
      'cmd.mode': '模式',
      'cmd.first': '先手',
      'cmd.difficulty': '難度',
      'cmd.glyph': '棋子',
      'cmd.hide': '隱藏',
      'mode.cpu': '對電腦',
      'mode.pvp': '雙人',
      'glyph.han': '中文',
      'glyph.ascii': '字母',
    },
  };

  const LANGUAGES = Object.keys(STRINGS);

  /** Fill {name} placeholders; unknown placeholders are left as-is so a missing value is visible. */
  function format(template, params = {}) {
    return template.replace(/\{(\w+)\}/g, (m, name) => (name in params ? String(params[name]) : m));
  }

  /** Returns t(key, params) for a language, falling back to English for an unknown language or key. */
  function translator(lang) {
    const table = STRINGS[lang] || STRINGS.en;
    return (key, params) => format(table[key] ?? STRINGS.en[key] ?? key, params);
  }

  return { STRINGS, LANGUAGES, format, translator };
});
