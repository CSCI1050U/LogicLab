// What a component someone built looks like.
//
// The same box as the ready-made components: a rectangle, its name across
// the top, and every pin named. The pin names are the labels on the
// switches and lamps inside it, so the box says what its pins are for
// rather than leaving them to be counted.

import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  TABS,
  TRUTHTABLE,
  addModuleInstance,
  createModule,
  createWire,
  deleteCustomModuleEverywhere,
  getModuleSize,
  setModuleLabel,
  updateCustomModule,
} from '../src/sim.js';

function freshCircuit() {
  TABS.tabs = {
    1: {
      id: 1,
      name: 'test',
      SYSTEM: {},
      CURRENT_NODES: [],
      WIRES: {},
      nextWireId: 1,
      viewState: { zoom: 1, panX: 0, panY: 0, currentZoomIndex: 3 },
    },
  };
  TABS.activeTabId = 1;
}

/**
 * Build a component from a circuit whose switches and lamps are named.
 * A null name leaves that one unlabelled.
 */
function buildModule(name, { inputs, outputs, colour = '#455a64' }) {
  // A name can only be used once, and these build the same ones over.
  if (TRUTHTABLE[name]) deleteCustomModuleEverywhere(name);
  freshCircuit();

  const gate = addModuleInstance('OR', 280, 80);
  const sources = inputs.map((label, i) => {
    const key = addModuleInstance('IN', 60, 60 + i * 80);
    if (label) setModuleLabel(key, label);
    createWire(key, 0, gate, Math.min(i, 1));
    return key;
  });

  outputs.forEach((label, i) => {
    const key = addModuleInstance('OUT', 520, 60 + i * 80);
    if (label) setModuleLabel(key, label);
    createWire(gate, 0, key, 0);
  });

  assert.ok(sources.length > 0);
  assert.ok(createModule(name, colour) !== null, `${name} should have been built`);

  return TRUTHTABLE[name];
}

/** The text of every pin label in a piece of artwork, in order. */
function pinNames(graphic) {
  return [...graphic.matchAll(/class="gate-pin-label">([^<]*)</g)].map((m) => m[1]);
}

function moduleName(graphic) {
  return /class="gate-name">([^<]*)</.exec(graphic)?.[1] ?? null;
}

describe('a component someone built is drawn as a box', () => {
  test('a rectangle, not a shape of its own', () => {
    const made = buildModule('Half Adder', { inputs: ['A', 'B'], outputs: ['Sum', 'Carry'] });

    assert.match(made.Graphic, /<rect[^>]*class="gate-body"|<rect class="gate-body"/);
    assert.ok(!made.Graphic.includes('<path class="gate-body"'), 'no shape of its own');
  });

  test('with its name written across the top', () => {
    const made = buildModule('Half Adder', { inputs: ['A'], outputs: ['Sum'] });
    assert.equal(moduleName(made.Graphic), 'Half Adder');
  });

  test('bigger than a plain gate, so there is room to write on it', () => {
    const made = buildModule('Half Adder', { inputs: ['A', 'B'], outputs: ['Sum'] });
    const size = getModuleSize(made);

    assert.ok(size.width >= 140, `only ${size.width} wide`);
    assert.ok(size.height >= 80, `only ${size.height} tall`);
  });

  test('and wide enough for a long name', () => {
    const short = getModuleSize(buildModule('Add', { inputs: ['A'], outputs: ['S'] }));
    const long = getModuleSize(buildModule('Ripple Carry Adder Stage', { inputs: ['A'], outputs: ['S'] }));

    assert.ok(long.width > short.width, `${long.width} is no wider than ${short.width}`);
  });

  test('keeping the colour it was given', () => {
    const made = buildModule('Tinted', { inputs: ['A'], outputs: ['S'], colour: '#7b1fa2' });
    assert.match(made.Graphic, /style="fill:[^"]*;stroke:#7b1fa2"/);
  });

  test('and the geometry contract every component keeps', () => {
    const made = buildModule('Half Adder', { inputs: ['A', 'B'], outputs: ['Sum', 'Carry'] });
    const size = getModuleSize(made);

    const viewBox = /viewBox="([^"]+)"/.exec(made.Graphic)[1].trim().split(/\s+/).map(Number);
    assert.equal(viewBox[2], size.width);
    assert.equal(viewBox[3], size.height);

    for (const port of [...made.INPUT_PORTS, ...made.OUTPUT_PORTS]) {
      assert.ok(port.x >= -20 && port.x <= size.width, `port x ${port.x}`);
      assert.ok(port.y >= 0 && port.y <= size.height, `port y ${port.y}`);
    }
  });
});

describe('its pins are named after what they were in the circuit', () => {
  test('the labels on the switches and lamps inside it', () => {
    const made = buildModule('Half Adder', { inputs: ['A', 'B'], outputs: ['Sum', 'Carry'] });
    const names = pinNames(made.Graphic);

    assert.ok(names.includes('A'), names.join(','));
    assert.ok(names.includes('B'), names.join(','));
    assert.ok(names.includes('Sum'), names.join(','));
    assert.ok(names.includes('Carry'), names.join(','));
  });

  test('one pin for every port, in port order', () => {
    const made = buildModule('Three In', { inputs: ['Enable', 'Data', 'Clear'], outputs: ['Out'] });

    assert.equal(made.INPUT_PORTS.length, 3);
    assert.equal(made.OUTPUT_PORTS.length, 1);
    assert.equal(pinNames(made.Graphic).length, 4);
  });

  test('an unnamed one falls back to what it is called inside', () => {
    const made = buildModule('Plain', { inputs: [null, null], outputs: [null] });
    const names = pinNames(made.Graphic);

    assert.ok(names.every((n) => /^(IN|OUT)\d+$/.test(n)), names.join(','));
    assert.equal(names.length, 3);
  });

  test('a name long enough to need the room gets it', () => {
    const narrow = getModuleSize(buildModule('Same', { inputs: ['A'], outputs: ['S'] }));
    const wide = getModuleSize(
      buildModule('Same', { inputs: ['Carry In From The Stage Below'], outputs: ['S'] })
    );

    assert.ok(wide.width > narrow.width, `${wide.width} is no wider than ${narrow.width}`);
  });
});

describe('it is redrawn when it changes', () => {
  beforeEach(() => {
    for (const name of Object.keys(TRUTHTABLE)) {
      if (TRUTHTABLE[name].Subsystem) deleteCustomModuleEverywhere(name);
    }
  });

  test('renaming it rewrites the name on the box', () => {
    buildModule('Before', { inputs: ['A'], outputs: ['S'] });

    assert.equal(updateCustomModule('Before', 'After', '#455a64').success, true);
    assert.equal(moduleName(TRUTHTABLE.After.Graphic), 'After');
    assert.ok(pinNames(TRUTHTABLE.After.Graphic).includes('A'), 'the pins keep their names');
  });

  test('recolouring it keeps the pins', () => {
    buildModule('Tinted', { inputs: ['A', 'B'], outputs: ['S'] });

    updateCustomModule('Tinted', 'Tinted', '#2e7d32');
    assert.match(TRUTHTABLE.Tinted.Graphic, /stroke:#2e7d32/);
    assert.deepEqual(pinNames(TRUTHTABLE.Tinted.Graphic), ['A', 'B', 'S']);
  });
});
