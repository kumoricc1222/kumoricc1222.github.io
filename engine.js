(function (root) {
  'use strict';

  const VALUES = {
    normal: { numbers: [1, 2, 3], shapes: ['oval', 'diamond', 'squiggle'], fills: ['solid', 'striped', 'open'], colors: ['red', 'green', 'purple'] },
    hard: { numbers: [1, 2, 3, 4], shapes: ['oval', 'diamond', 'squiggle', 'rectangle'], fills: ['solid', 'striped', 'open', 'dotted'], colors: ['red', 'green', 'purple', 'yellow'] },
    crazy: { numbers: [1, 2, 3], shapes: ['oval', 'diamond', 'squiggle'], fills: ['solid', 'striped', 'open'], colors: ['red', 'green', 'purple'] }
  };
  const ATTRIBUTES = ['num', 'shape', 'fill', 'color'];

  function createDeck(mode) {
    const values = VALUES[mode] || VALUES.normal;
    return values.numbers.flatMap(num => values.shapes.flatMap(shape => values.fills.flatMap(fill => values.colors.map(color => ({ id: `${num}-${shape}-${fill}-${color}`, num, shape, fill, color })))));
  }

  function isSet(cards, mode) {
    const count = mode === 'hard' ? 4 : 3;
    if (!Array.isArray(cards) || cards.length !== count || cards.some(card => !card)) return false;
    return ATTRIBUTES.every(attribute => {
      const unique = new Set(cards.map(card => card[attribute]));
      return unique.size === 1 || unique.size === count;
    });
  }

  function findSet(cards, mode) {
    const count = mode === 'hard' ? 4 : 3;
    if (count === 3) {
      for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) for (let c = b + 1; c < cards.length; c++) {
        if (isSet([cards[a], cards[b], cards[c]], mode)) return [a, b, c];
      }
      return null;
    }
    const values = [VALUES.hard.numbers, VALUES.hard.shapes, VALUES.hard.fills, VALUES.hard.colors];
    const index = new Map(cards.map((card, position) => [ATTRIBUTES.map(attribute => card[attribute]).join('|'), position]));
    for (let a = 0; a < cards.length; a++) {
      for (let b = a + 1; b < cards.length; b++) {
        for (let c = b + 1; c < cards.length; c++) {
          const missing = [];
          for (let attributeIndex = 0; attributeIndex < ATTRIBUTES.length; attributeIndex++) {
            const attribute = ATTRIBUTES[attributeIndex];
            const seen = new Set([cards[a][attribute], cards[b][attribute], cards[c][attribute]]);
            if (seen.size === 2) break;
            missing.push(seen.size === 1 ? cards[a][attribute] : values[attributeIndex].find(value => !seen.has(value)));
          }
          if (missing.length !== ATTRIBUTES.length) continue;
          const fourth = index.get(missing.join('|'));
          if (fourth !== undefined && fourth > c) return [a, b, c, fourth];
        }
      }
    }
    return null;
  }

  function createRandom(seed) {
    if (seed === undefined || seed === null || seed === '') return Math.random;
    let state = 2166136261;
    for (const char of String(seed)) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
    return function () {
      state += 0x6D2B79F5;
      let value = state;
      value = Math.imul(value ^ value >>> 15, value | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }

  function shuffle(cards, seed) {
    const random = createRandom(seed);
    for (let index = cards.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(random() * (index + 1));
      [cards[index], cards[swapIndex]] = [cards[swapIndex], cards[index]];
    }
    return cards;
  }

  const api = { createDeck, isSet, findSet, shuffle, cardCount: mode => (VALUES[mode] || VALUES.normal).numbers.length ** 4, setSize: mode => mode === 'hard' ? 4 : 3 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SetEngine = api;
})(typeof window === 'undefined' ? globalThis : window);
