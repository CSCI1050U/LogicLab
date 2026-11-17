// A module must behave like the circuit it was built from.
//
// This is the idea the whole tool is organised around: build a latch from
// gates, save it, and reuse it. If saving it changes how it behaves, the
// circuits students build out of their own modules stop matching the
// circuits they built them from.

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

/** How many steps pass before `read` returns something different. */
function stepsUntilChange(handle, read, trigger, limit = 30) {
  const before = JSON.stringify(read());
  trigger();
  for (let i = 1; i <= limit; i++) {
    handle.run(1);
    if (JSON.stringify(read()) !== before) return i;
  }
  return null;
}

describe('a module has the delay of its contents', () => {
  test('a chain of inverters takes the same number of steps either way', () => {
    const chain = (n) => {
      const spec = { A: ['IN'] };
      for (let i = 1; i <= n; i++) {
        spec[`N${i}`] = ['NOT', { 0: i === 1 ? 'A' : `N${i - 1}` }];
      }
      return spec;
    };

    for (const depth of [1, 2, 3, 4]) {
      // Both versions end in an OUT node, so the two paths contain the same
      // number of components. Without it the module version would carry an
      // extra boundary node and look one step slower for that reason alone.
      const inline = circuit({ ...chain(depth), O: ['OUT', { 0: `N${depth}` }] });
      inline.set({ A: 0 });
      inline.settle();
      const inlineSteps = stepsUntilChange(
        inline,
        () => inline.state('O'),
        () => inline.set({ A: 1 })
      );

      register('CHAIN', { ...chain(depth), O: ['OUT', { 0: `N${depth}` }] }, {
        inputs: ['A'],
        outputs: ['O'],
      });

      const wrapped = circuit({ A: ['IN'], M: ['CHAIN', { 0: 'A' }] });
      wrapped.set({ A: 0 });
      wrapped.settle();
      const moduleSteps = stepsUntilChange(
        wrapped,
        () => wrapped.state('M'),
        () => wrapped.set({ A: 1 })
      );

      undefineModule(registered.pop());

      assert.ok(inlineSteps !== null, `inline chain of ${depth} never responded`);
      assert.equal(
        moduleSteps,
        inlineSteps,
        `a ${depth}-deep chain should take ${inlineSteps} steps as a module too, not ${moduleSteps}`
      );
    }
  });
});

describe('a module does not depend on the order its gates were stored in', () => {
  test('an SR latch released from the disallowed state agrees either way', () => {
    const gates = {
      S:  ['IN'],
      R:  ['IN'],
      N1: ['NOR', { 0: 'R', 1: 'N2' }],
      N2: ['NOR', { 0: 'S', 1: 'N1' }],
      Q:  ['OUT', { 0: 'N1' }],
      QB: ['OUT', { 0: 'N2' }],
    };

    const results = [];

    for (const order of [
      ['S', 'R', 'N1', 'N2', 'Q', 'QB'],
      ['S', 'R', 'N2', 'N1', 'Q', 'QB'],
      ['QB', 'Q', 'N2', 'N1', 'R', 'S'],
    ]) {
      const ordered = {};
      for (const key of order) ordered[key] = gates[key];

      register('LATCH', ordered, { inputs: ['S', 'R'], outputs: ['Q', 'QB'] });

      const c = circuit({
        S: ['IN'],
        R: ['IN'],
        M: ['LATCH', { 0: 'S', 1: 'R' }],
      });

      c.set({ S: 1, R: 1 }).run(12);
      c.set({ S: 0, R: 0 }).run(12);

      results.push(JSON.stringify(c.state('M')));
      undefineModule(registered.pop());
    }

    assert.equal(
      new Set(results).size,
      1,
      `the same latch gave different answers depending on gate order: ${results.join(' vs ')}`
    );
  });
});

describe('a module holds state like the circuit it came from', () => {
  test('a latch module and the inline latch agree step for step', () => {
    const gates = {
      S:  ['IN'],
      R:  ['IN'],
      N1: ['NOR', { 0: 'R', 1: 'N2' }],
      N2: ['NOR', { 0: 'S', 1: 'N1' }],
    };

    register('LATCH', {
      ...gates,
      Q:  ['OUT', { 0: 'N1' }],
      QB: ['OUT', { 0: 'N2' }],
    }, { inputs: ['S', 'R'], outputs: ['Q', 'QB'] });

    const sequence = [
      [0, 1, 'reset'],
      [0, 0, 'hold after reset'],
      [1, 0, 'set'],
      [0, 0, 'hold after set'],
    ];

    // circuit() replaces the active circuit, so the two cannot be stepped
    // side by side. Each is run on its own and the results compared after.
    const inline = circuit(gates);
    const inlineResults = sequence.map(([s, r]) => {
      inline.set({ S: s, R: r }).settle();
      return JSON.stringify(inline.states('N1', 'N2'));
    });

    const wrapped = circuit({
      S: ['IN'],
      R: ['IN'],
      M: ['LATCH', { 0: 'S', 1: 'R' }],
    });
    const moduleResults = sequence.map(([s, r]) => {
      wrapped.set({ S: s, R: r }).settle();
      return JSON.stringify(wrapped.state('M'));
    });

    sequence.forEach(([, , label], i) => {
      assert.equal(
        moduleResults[i],
        inlineResults[i],
        `module and inline latch disagree after ${label}`
      );
    });
  });

  test('a module instance starts unknown, not at whatever was saved', () => {
    // The sub-circuit is stored with its gates already settled. A new
    // instance must not inherit those stale values.
    register('LATCH', {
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
      M: ['LATCH', { 0: 'S', 1: 'R' }],
    });

    c.set({ S: 0, R: 0 }).run(20);
    assert.deepEqual(
      c.state('M'),
      ['x', 'x'],
      'a latch nobody has set has no state, inside a module as much as outside'
    );
  });
});
