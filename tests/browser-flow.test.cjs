const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const engine = require('../engine.js');

function harness(mode = 'normal', initial = {}, search = '') {
  const nodes = new Map();
  const events = {};
  const pending = [];
  let now = 0;
  let saved;
  const data = new Map(Object.entries(initial));
  const document = { body: { dataset: { mode } }, hidden: false, activeElement: null };
  class Element {
    constructor(id) {
      this.id = id;
      this.children = [];
      this.dataset = {};
      this.style = {};
      this.disabled = false;
      this.hidden = false;
      this.textContent = '';
      this.listeners = {};
      this.attributes = {};
      this.classes = new Set();
      this.classList = { add: value => this.classes.add(value), toggle: (value, enabled) => enabled ? this.classes.add(value) : this.classes.delete(value) };
    }
    set innerHTML(value) {
      this.html = value;
      for (const match of value.matchAll(/id="([^"]+)"/g)) nodes.set(match[1], new Element(match[1]));
    }
    get innerHTML() { return this.html || ''; }
    append(child) { this.children.push(child); }
    replaceChildren() { this.children = []; }
    contains(child) { return this.children.includes(child); }
    setAttribute(key, value) { this.attributes[key] = value; }
    addEventListener(key, callback) { this.listeners[key] = callback; }
    click() { if (!this.disabled) this.listeners.click?.(); }
    focus() { document.activeElement = this; }
    querySelector(selector) { return this.children.find(child => String(child.dataset.index) === selector.match(/"(\d+)"/)?.[1]); }
    closest() { return null; }
  }
  document.getElementById = id => {
    if (!nodes.has(id)) nodes.set(id, new Element(id));
    return nodes.get(id);
  };
  document.createElement = () => new Element();
  document.addEventListener = (key, callback) => { events[key] = callback; };
  const storage = {
    getItem: key => data.get(key) || null,
    setItem: (key, value) => { data.set(key, value); saved = value; },
    removeItem: key => data.delete(key)
  };
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const context = { window: { SetEngine: engine }, document, location: { search }, URLSearchParams, localStorage: storage, Date: FakeDate, confirm: () => true, setInterval: () => 1, clearInterval: () => {}, setTimeout: callback => pending.push(callback) };
  vm.runInNewContext(fs.readFileSync(require.resolve('../game.js'), 'utf8'), context);
  const get = id => document.getElementById(id);
  return { get, document, events, data, context, tick: value => { now += value; }, flush: () => { while (pending.length) pending.shift()(); }, saved: () => saved,
    cards: () => get('board').children.map(node => engine.createDeck(mode).find(card => node.innerHTML.includes(`pattern-${card.id}"`))) };
}

test('each game entry can finish a complete board and save seven-column history exactly once', () => {
  for (const mode of ['normal', 'hard']) {
    const app = harness(mode, {}, '?daily=2026-12-06');
    assert.equal(app.get('hintBtn').disabled, true);
    app.get('startBtn').click();
    assert.equal(app.get('hintBtn').disabled, false);
    let groups = 0;
    while (app.get('modalRoot').style.display === 'none' && groups < 100) {
      const cards = app.cards();
      assert.ok(cards.every(Boolean));
      const set = engine.findSet(cards, mode);
      assert.ok(set, `${mode} always has a playable board`);
      for (const index of set) app.get('board').children[index].click();
      assert.equal(app.get('hintBtn').disabled, true);
      app.tick(1000);
      app.flush();
      groups++;
    }
    assert.ok(groups < 100);
    assert.equal(app.get('remaining').textContent, 0);
    const records = JSON.parse(app.saved());
    assert.equal(records.length, 1);
    assert.equal(records[0].score, groups);
    assert.equal(records[0].mode, mode);
    assert.equal(records[0].daily, '2026-12-06');
    assert.equal(app.get('history').children[0].children.length, 7);
    assert.equal(engine.findSet(app.cards(), mode), null);
    assert.ok(app.get('timer').textContent !== '00:00');
    app.get('playAgain').click();
    assert.equal(app.get('score').textContent, 0);
    assert.equal(app.get('hintBtn').disabled, false);
  }
});

