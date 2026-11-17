// Latches and flip-flops that come ready made.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { UNKNOWN } from '../src/sim.js';
import { circuit } from './helpers.js';

/** Hold the clock low, then high, long enough for one clean rising edge. */
function clockPulse(c, ticks = 2) {
  c.set({ CLK: 0 }).run(ticks);
  c.set({ CLK: 1 }).run(ticks);
}

describe('D latch', () => {
  const latch = () => circuit({
    D: ['IN'],
    E: ['IN'],
    L: ['DLATCH', { 0: 'D', 1: 'E' }],
  });

  test('follows D while enabled and holds it while not', () => {
    const c = latch();

    c.set({ D: 1, E: 1 }).run(3);
    assert.deepEqual(c.state('L'), [1, 0], 'transparent, so Q follows D');

    c.set({ E: 0 }).run(3);
    assert.deepEqual(c.state('L'), [1, 0], 'holds after being closed');

    c.set({ D: 0 }).run(3);
    assert.deepEqual(c.state('L'), [1, 0], 'D must not reach Q while closed');

    c.set({ E: 1 }).run(3);
    assert.deepEqual(c.state('L'), [0, 1], 'follows D again once open');
  });

  test('starts with nothing stored', () => {
    const c = latch();
    c.set({ D: 1, E: 0 }).run(5);
    assert.deepEqual(c.state('L'), [UNKNOWN, UNKNOWN], 'never opened, so holds nothing');
  });
});

describe('D flip-flop', () => {
  const dff = () => circuit({
    D:   ['IN'],
    CLK: ['IN'],
    R:   ['IN'],
    F:   ['DFF', { 0: 'D', 1: 'CLK', 2: 'R' }],
  });

  test('captures D on the rising edge only', () => {
    const c = dff();

    c.set({ D: 0, CLK: 0, R: 1 }).run(3);
    assert.deepEqual(c.state('F'), [0, 1], 'reset clears it');

    c.set({ R: 0, D: 1 }).run(3);
    assert.deepEqual(c.state('F'), [0, 1], 'D alone must not change Q');

    c.set({ CLK: 1 }).run(2);
    assert.deepEqual(c.state('F'), [1, 0], 'the rising edge captures D');

    c.set({ D: 0 }).run(3);
    assert.deepEqual(c.state('F'), [1, 0], 'D changing while high is ignored');

    c.set({ CLK: 0 }).run(3);
    assert.deepEqual(c.state('F'), [1, 0], 'the falling edge is ignored too');

    c.set({ CLK: 1 }).run(2);
    assert.deepEqual(c.state('F'), [0, 1], 'the next rising edge captures the new D');
  });

  test('reset does not wait for a clock edge', () => {
    const c = dff();

    c.set({ D: 1, CLK: 0, R: 0 }).run(2);
    clockPulse(c);
    assert.deepEqual(c.state('F'), [1, 0]);

    // Clock held still: an asynchronous reset still takes effect.
    c.set({ R: 1 }).run(2);
    assert.deepEqual(c.state('F'), [0, 1], 'reset clears it with no edge');
  });

  test('has no state until something resets or clocks it', () => {
    const c = dff();
    c.set({ D: 1, CLK: 0, R: 0 }).run(5);
    assert.deepEqual(c.state('F'), [UNKNOWN, UNKNOWN]);
  });

  test('an unknown reset makes the stored value unknown', () => {
    // R is left unwired, so whether the flip-flop is being cleared is
    // unknown, and so is what it holds.
    const c = circuit({
      D:   ['IN'],
      CLK: ['IN'],
      F:   ['DFF', { 0: 'D', 1: 'CLK' }],
    });

    c.set({ D: 1, CLK: 0 }).run(2);
    clockPulse(c);
    assert.deepEqual(c.state('F'), [UNKNOWN, UNKNOWN]);
  });
});

describe('T flip-flop', () => {
  const tff = () => circuit({
    T:   ['IN'],
    CLK: ['IN'],
    R:   ['IN'],
    F:   ['TFF', { 0: 'T', 1: 'CLK', 2: 'R' }],
  });

  test('toggles on each rising edge while T is high', () => {
    const c = tff();
    c.set({ T: 0, CLK: 0, R: 1 }).run(3);
    c.set({ R: 0, T: 1 }).run(2);

    const seen = [];
    for (let i = 0; i < 4; i++) {
      clockPulse(c);
      seen.push(c.state('F')[0]);
    }

    assert.deepEqual(seen, [1, 0, 1, 0], 'Q should alternate on every edge');
  });

  test('holds while T is low', () => {
    const c = tff();
    c.set({ T: 0, CLK: 0, R: 1 }).run(3);
    c.set({ R: 0 }).run(2);

    clockPulse(c);
    clockPulse(c);
    assert.deepEqual(c.state('F'), [0, 1], 'T low means hold, edge or not');
  });
});

