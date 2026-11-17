// A master-slave D flip-flop built from NAND gates, driven by the built-in
// clock. This is the circuit a student builds after latches, and it is the
// deepest feedback path the default clock rate has to clear.
//
// Master is transparent while CLK is low, slave while CLK is high, so the
// whole flip-flop captures D on the rising edge.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { circuit } from './helpers.js';

const masterSlaveDFF = (dSource) => circuit({
  D:    ['IN'],
  CLK:  ['CLOCK'],
  NCLK: ['NOT', { 0: 'CLK' }],

  // Master: gated D latch, open while CLK is low.
  M1:  ['NAND', { 0: dSource ? dSource : 'D', 1: 'NCLK' }],
  M2:  ['NAND', { 0: 'M1',  1: 'NCLK' }],
  QM:  ['NAND', { 0: 'M1',  1: 'QMB' }],
  QMB: ['NAND', { 0: 'M2',  1: 'QM'  }],

  // Slave: gated D latch, open while CLK is high.
  S1: ['NAND', { 0: 'QM', 1: 'CLK' }],
  S2: ['NAND', { 0: 'S1', 1: 'CLK' }],
  Q:  ['NAND', { 0: 'S1', 1: 'QB'  }],
  QB: ['NAND', { 0: 'S2', 1: 'Q'   }],
});

/** Indices of the ticks where the clock rises. */
function risingEdges(rows, clkIndex = 0) {
  const edges = [];
  rows.forEach((row, i) => {
    if (i > 0 && row[clkIndex] === 1 && rows[i - 1][clkIndex] === 0) edges.push(i);
  });
  return edges;
}

describe('master-slave D flip-flop', () => {
  test('captures D and holds it', () => {
    const c = masterSlaveDFF();

    c.set({ D: 1 }).run(40);
    assert.equal(c.state('Q'), 1, 'should capture D=1');

    c.set({ D: 0 }).run(40);
    assert.equal(c.state('Q'), 0, 'should capture D=0');
  });

  test('outputs stay complementary once settled', () => {
    const c = masterSlaveDFF();
    c.set({ D: 1 });

    const rows = c.trace(['CLK', 'Q', 'QB'], 80);

    // Allow the output latch a few gate delays to resolve after each edge.
    let since = Infinity;
    rows.forEach(([clk, q, qb], i) => {
      if (i > 0 && clk !== rows[i - 1][0]) since = 0;
      else since++;
      if (since < 4) return;
      assert.notEqual(q, qb, `Q=Q-bar=${q} at tick ${i + 1}, well after a clock edge`);
    });
  });

  test('ignores D between rising edges', () => {
    const c = masterSlaveDFF();

    // Settle with D low, then find where the clock rises.
    c.set({ D: 0 }).run(40);
    assert.equal(c.state('Q'), 0);

    const rows = c.trace(['CLK', 'Q'], 40);
    const edges = risingEdges(rows);
    assert.ok(edges.length >= 2, 'expected at least two rising edges in the window');

    // Raise D just after a rising edge; Q must wait for the next one.
    const c2 = masterSlaveDFF();
    c2.set({ D: 0 }).run(40);

    // Step to just past a rising edge.
    let guard = 0;
    while (!(c2.state('CLK') === 1) && guard++ < 100) c2.run(1);
    c2.run(2);

    c2.set({ D: 1 });
    const before = c2.state('Q');
    c2.run(4);
    assert.equal(c2.state('Q'), before, 'Q must not follow D while the clock is already high');
  });

  test('wired as a toggle, it divides the clock by two', () => {
    // Feeding Q-bar back to D makes a T flip-flop: the counter building block.
    const c = masterSlaveDFF('QB');

    const rows = c.trace(['CLK', 'Q'], 200);
    const clkEdges = risingEdges(rows, 0);
    const qEdges = risingEdges(rows, 1);

    assert.ok(clkEdges.length >= 6, 'expected several clock cycles');
    assert.ok(qEdges.length >= 2, 'Q should be toggling');

    // Q should rise once per two clock rises, give or take the partial
    // cycles at each end of the window.
    const ratio = clkEdges.length / qEdges.length;
    assert.ok(
      ratio > 1.6 && ratio < 2.4,
      `Q should rise once per two clock rises, got ratio ${ratio.toFixed(2)}`
    );
  });
});
