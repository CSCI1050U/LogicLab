// Truth tables for every built-in combinational gate.
// These pin down behaviour that already works, so later engine changes
// cannot quietly break it.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { circuit } from './helpers.js';

const TWO_INPUT = {
  AND:  [0, 0, 0, 1],
  OR:   [0, 1, 1, 1],
  NAND: [1, 1, 1, 0],
  NOR:  [1, 0, 0, 0],
  XOR:  [0, 1, 1, 0],
  XNOR: [1, 0, 0, 1],
};

// Input pairs in the order the expectation arrays above use.
const PAIRS = [[0, 0], [0, 1], [1, 0], [1, 1]];

describe('two-input gates', () => {
  for (const [gate, expected] of Object.entries(TWO_INPUT)) {
    test(gate, () => {
      PAIRS.forEach(([a, b], i) => {
        const c = circuit({
          A: ['IN'],
          B: ['IN'],
          G: [gate, { 0: 'A', 1: 'B' }],
          O: ['OUT', { 0: 'G' }],
        });

        c.set({ A: a, B: b });
        const { settled } = c.settle();

        assert.equal(settled, true, `${gate}(${a},${b}) never settled`);
        assert.equal(
          c.state('O'),
          expected[i],
          `${gate}(${a},${b}) should be ${expected[i]}`
        );
      });
    });
  }
});

describe('one-input gates', () => {
  test('NOT inverts', () => {
    for (const [input, expected] of [[0, 1], [1, 0]]) {
      const c = circuit({
        A: ['IN'],
        G: ['NOT', { 0: 'A' }],
        O: ['OUT', { 0: 'G' }],
      });

      c.set({ A: input });
      c.settle();

      assert.equal(c.state('O'), expected, `NOT(${input}) should be ${expected}`);
    }
  });

  test('IN passes its own state through', () => {
    const c = circuit({ A: ['IN'], O: ['OUT', { 0: 'A' }] });
    c.set({ A: 1 }).settle();
    assert.equal(c.state('O'), 1);
  });
});

describe('multi-level combinational logic', () => {
  test('sum-of-products: (A AND B) OR (NOT A AND C)', () => {
    const build = () => circuit({
      A:  ['IN'],
      B:  ['IN'],
      C:  ['IN'],
      NA: ['NOT', { 0: 'A' }],
      P1: ['AND', { 0: 'A', 1: 'B' }],
      P2: ['AND', { 0: 'NA', 1: 'C' }],
      S:  ['OR',  { 0: 'P1', 1: 'P2' }],
      O:  ['OUT', { 0: 'S' }],
    });

    for (let v = 0; v < 8; v++) {
      const a = (v >> 2) & 1;
      const b = (v >> 1) & 1;
      const d = v & 1;
      const expected = (a && b) || (!a && d) ? 1 : 0;

      const c = build();
      c.set({ A: a, B: b, C: d });
      const { settled } = c.settle();

      assert.equal(settled, true, `A=${a} B=${b} C=${d} never settled`);
      assert.equal(c.state('O'), expected, `A=${a} B=${b} C=${d}`);
    }
  });

  test('half adder produces sum and carry', () => {
    for (const [a, b, sum, carry] of [
      [0, 0, 0, 0],
      [0, 1, 1, 0],
      [1, 0, 1, 0],
      [1, 1, 0, 1],
    ]) {
      const c = circuit({
        A:     ['IN'],
        B:     ['IN'],
        SUM:   ['XOR', { 0: 'A', 1: 'B' }],
        CARRY: ['AND', { 0: 'A', 1: 'B' }],
        OS:    ['OUT', { 0: 'SUM' }],
        OC:    ['OUT', { 0: 'CARRY' }],
      });

      c.set({ A: a, B: b });
      c.settle();

      assert.equal(c.state('OS'), sum, `sum for ${a}+${b}`);
      assert.equal(c.state('OC'), carry, `carry for ${a}+${b}`);
    }
  });
});
