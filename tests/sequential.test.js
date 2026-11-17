// Feedback and clocked circuits. One tick is one gate delay.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { circuit } from './helpers.js';

/** Cross-coupled NOR SR latch. Q is N1, Q-bar is N2. */
const srLatch = () => circuit({
  S:  ['IN'],
  R:  ['IN'],
  N1: ['NOR', { 0: 'R', 1: 'N2' }],
  N2: ['NOR', { 0: 'S', 1: 'N1' }],
});

/** NAND gated D latch: transparent while CLK is high, holds while low. */
const gatedDLatch = (clockType) => circuit({
  D:   ['IN'],
  CLK: [clockType],
  G1:  ['NAND', { 0: 'D',  1: 'CLK' }],
  G2:  ['NAND', { 0: 'G1', 1: 'CLK' }],
  Q:   ['NAND', { 0: 'G1', 1: 'QB' }],
  QB:  ['NAND', { 0: 'G2', 1: 'Q' }],
});

describe('SR NOR latch', () => {
  test('reset, set, and hold', () => {
    const c = srLatch();

    c.set({ S: 0, R: 1 }).settle();
    assert.deepEqual(c.states('N1', 'N2'), [0, 1], 'reset should give Q=0');

    c.set({ S: 0, R: 0 }).settle();
    assert.deepEqual(c.states('N1', 'N2'), [0, 1], 'should hold the reset state');

    c.set({ S: 1, R: 0 }).settle();
    assert.deepEqual(c.states('N1', 'N2'), [1, 0], 'set should give Q=1');

    c.set({ S: 0, R: 0 }).settle();
    assert.deepEqual(c.states('N1', 'N2'), [1, 0], 'should hold the set state');
  });

  test('outputs are complementary whenever the latch is holding', () => {
    const c = srLatch();
    for (const [s, r] of [[1, 0], [0, 0], [0, 1], [0, 0]]) {
      c.set({ S: s, R: r }).settle();
      const [q, qb] = c.states('N1', 'N2');
      assert.notEqual(q, qb, `Q and Q-bar must differ (S=${s} R=${r})`);
    }
  });

  test('both inputs high drives both outputs low', () => {
    // The disallowed input combination: it defeats the latch and forces
    // both outputs low, so they stop being complements of each other.
    const c = srLatch();
    c.set({ S: 1, R: 1 }).settle();
    assert.deepEqual(c.states('N1', 'N2'), [0, 0]);
  });

  test('releasing both inputs at once never settles', () => {
    // Letting go of the disallowed state leaves the two gates in a perfectly
    // matched race, and nothing in the circuit decides it. Real hardware is
    // settled by tiny differences between the gates; with both sides equal
    // the honest answer is that there is no answer, so the latch oscillates
    // rather than reporting a winner.
    const c = srLatch();

    c.set({ S: 1, R: 1 }).settle();
    c.set({ S: 0, R: 0 });

    const { settled } = c.settle(30);
    assert.equal(settled, false, 'a tied race must not resolve to a definite state');

    const rows = c.trace(['N1', 'N2'], 6);
    rows.forEach(([q, qb], i) => {
      assert.equal(q, qb, `both outputs should move together at step ${i + 1}`);
    });
    assert.notDeepEqual(rows[0], rows[1], 'and they should keep changing');
  });
});

describe('feedback timing', () => {
  test('a ring of three gates oscillates once it is started', () => {
    // A ring needs something to start it. With the enable low the NAND
    // output is held high, which gives the whole ring a definite state;
    // raising the enable turns it into three inverters in a loop.
    const c = circuit({
      EN: ['IN'],
      A:  ['NAND', { 0: 'EN', 1: 'C' }],
      B:  ['NOT', { 0: 'A' }],
      C:  ['NOT', { 0: 'B' }],
    });

    c.set({ EN: 0 });
    const held = c.settle(30);
    assert.equal(held.settled, true, 'the ring should sit still while disabled');
    assert.deepEqual(c.states('A', 'B', 'C'), [1, 0, 1], 'disabled ring should be driven high');

    c.set({ EN: 1 });
    const running = c.settle(30);
    assert.equal(running.settled, false, 'a running ring must never reach a stable state');

    // Three inversions around the loop, so the pattern repeats every six steps.
    const rows = c.trace(['A', 'B', 'C'], 14);
    assert.deepEqual(rows[0], rows[6], 'period should be six steps');
    assert.deepEqual(rows[1], rows[7]);
  });

  test('an unstarted ring stays unknown', () => {
    // Nothing drives this loop, so there is no answer to give.
    const c = circuit({
      A: ['NOT', { 0: 'C' }],
      B: ['NOT', { 0: 'A' }],
      C: ['NOT', { 0: 'B' }],
    });

    c.run(20);
    assert.deepEqual(c.states('A', 'B', 'C'), ['x', 'x', 'x']);
  });
});

