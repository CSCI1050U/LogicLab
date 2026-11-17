// Unknown signals.
//
// A wire carries 0, 1, or nothing known at all. A signal is unknown when
// nothing drives it: an input port with no wire, or a latch that has not
// been set or reset since the circuit powered up.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { UNKNOWN } from '../src/sim.js';
import { circuit, defineModule, undefineModule } from './helpers.js';

describe('unconnected inputs', () => {
  test('a gate with nothing wired to it has an unknown output', () => {
    const c = circuit({ G: ['AND'] });
    c.run(3);
    assert.equal(c.state('G'), UNKNOWN);
  });

  test('a half-wired gate is unknown rather than quietly reading zero', () => {
    // Port 1 is left empty. Before unknown signals existed this reported 0,
    // so a forgotten wire looked like a deliberate low input.
    const c = circuit({
      A: ['IN'],
      G: ['AND', { 0: 'A' }],
    });

    c.set({ A: 1 }).run(3);
    assert.equal(c.state('G'), UNKNOWN, 'AND(1, nothing) cannot be answered');
  });

  test('an unknown input still gives an answer when the other input decides it', () => {
    // A controlling input settles the output on its own: AND with a low
    // input is low, OR with a high input is high, whatever the rest does.
    const cases = [
      ['AND',  0, 0],
      ['NAND', 0, 1],
      ['OR',   1, 1],
      ['NOR',  1, 0],
    ];

    for (const [gate, driven, expected] of cases) {
      const c = circuit({
        A: ['IN'],
        G: [gate, { 0: 'A' }],
      });

      c.set({ A: driven }).run(3);
      assert.equal(
        c.state('G'),
        expected,
        `${gate}(${driven}, unknown) should be ${expected}`
      );
    }
  });

  test('gates with no controlling value stay unknown', () => {
    for (const gate of ['XOR', 'XNOR']) {
      for (const driven of [0, 1]) {
        const c = circuit({
          A: ['IN'],
          G: [gate, { 0: 'A' }],
        });

        c.set({ A: driven }).run(3);
        assert.equal(
          c.state('G'),
          UNKNOWN,
          `${gate}(${driven}, unknown) cannot be answered either way`
        );
      }
    }
  });

  test('unknown spreads through the gates downstream of it', () => {
    const c = circuit({
      A: ['IN'],
      G: ['AND', { 0: 'A' }],
      H: ['NOT', { 0: 'G' }],
      O: ['OUT', { 0: 'H' }],
    });

    c.set({ A: 1 }).run(5);
    assert.equal(c.state('O'), UNKNOWN);
  });
});

describe('unknown at power-up', () => {
  test('a latch has no state until it is set or reset', () => {
    const c = circuit({
      S:  ['IN'],
      R:  ['IN'],
      N1: ['NOR', { 0: 'R', 1: 'N2' }],
      N2: ['NOR', { 0: 'S', 1: 'N1' }],
    });

    c.set({ S: 0, R: 0 }).run(20);
    assert.deepEqual(
      c.states('N1', 'N2'),
      [UNKNOWN, UNKNOWN],
      'holding a latch that was never set has nothing to hold'
    );

    c.set({ S: 1, R: 0 }).settle();
    assert.deepEqual(c.states('N1', 'N2'), [1, 0], 'setting it gives it a state');

    c.set({ S: 0, R: 0 }).settle();
    assert.deepEqual(c.states('N1', 'N2'), [1, 0], 'which it then holds');
  });

  test('an input switch starts low rather than unknown', () => {
    const c = circuit({ A: ['IN'], O: ['OUT', { 0: 'A' }] });
    c.run(3);
    assert.equal(c.state('O'), 0, 'a switch is definitely off until flipped');
  });
});

describe('unknown through custom modules', () => {
  test('a module passes unknown out the same way a gate does', () => {
    defineModule('ANDMOD', {
      A: ['IN'],
      B: ['IN'],
      G: ['AND', { 0: 'A', 1: 'B' }],
      O: ['OUT', { 0: 'G' }],
    }, { inputs: ['A', 'B'], outputs: ['O'] });

    try {
      const c = circuit({
        A: ['IN'],
        M: ['ANDMOD', { 0: 'A' }],
      });

      c.set({ A: 1 }).run(6);
      assert.deepEqual(c.state('M'), [UNKNOWN], 'one port left unwired');

      const c2 = circuit({
        A: ['IN'],
        M: ['ANDMOD', { 0: 'A' }],
      });

      c2.set({ A: 0 }).run(6);
      assert.deepEqual(c2.state('M'), [0], 'a low input decides it regardless');
    } finally {
      undefineModule('ANDMOD');
    }
  });
});

describe('the 7-segment display', () => {
  test('shows nothing when any of its four bits is unknown', () => {
    const c = circuit({
      A: ['IN'],
      B: ['IN'],
      C: ['IN'],
      S: ['7SEG', { 0: 'A', 1: 'B', 2: 'C' }],
    });

    c.set({ A: 0, B: 0, C: 1 }).run(3);
    assert.ok(
      c.state('S').every((segment) => segment === UNKNOWN),
      'a missing bit could change the digit entirely, so show none of it'
    );
  });
});
