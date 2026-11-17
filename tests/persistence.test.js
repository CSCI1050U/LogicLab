// Per-node settings must survive a save and reload, otherwise a student's
// clock rate quietly resets every time they reopen the page.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  TABS,
  saveToLocalStorage,
  loadFromLocalStorage,
  getActiveSystem,
  CLOCK_DEFAULT_HALF_PERIOD,
} from '../src/sim.js';
import { circuit } from './helpers.js';

describe('saving and reloading', () => {
  test('a clock keeps its step count', () => {
    const c = circuit({
      CLK: ['CLOCK'],
      O:   ['OUT', { 0: 'CLK' }],
    });

    c.system.CLK.HalfPeriod = 12;
    saveToLocalStorage();

    // Wipe the in-memory state, as a page reload would.
    TABS.tabs = {};
    TABS.activeTabId = null;

    const loaded = loadFromLocalStorage();
    assert.equal(loaded, true, 'should load saved data back');

    const system = getActiveSystem();
    const clock = Object.values(system).find((n) => n.Truth === 'CLOCK');

    assert.ok(clock, 'the reloaded circuit should still contain a clock');
    assert.equal(clock.HalfPeriod, 12, 'the clock should keep its step count');
  });

  test('a clock saved before this feature existed falls back to the default', () => {
    // Circuits exported by older versions have no HalfPeriod field at all.
    const c = circuit({ CLK: ['CLOCK'] });
    delete c.system.CLK.HalfPeriod;

    c.run(CLOCK_DEFAULT_HALF_PERIOD);
    assert.equal(c.state('CLK'), 1, 'should toggle after the default number of steps');

    c.run(CLOCK_DEFAULT_HALF_PERIOD);
    assert.equal(c.state('CLK'), 0, 'and toggle back after the same number again');
  });
});
