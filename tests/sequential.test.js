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
    // The disallowed input combination. Real hardware is indeterminate when
    // released from here; this records what the engine currently does.
    const c = srLatch();
    c.set({ S: 1, R: 1 }).settle();
    assert.deepEqual(c.states('N1', 'N2'), [0, 0]);
  });
});

describe('feedback timing', () => {
  test('a three-inverter ring oscillates instead of settling', () => {
    const c = circuit({
      A: ['NOT', { 0: 'C' }],
      B: ['NOT', { 0: 'A' }],
      C: ['NOT', { 0: 'B' }],
    });

    const { settled } = c.settle(30);
    assert.equal(settled, false, 'a ring oscillator must never reach a stable state');

    // Three inverters return to the same state every six gate delays.
    const rows = c.trace(['A', 'B', 'C'], 12);
    assert.deepEqual(rows[0], rows[6], 'period should be six ticks');
    assert.deepEqual(rows[1], rows[7]);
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

    // A clock edge reaches G1 one gate delay before G2, so Q-bar glitches for
    // a single tick afterwards. That transient is real gate-level behaviour,
    // so the latch is only required to be consistent once it has settled:
    // two ticks clear of any edge.
    const ticksSinceEdge = [];
    let since = Infinity;
    rows.forEach(([clk], i) => {
      if (i > 0 && clk !== rows[i - 1][0]) since = 0;
      else since++;
      ticksSinceEdge[i] = since;
    });

    rows.forEach(([clk, q, qb], i) => {
      if (ticksSinceEdge[i] < 2) return;
      assert.notEqual(q, qb, `settled latch must not have Q=Q-bar=${q} at tick ${i + 1} (clk=${clk})`);
    });

    // With D tied high the latch should load 1 and then stay there.
    const tail = rows.slice(20);
    assert.ok(
      tail.every(([, q]) => q === 1),
      'with D held high, Q should settle high and stop following the clock'
    );
  });
});