describe('gated D latch driven by a manual clock', () => {
  test('follows D while open and holds it while closed', () => {
    const c = gatedDLatch('IN');

    c.set({ D: 1, CLK: 1 }).settle();
    assert.deepEqual(c.states('Q', 'QB'), [1, 0], 'should load D=1 while open');

    c.set({ CLK: 0 }).settle();
    assert.deepEqual(c.states('Q', 'QB'), [1, 0], 'should hold after closing');

    c.set({ D: 0 }).settle();
    assert.deepEqual(c.states('Q', 'QB'), [1, 0], 'D must not reach Q while closed');

    c.set({ CLK: 1 }).settle();
    assert.deepEqual(c.states('Q', 'QB'), [0, 1], 'should load D=0 once open again');

    c.set({ D: 1, CLK: 0 }).settle();
    assert.deepEqual(c.states('Q', 'QB'), [0, 1], 'should hold after closing again');
  });
});

describe('the CLOCK component', () => {
  test('holds each phase for its half-period', () => {
    const c = circuit({ CLK: ['CLOCK'] });
    c.system.CLK.HalfPeriod = 4;

    const levels = c.trace(['CLK'], 24).map(([v]) => v);

    // Group the observed levels into runs of equal value. The first run is
    // short, because the clock's starting level began before tick one.
    const runs = [];
    for (const level of levels) {
      const last = runs[runs.length - 1];
      if (last && last.value === level) last.length++;
      else runs.push({ value: level, length: 1 });
    }

    const complete = runs.slice(1, -1);
    assert.ok(complete.length >= 3, 'expected several complete clock phases');
    for (const run of complete) {
      assert.equal(run.length, 4, 'each phase should last exactly HalfPeriod ticks');
    }
  });

  test('a half-period of one reproduces the old toggle-every-tick clock', () => {
    const c = circuit({ CLK: ['CLOCK'] });
    c.system.CLK.HalfPeriod = 1;

    const levels = c.trace(['CLK'], 6).map(([v]) => v);
    assert.deepEqual(levels, [1, 0, 1, 0, 1, 0]);
  });

  test('drives a gated D latch correctly at its default rate', () => {
    // The point of the whole exercise: a student wires the built-in clock to
    // a latch they built from gates, and it behaves like a latch.
    const c = gatedDLatch('CLOCK');
    c.set({ D: 1 });

    const rows = c.trace(['CLK', 'Q', 'QB'], 60);

    // A clock edge reaches this latch through three gates, CLK to G1 to G2
    // to Q-bar, so the outputs glitch for a step or two on the way. Those
    // transients are real gate-level behaviour, so the latch is only
    // required to be consistent once it has settled: four steps clear of
    // any edge.
    const ticksSinceEdge = [];
    let since = Infinity;
    rows.forEach(([clk], i) => {
      if (i > 0 && clk !== rows[i - 1][0]) since = 0;
      else since++;
      ticksSinceEdge[i] = since;
    });

    rows.forEach(([clk, q, qb], i) => {
      if (ticksSinceEdge[i] < 4) return;
      // Before the clock first opens the latch, nothing has set it, so both
      // outputs are legitimately unknown.
      if (q === 'x' || qb === 'x') return;
      assert.notEqual(q, qb, `settled latch must not have Q=Q-bar=${q} at tick ${i + 1} (clk=${clk})`);
    });

    assert.notEqual(c.state('Q'), 'x', 'the latch should be definite once the clock has opened it');

    // With D tied high the latch should load 1 and then stay there.
    const tail = rows.slice(20);
    assert.ok(
      tail.every(([, q]) => q === 1),
      'with D held high, Q should settle high and stop following the clock'
    );
  });
});
