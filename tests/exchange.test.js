// Saving a circuit out and taking it back in.
//
// A file holds the circuit that was being looked at. Saving every tab
// meant loading one circuit back brought all of them with it, each as
// another tab, so a file saved and reloaded twice left three copies of
// everything.

import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  TABS,
  TRUTHTABLE,
  addModuleInstance,
  createModule,
  createTab,
  createWire,
  customModulesUsedBy,
  deleteCustomModuleEverywhere,
  exportPayload,
  getActiveSystem,
  importPayload,
  setModuleLabel,
  switchTab,
} from '../src/sim.js';

function onlyTab(name = 'Circuit 1') {
  TABS.tabs = {
    1: {
      id: 1,
      name,
      SYSTEM: {},
      CURRENT_NODES: [],
      WIRES: {},
      nextWireId: 1,
      viewState: { zoom: 1, panX: 0, panY: 0, currentZoomIndex: 3 },
    },
  };
  TABS.activeTabId = 1;
  TABS.nextTabId = 2;
}

function clearCustomModules() {
  for (const name of Object.keys(TRUTHTABLE)) {
    if (TRUTHTABLE[name].Subsystem) deleteCustomModuleEverywhere(name);
  }
}

/** A switch feeding a gate feeding a lamp, on the active tab. */
function smallCircuit() {
  const a = addModuleInstance('IN', 60, 60);
  const g = addModuleInstance('AND', 280, 60);
  const o = addModuleInstance('OUT', 500, 60);
  createWire(a, 0, g, 0);
  createWire(g, 0, o, 0);
  return { a, g, o };
}

/** Build a custom component from whatever is on the active tab. */
function moduleFrom(name) {
  const a = addModuleInstance('IN', 60, 60);
  setModuleLabel(a, 'A');
  const g = addModuleInstance('OR', 280, 60);
  const o = addModuleInstance('OUT', 500, 60);
  setModuleLabel(o, 'Y');
  createWire(a, 0, g, 0);
  createWire(g, 0, o, 0);

  assert.ok(createModule(name, '#455a64') !== null, `${name} should have been built`);
  return name;
}

const tabCount = () => Object.keys(TABS.tabs).length;
const customCount = () => Object.values(TRUTHTABLE).filter((d) => d.Subsystem).length;

describe('a saved circuit holds the tab that was being looked at', () => {
  beforeEach(() => {
    clearCustomModules();
    onlyTab();
  });

  test('one tab, not all of them', () => {
    smallCircuit();

    const second = createTab('Another');
    switchTab(second);
    addModuleInstance('IN', 0, 0);

    const saved = exportPayload();
    assert.equal(Object.keys(saved.tabs.tabs).length, 1);
    assert.equal(Object.values(saved.tabs.tabs)[0].name, 'Another');
  });

  test('and taking it back makes one tab, not several', () => {
    smallCircuit();
    createTab('Another');

    const saved = JSON.parse(JSON.stringify(exportPayload()));
    const before = tabCount();

    importPayload(saved);
    assert.equal(tabCount(), before + 1, 'exactly one tab should arrive');
  });

  test('saving and loading twice does not leave copies piling up', () => {
    smallCircuit();
    const saved = JSON.parse(JSON.stringify(exportPayload()));

    importPayload(JSON.parse(JSON.stringify(saved)));
    importPayload(JSON.parse(JSON.stringify(saved)));

    assert.equal(tabCount(), 3, 'the original and one tab per load');
  });
});

describe('the custom components that travel with it', () => {
  beforeEach(() => {
    clearCustomModules();
    onlyTab();
  });

  test('only the ones the circuit uses', () => {
    moduleFrom('Used');
    onlyTab();
    moduleFrom('Unused');

    onlyTab();
    addModuleInstance('Used', 100, 100);

    const saved = exportPayload();
    assert.deepEqual(Object.keys(saved.customModules), ['Used']);
  });

  test('including the ones inside those', () => {
    moduleFrom('Inner');

    // A circuit built from the first component becomes the second.
    onlyTab();
    const a = addModuleInstance('IN', 60, 60);
    const inner = addModuleInstance('Inner', 260, 60);
    const o = addModuleInstance('OUT', 500, 60);
    createWire(a, 0, inner, 0);
    createWire(inner, 0, o, 0);
    assert.ok(createModule('Outer', '#7b1fa2') !== null);

    onlyTab();
    addModuleInstance('Outer', 100, 100);

    const saved = exportPayload();
    assert.deepEqual(Object.keys(saved.customModules).sort(), ['Inner', 'Outer']);
  });

  test('none at all when the circuit is only plain gates', () => {
    moduleFrom('Spare');
    onlyTab();
    smallCircuit();

    assert.deepEqual(Object.keys(exportPayload().customModules), []);
  });

  test('and what a circuit uses is worked out from the circuit', () => {
    moduleFrom('Counted');
    onlyTab();
    addModuleInstance('Counted', 0, 0);
    addModuleInstance('AND', 200, 0);

    assert.deepEqual([...customModulesUsedBy(getActiveSystem())], ['Counted']);
  });
});

describe('taking the same circuit back twice', () => {
  beforeEach(() => {
    clearCustomModules();
    onlyTab();
  });

  test('does not leave a second copy of its components', () => {
    moduleFrom('Adder');
    onlyTab();
    addModuleInstance('Adder', 100, 100);

    const saved = JSON.parse(JSON.stringify(exportPayload()));
    assert.equal(customCount(), 1);

    importPayload(JSON.parse(JSON.stringify(saved)));
    assert.equal(customCount(), 1, 'the same component should be recognised');

    importPayload(JSON.parse(JSON.stringify(saved)));
    assert.equal(customCount(), 1);
  });

  test('even when its drawing has since been redrawn', () => {
    moduleFrom('Adder');
    onlyTab();
    addModuleInstance('Adder', 100, 100);

    const saved = JSON.parse(JSON.stringify(exportPayload()));

    // What a saved file from before a change to how components are drawn
    // looks like: the same circuit, a different picture of it.
    saved.customModules.Adder.Graphic = '<svg viewBox="0 0 10 10"></svg>';
    saved.customModules.Adder.Size = { width: 10, height: 10 };

    importPayload(saved);
    assert.equal(customCount(), 1, 'a redrawn component is still the same component');
  });

  test('but a different circuit under the same name comes in beside it', () => {
    moduleFrom('Adder');
    onlyTab();
    addModuleInstance('Adder', 100, 100);

    const saved = JSON.parse(JSON.stringify(exportPayload()));
    saved.customModules.Adder.Subsystem.IN1.Label = 'something else';

    importPayload(saved);
    assert.equal(customCount(), 2, 'a different circuit is a different component');
  });
});