describe('JK flip-flop', () => {
  const jk = () => circuit({
    J:   ['IN'],
    K:   ['IN'],
    CLK: ['IN'],
    R:   ['IN'],
    F:   ['JKFF', { 0: 'J', 1: 'K', 2: 'CLK', 3: 'R' }],
  });

  const start = (c) => {
    c.set({ J: 0, K: 0, CLK: 0, R: 1 }).run(3);
    c.set({ R: 0 }).run(2);
  };

  test('holds, sets, clears and toggles', () => {
    const c = jk();
    start(c);

    c.set({ J: 1, K: 0 });
    clockPulse(c);
    assert.equal(c.state('F')[0], 1, 'J alone sets');

    c.set({ J: 0, K: 0 });
    clockPulse(c);
    assert.equal(c.state('F')[0], 1, 'both low holds');

    c.set({ J: 0, K: 1 });
    clockPulse(c);
    assert.equal(c.state('F')[0], 0, 'K alone clears');

    c.set({ J: 1, K: 1 });
    clockPulse(c);
    assert.equal(c.state('F')[0], 1, 'both high toggles');

    clockPulse(c);
    assert.equal(c.state('F')[0], 0, 'and toggles again');
  });

  test('an unknown input that cannot change the answer is tolerated', () => {
    // K is unwired, so unknown. With J low and Q already low, the result is
    // low whether K clears it or not.
    const c = circuit({
      J:   ['IN'],
      CLK: ['IN'],
      R:   ['IN'],
      F:   ['JKFF', { 0: 'J', 2: 'CLK', 3: 'R' }],
    });

    c.set({ J: 0, CLK: 0, R: 1 }).run(3);
    c.set({ R: 0 }).run(2);
    clockPulse(c);

    assert.equal(c.state('F')[0], 0, 'hold and clear agree when Q is already 0');
  });
});

describe('built from primitives', () => {
  test('two T flip-flops in series divide the clock by four', () => {
    // The first stage toggles on the clock, the second on the first stage's
    // output: a two-bit counter.
    const c = circuit({
      CLK: ['CLOCK'],
      R:   ['IN'],
      ONE: ['IN'],
      A:   ['TFF', { 0: 'ONE', 1: 'CLK', 2: 'R' }],
      B:   ['TFF', { 0: 'ONE', 1: ['A', 0], 2: 'R' }],
    });

    c.system.CLK.HalfPeriod = 3;
    c.set({ R: 1, ONE: 1 }).run(10);
    c.set({ R: 0 }).run(2);

    const rows = c.trace(['CLK', 'A', 'B'], 400);

    const risesIn = (column) => {
      let count = 0;
      for (let i = 1; i < rows.length; i++) {
        const now = Array.isArray(rows[i][column]) ? rows[i][column][0] : rows[i][column];
        const before = Array.isArray(rows[i - 1][column]) ? rows[i - 1][column][0] : rows[i - 1][column];
        if (now === 1 && before === 0) count++;
      }
      return count;
    };

    const clockRises = risesIn(0);
    const firstStage = risesIn(1);
    const secondStage = risesIn(2);

    assert.ok(clockRises >= 16, `expected plenty of clock edges, saw ${clockRises}`);
    assert.ok(firstStage >= 4 && secondStage >= 2, 'both stages should be counting');

    // Each stage halves the rate, give or take the partial cycles at the
    // ends of the window.
    const firstRatio = clockRises / firstStage;
    const secondRatio = clockRises / secondStage;

    assert.ok(
      firstRatio > 1.7 && firstRatio < 2.3,
      `first stage should halve the clock, got ${firstRatio.toFixed(2)}`
    );
    assert.ok(
      secondRatio > 3.4 && secondRatio < 4.6,
      `second stage should quarter the clock, got ${secondRatio.toFixed(2)}`
    );
  });

  test('a flip-flop keeps its own state inside a custom module', () => {
    const c = circuit({
      D:   ['IN'],
      CLK: ['IN'],
      R:   ['IN'],
      F1:  ['DFF', { 0: 'D', 1: 'CLK', 2: 'R' }],
      F2:  ['DFF', { 0: ['F1', 0], 1: 'CLK', 2: 'R' }],
    });

    c.set({ D: 1, CLK: 0, R: 1 }).run(3);
    c.set({ R: 0 }).run(2);

    clockPulse(c);
    assert.deepEqual([c.state('F1')[0], c.state('F2')[0]], [1, 0], 'one stage per edge');

    clockPulse(c);
    assert.deepEqual([c.state('F1')[0], c.state('F2')[0]], [1, 1], 'the 1 moves along');
  });
});