test('a set on a full board is replaced in its original slots', () => {
  for (const mode of ['normal', 'hard']) {
    const app = harness(mode, {}, '?daily=2026-12-06');
    app.get('startBtn').click();
    const before = app.cards();
    const minimum = mode === 'hard' ? 24 : 12;
    assert.equal(before.length, minimum);
    const indices = engine.findSet(before, mode);
    const shuffled = engine.shuffle(engine.createDeck(mode), `${mode}-2026-12-06`);
    const replacements = shuffled.slice(minimum, minimum + indices.length);
    for (const index of [...indices].reverse()) app.get('board').children[index].click();
    app.flush();
    const after = app.cards();
    assert.equal(after.length, minimum);
    for (let index = 0; index < minimum; index++) {
      const replacementIndex = indices.indexOf(index);
      assert.equal(after[index].id, replacementIndex < 0 ? before[index].id : replacements[replacementIndex].id, `${mode} slot ${index}`);
    }
  }
});

test('restart cancels an in-flight selection callback and preserves daily initial deal', () => {
  const app = harness('normal', {}, '?daily=2026-12-06');
  const initial = app.cards().map(card => card.id);
  app.get('startBtn').click();
  const set = engine.findSet(app.cards(), 'normal');
  set.forEach(index => app.get('board').children[index].click());
  app.get('resetBtn').click();
  app.flush();
  assert.equal(app.get('score').textContent, 0);
  assert.deepEqual(app.cards().map(card => card.id), initial);
  assert.equal(app.get('hintBtn').disabled, true);
});

test('pause conceals the board, stops interaction and excludes paused time', () => {
  const app = harness();
  app.get('startBtn').click();
  app.tick(2500);
  app.get('pauseBtn').click();
  assert.equal(app.get('timer').textContent, '00:02');
  assert.equal(app.get('board').classes.has('is-paused'), true);
  assert.equal(app.get('hintBtn').disabled, true);
  app.tick(100000);
  app.get('pauseBtn').click();
  app.tick(1500);
  app.get('pauseBtn').click();
  assert.equal(app.get('timer').textContent, '00:04');
});

test('invalid dates, malformed history and unavailable storage do not stop play', () => {
  const app = harness('normal', { 'forest-set-history-v2': '[null,42,{"mode":"normal","score":{"toString":null}},{},[]]', setGameHistory: 'invalid json' }, '?daily=2026-02-31');
  assert.equal(app.get('dailyLabel').textContent, '');
  app.context.localStorage.getItem = () => { throw new Error('denied'); };
  app.get('startBtn').click();
  app.get('hintBtn').click();
  assert.equal(app.get('hintBtn').disabled, false);
  assert.match(app.get('status').textContent, /張是一組/);
});

test('backgrounding during evaluation pauses immediately and keeps keyboard focus after a normal result', () => {
  const app = harness('normal');
  app.get('startBtn').click();
  const set = engine.findSet(app.cards(), 'normal');
  for (const index of set) {
    app.get('board').children[index].focus();
    app.get('board').children[index].click();
  }
  app.tick(2500);
  app.document.hidden = true;
  app.events.visibilitychange();
  assert.equal(app.get('timer').textContent, '00:02');
  app.tick(100000);
  app.flush();
  assert.equal(app.get('timer').textContent, '00:02');
  assert.equal(app.get('pauseBtn').textContent, '繼續');
  app.document.hidden = false;
  app.get('pauseBtn').click();
  const next = engine.findSet(app.cards(), 'normal');
  for (const index of next) {
    app.get('board').children[index].focus();
    app.get('board').children[index].click();
  }
  app.flush();
  assert.ok(app.get('board').children.includes(app.document.activeElement));
});

test('legacy records remain readable and hidden pages auto-pause', () => {
  const app = harness('normal', { setGameHistory: JSON.stringify([{ date: '<img onerror=alert(1)>', score: 3, time: '01:00' }]) });
  assert.equal(app.get('history').children.length, 1);
  assert.equal(app.get('history').children[0].children[1].textContent, '舊版');
  assert.equal(app.get('history').children[0].children[0].textContent, '<img onerror=alert(1)>');
  app.get('startBtn').click();
  app.document.hidden = true;
  app.events.visibilitychange();
  assert.equal(app.get('pauseBtn').textContent, '繼續');
});
