// Custom modules: a sub-circuit saved and reused as a single component.
// This is the tool's central teaching idea, so a module must behave exactly
// like the circuit it was built from -- including when it holds state.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { circuit, defineModule, undefineModule } from './helpers.js';

const registered = [];
const register = (name, spec, boundary) => {
  registered.push(name);
  return defineModule(name, spec, boundary);
};

afterEach(() => {
  while (registered.length) undefineModule(registered.pop());
});

describe('combinational modules', () => {
  test('a half adder module matches the gates it was built from', () => {
    register('HALFADD', {
      A:     ['IN'],
      B:     ['IN'],
      SUM:   ['XOR', { 0: 'A', 1: 'B' }],
      CARRY: ['AND', { 0: 'A', 1: 'B' }],
      OS:    ['OUT', { 0: 'SUM' }],
      OC:    ['OUT', { 0: 'CARRY' }],
    }, { inputs: ['A', 'B'], outputs: ['OS', 'OC'] });

    for (const [a, b, sum, carry] of [
      [0, 0, 0, 0],
      [0, 1, 1, 0],
      [1, 0, 1, 0],
      [1, 1, 0, 1],
    ]) {
      const c = circuit({
        A: ['IN'],
        B: ['IN'],
        H: ['HALFADD', { 0: 'A', 1: 'B' }],
      });

      c.set({ A: a, B: b }).settle();
      assert.deepEqual(c.state('H'), [sum, carry], `half adder ${a}+${b}`);
    }
  });

  test('modules nest: a full adder built from two half adders', () => {
    register('HALFADD', {
      A:     ['IN'],
      B:     ['IN'],
      SUM:   ['XOR', { 0: 'A', 1: 'B' }],
      CARRY: ['AND', { 0: 'A', 1: 'B' }],
      OS:    ['OUT', { 0: 'SUM' }],
      OC:    ['OUT', { 0: 'CARRY' }],
    }, { inputs: ['A', 'B'], outputs: ['OS', 'OC'] });

    register('FULLADD', {
      A:    ['IN'],
      B:    ['IN'],
      CIN:  ['IN'],
      H1:   ['HALFADD', { 0: 'A', 1: 'B' }],
      H2:   ['HALFADD', { 0: ['H1', 0], 1: 'CIN' }],
      COUT: ['OR', { 0: ['H1', 1], 1: ['H2', 1] }],
      OS:   ['OUT', { 0: ['H2', 0] }],
      OC:   ['OUT', { 0: 'COUT' }],
    }, { inputs: ['A', 'B', 'CIN'], outputs: ['OS', 'OC'] });

    for (let v = 0; v < 8; v++) {
      const a = (v >> 2) & 1;
      const b = (v >> 1) & 1;
      const cin = v & 1;
      const total = a + b + cin;

      const c = circuit({
        A: ['IN'],
        B: ['IN'],
        C: ['IN'],
        F: ['FULLADD', { 0: 'A', 1: 'B', 2: 'C' }],
      });

      c.set({ A: a, B: b, C: cin }).settle();
      assert.deepEqual(
        c.state('F'),
        [total & 1, total >> 1],
        `full adder ${a}+${b}+${cin}`
      );
    }
  });
});

describe('sequential modules', () => {
  test('an SR latch module sets, resets and holds like the inline circuit', () => {
    register('SRLATCH', {
      S:  ['IN'],
      R:  ['IN'],
      N1: ['NOR', { 0: 'R', 1: 'N2' }],
      N2: ['NOR', { 0: 'S', 1: 'N1' }],
      Q:  ['OUT', { 0: 'N1' }],
      QB: ['OUT', { 0: 'N2' }],
    }, { inputs: ['S', 'R'], outputs: ['Q', 'QB'] });

    const c = circuit({
      S: ['IN'],
      R: ['IN'],
      L: ['SRLATCH', { 0: 'S', 1: 'R' }],
    });

    c.set({ S: 0, R: 1 }).settle();
    assert.deepEqual(c.state('L'), [0, 1], 'reset');

    c.set({ S: 0, R: 0 }).settle();
    assert.deepEqual(c.state('L'), [0, 1], 'hold after reset');

    c.set({ S: 1, R: 0 }).settle();
    assert.deepEqual(c.state('L'), [1, 0], 'set');

    c.set({ S: 0, R: 0 }).settle();
    assert.deepEqual(c.state('L'), [1, 0], 'hold after set');
  });

  test('two latch modules keep separate internal state', () => {
    register('SRLATCH', {
      S:  ['IN'],
      R:  ['IN'],
      N1: ['NOR', { 0: 'R', 1: 'N2' }],
      N2: ['NOR', { 0: 'S', 1: 'N1' }],
      Q:  ['OUT', { 0: 'N1' }],
      QB: ['OUT', { 0: 'N2' }],
    }, { inputs: ['S', 'R'], outputs: ['Q', 'QB'] });

    const c = circuit({
      S1: ['IN'],
      R1: ['IN'],
      S2: ['IN'],
      R2: ['IN'],
      L1: ['SRLATCH', { 0: 'S1', 1: 'R1' }],
      L2: ['SRLATCH', { 0: 'S2', 1: 'R2' }],
    });

    c.set({ S1: 1, R1: 0, S2: 0, R2: 1 }).settle();
    c.set({ S1: 0, R1: 0, S2: 0, R2: 0 }).settle();

    assert.deepEqual(c.state('L1'), [1, 0], 'first latch should hold set');
    assert.deepEqual(c.state('L2'), [0, 1], 'second latch should hold reset');
  });
});
