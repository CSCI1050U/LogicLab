// Gates with more than two inputs.
//
// A gate's input count belongs to the placed gate, not to the type, so two
// AND gates on the same canvas can have different numbers of inputs. These
// check both halves of that: what such a gate computes, and what happens to
// the wires already on it when its count changes.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { circuit } from './helpers.js';
import {
  TRUTHTABLE,
  TABS,
  UNKNOWN,
  MODULE_DEFAULT_SIZE,
  getNodeDefinition,
  getNodeInputCount,
  setModuleInputCount,
  createWire,
  getActiveWires,
  getWiresForModule,
  addModuleInstance,
  MIN_INPUT_COUNT,
  MAX_INPUT_COUNT,
} from '../src/sim.js';
import { buildGateVisuals, SCALABLE_GATES } from '../src/gates.js';

const GATE_NAMES = Object.keys(SCALABLE_GATES);

/** Build one gate fed by `bits.length` switches, and read its output. */
function gateWith(name, bits) {
  const spec = {};
  const sources = {};

  bits.forEach((_, i) => {
    spec[`I${i}`] = ['IN'];
    sources[i] = `I${i}`;
  });

  spec.G = [name, sources, { inputs: bits.length }];

  const c = circuit(spec);
  bits.forEach((bit, i) => {
    if (bit !== UNKNOWN) c.set({ [`I${i}`]: bit });
  });

  // An unknown input is one with nothing driving it, so its switch is cut
  // loose rather than set to a value.
  bits.forEach((bit, i) => {
    if (bit !== UNKNOWN) return;
    const gate = c.system.G;
    gate.Inputs = gate.Inputs.filter((conn) => conn.toPort !== i);
  });

  c.settle();
  return c.state('G');
}

describe('a gate computes over however many inputs it has', () => {
  test('AND is high only when every input is high', () => {
    assert.equal(gateWith('AND', [1, 1, 1, 1, 1]), 1);
    assert.equal(gateWith('AND', [1, 1, 0, 1, 1]), 0);
    assert.equal(gateWith('AND', [1, 1, 1]), 1);
  });

  test('OR is high when any input is high', () => {
    assert.equal(gateWith('OR', [0, 0, 0, 0, 0]), 0);
    assert.equal(gateWith('OR', [0, 0, 1, 0, 0]), 1);
  });

  test('NAND and NOR are the inverses of their gates', () => {
    assert.equal(gateWith('NAND', [1, 1, 1, 1]), 0);
    assert.equal(gateWith('NAND', [1, 0, 1, 1]), 1);
    assert.equal(gateWith('NOR', [0, 0, 0, 0]), 1);
    assert.equal(gateWith('NOR', [0, 1, 0, 0]), 0);
  });

  test('XOR counts how many inputs are high, not whether one is', () => {
    assert.equal(gateWith('XOR', [1, 1, 1]), 1);
    assert.equal(gateWith('XOR', [1, 1, 0]), 0);
    assert.equal(gateWith('XOR', [1, 0, 0]), 1);
    assert.equal(gateWith('XOR', [1, 1, 1, 1]), 0);
    assert.equal(gateWith('XNOR', [1, 1, 1]), 0);
  });

  test('a gate with one input passes its signal through', () => {
    assert.equal(gateWith('AND', [1]), 1);
    assert.equal(gateWith('OR', [0]), 0);
    assert.equal(gateWith('NAND', [1]), 0);
  });
});

describe('an unknown input only makes the answer unknown when it matters', () => {
  test('one low input is enough to make a wide AND low', () => {
    assert.equal(gateWith('AND', [UNKNOWN, UNKNOWN, 0, UNKNOWN]), 0);
  });

  test('a wide AND with nothing low is unknown', () => {
    assert.equal(gateWith('AND', [1, 1, UNKNOWN, 1]), UNKNOWN);
  });

  test('one high input is enough to make a wide OR high', () => {
    assert.equal(gateWith('OR', [UNKNOWN, 1, UNKNOWN]), 1);
  });

  test('every input matters to XOR, so one unknown is enough', () => {
    assert.equal(gateWith('XOR', [1, 0, UNKNOWN]), UNKNOWN);
  });
});

