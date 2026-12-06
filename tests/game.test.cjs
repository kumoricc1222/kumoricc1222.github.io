const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../engine.js');

test('normal and crazy have 81 unique three-card-deck cards', () => {
  for (const mode of ['normal', 'crazy']) {
    const deck = game.createDeck(mode);
    assert.equal(deck.length, 81);
    assert.equal(new Set(deck.map(card => card.id)).size, 81);
  }
});

test('hard mode keeps four-valued attributes and four-card sets', () => {
  const deck = game.createDeck('hard');
  assert.equal(deck.length, 256);
  assert.equal(game.isSet(deck.slice(0, 4), 'hard'), true);
  const set = [1, 2, 3, 4].map(num => ({ num, shape: 'oval', fill: 'solid', color: 'red' }));
  assert.equal(game.isSet(set, 'hard'), true);
  assert.equal(game.isSet(set.slice(0, 3), 'hard'), false);
});

test('findSet finds valid sets and deterministic daily shuffles repeat', () => {
  for (const mode of ['normal', 'hard']) {
    const deck = game.createDeck(mode);
    const shuffled = game.shuffle(deck.slice(), '2026-12-06');
    assert.deepEqual(game.shuffle(deck.slice(), '2026-12-06').map(card => card.id), shuffled.map(card => card.id));
    const board = shuffled;
    const set = game.findSet(board, mode);
    assert.ok(set);
    assert.equal(game.isSet(set.map(index => board[index]), mode), true);
  }
});

test('full shuffled deck terminates with no available set and all cards accounted for', () => {
  for (const mode of ['normal', 'hard']) {
    const deck = game.shuffle(game.createDeck(mode), `complete-${mode}`);
    const originalCount = deck.length;
    let board = deck.splice(0, mode === 'hard' ? 24 : 12);
    let steps = 0;
    const removed = [];
    while (board.length && steps++ < 500) {
      const set = game.findSet(board, mode);
      if (set) {
        assert.equal(game.isSet(set.map(index => board[index]), mode), true);
        removed.push(...set.map(index => board[index]));
        board = board.filter((_, index) => !set.includes(index));
      }
      else if (deck.length) board.push(...deck.splice(0, Math.min(mode === 'hard' ? 4 : 3, deck.length)));
      else break;
    }
    assert.equal(deck.length, 0, `${mode} dealt the full deck in ${steps} steps`);
    assert.ok(steps < 500);
    assert.equal(game.findSet(board, mode), null);
    assert.equal(removed.length + board.length, originalCount);
    assert.equal(new Set(removed.concat(board).map(card => card.id)).size, originalCount);
    assert.equal(originalCount, mode === 'hard' ? 256 : 81);
  }
});