describe('generated artwork keeps the geometry contract', () => {
  for (const name of GATE_NAMES) {
    test(`${name} at every input count`, () => {
      for (let count = MIN_INPUT_COUNT; count <= MAX_INPUT_COUNT; count += 1) {
        const visuals = buildGateVisuals(name, count);
        const where = `${name} with ${count} inputs`;

        const match = /viewBox="([^"]+)"/.exec(visuals.graphic);
        assert.ok(match, `${where} has no readable viewBox`);

        const [, , width, height] = match[1].trim().split(/[\s,]+/).map(Number);
        assert.equal(width, visuals.size.width, `${where}: viewBox width`);
        assert.equal(height, visuals.size.height, `${where}: viewBox height`);

        assert.equal(visuals.inputPorts.length, count, `${where}: input port count`);
        assert.equal(visuals.outputPorts.length, 1, `${where}: output port count`);

        for (const port of [...visuals.inputPorts, ...visuals.outputPorts]) {
          assert.ok(
            port.x >= -20 && port.x <= visuals.size.width,
            `${where}: port x ${port.x} is outside the box`
          );
          assert.ok(
            port.y >= 0 && port.y <= visuals.size.height,
            `${where}: port y ${port.y} is outside the box`
          );
        }
      }
    });
  }

  test('the default is the two-input gate the palette shows', () => {
    for (const name of GATE_NAMES) {
      assert.equal(TRUTHTABLE[name].INPUT_PORTS.length, 2, name);
      assert.deepEqual(TRUTHTABLE[name].Size, MODULE_DEFAULT_SIZE, name);
    }
  });
});

describe('growing a gate keeps input 0 where it was', () => {
  test('only the output moves', () => {
    const two = buildGateVisuals('AND', 2);
    const six = buildGateVisuals('AND', 6);

    assert.deepEqual(six.inputPorts[0], two.inputPorts[0]);
    assert.deepEqual(six.inputPorts[1], two.inputPorts[1]);
    assert.ok(six.outputPorts[0].y > two.outputPorts[0].y);
    assert.equal(six.size.width, two.size.width);
    assert.ok(six.size.height > two.size.height);
  });
});

/** A fresh tab holding one gate fed by switches on each of its ports. */
function wiredGate(name, inputCount) {
  TABS.tabs = {
    1: { id: 1, name: 'test', SYSTEM: {}, CURRENT_NODES: [], WIRES: {}, nextWireId: 1, viewState: {} },
  };
  TABS.activeTabId = 1;

  const gate = addModuleInstance(name, 0, 0);
  setModuleInputCount(gate, inputCount);

  for (let port = 0; port < inputCount; port += 1) {
    const source = addModuleInstance('IN', -100, port * 30);
    createWire(source, 0, gate, port);
  }

  return gate;
}

describe('changing a gate that is already wired', () => {
  test('growing keeps every wire', () => {
    const gate = wiredGate('AND', 3);
    const result = setModuleInputCount(gate, 7);

    assert.equal(result.removedWires, 0);
    assert.equal(getWiresForModule(gate).length, 3);
    assert.equal(getNodeInputCount({ Truth: 'AND', InputCount: 7 }), 7);
  });

  test('shrinking cuts the wires into the ports that go, and says how many', () => {
    const gate = wiredGate('AND', 6);
    const result = setModuleInputCount(gate, 2);

    assert.equal(result.count, 2);
    assert.equal(result.removedWires, 4);

    const left = getWiresForModule(gate);
    assert.equal(left.length, 2);
    assert.deepEqual(left.map((w) => w.target.portIndex).sort(), [0, 1]);
  });

  test('the surviving wires keep the ports they were on', () => {
    const gate = wiredGate('OR', 4);
    const before = getWiresForModule(gate)
      .filter((w) => w.target.portIndex < 2)
      .map((w) => [w.id, w.source.moduleKey, w.target.portIndex]);

    setModuleInputCount(gate, 2);

    const after = getWiresForModule(gate).map((w) => [w.id, w.source.moduleKey, w.target.portIndex]);
    assert.deepEqual(after.sort(), before.sort());
  });

  test('a count outside the range is brought back into it', () => {
    const gate = wiredGate('AND', 2);

    assert.equal(setModuleInputCount(gate, 99).count, MAX_INPUT_COUNT);
    assert.equal(setModuleInputCount(gate, 0).count, MIN_INPUT_COUNT);
    assert.equal(setModuleInputCount(gate, 'nonsense').count, 2);
  });

  test('components that are not gates refuse to change', () => {
    const gate = wiredGate('AND', 2);
    const display = addModuleInstance('7SEG', 200, 0);

    assert.equal(setModuleInputCount(display, 6), null);
    assert.equal(getNodeDefinition({ Truth: '7SEG', InputCount: 6 }).INPUT_PORTS.length, 4);
    assert.ok(gate);
  });

  test('no wires are left pointing at a port that is gone', () => {
    const gate = wiredGate('NAND', 9);
    setModuleInputCount(gate, 3);

    const ports = getNodeDefinition({ Truth: 'NAND', InputCount: 3 }).INPUT_PORTS.length;
    for (const wire of Object.values(getActiveWires())) {
      if (wire.target.moduleKey !== gate) continue;
      assert.ok(wire.target.portIndex < ports, `wire on missing port ${wire.target.portIndex}`);
    }
  });
});
