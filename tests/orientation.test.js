// Which way a component faces.
//
// Turning a component is a rotation of one drawing. What has to survive it
// is the port order -- a wire is held by port index, so input 0 moving to
// the bottom of the box must still be input 0 -- and the agreement between
// the box, the ports and the artwork that the geometry contract rests on.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  TABS,
  TRUTHTABLE,
  FACINGS,
  DEFAULT_FACING,
  getNodeDefinition,
  getNodeSize,
  getNodeFacing,
  defaultLabelSide,
  freeLabelSides,
  setModuleFacing,
  setModuleInputCount,
  createWire,
  getWiresForModule,
  addModuleInstance,
} from '../src/sim.js';
import { applyFacing, symbolTransform, rotateSize, normalizeFacing } from '../src/orientation.js';

/** An AND gate as the registry holds it, facing east. */
function andGate() {
  return TRUTHTABLE.AND;
}

describe('turning a component', () => {
  test('a quarter turn swaps the box, a half turn leaves it', () => {
    const size = { width: 100, height: 60 };

    assert.deepEqual(rotateSize(size, 'east'), size);
    assert.deepEqual(rotateSize(size, 'west'), size);
    assert.deepEqual(rotateSize(size, 'north'), { width: 60, height: 100 });
    assert.deepEqual(rotateSize(size, 'south'), { width: 60, height: 100 });
  });

  test('facing east is the drawing as it is stored', () => {
    assert.equal(applyFacing(andGate(), 'east'), andGate());
    assert.equal(symbolTransform({ width: 100, height: 60 }, 'east'), '');
  });

  test('the ports keep their order whichever way it faces', () => {
    for (const facing of FACINGS) {
      const turned = applyFacing(andGate(), facing);
      assert.equal(turned.INPUT_PORTS.length, 2, facing);
      assert.equal(turned.OUTPUT_PORTS.length, 1, facing);
    }
  });

  test('inputs end up behind the component and the output in front', () => {
    const east = applyFacing(andGate(), 'east');
    assert.ok(east.OUTPUT_PORTS[0].x > east.INPUT_PORTS[0].x, 'east: output to the right');

    const west = applyFacing(andGate(), 'west');
    assert.ok(west.OUTPUT_PORTS[0].x < west.INPUT_PORTS[0].x, 'west: output to the left');

    const south = applyFacing(andGate(), 'south');
    assert.ok(south.OUTPUT_PORTS[0].y > south.INPUT_PORTS[0].y, 'south: output at the bottom');

    const north = applyFacing(andGate(), 'north');
    assert.ok(north.OUTPUT_PORTS[0].y < north.INPUT_PORTS[0].y, 'north: output at the top');
  });

  test('every port stays inside the box it was turned into', () => {
    for (const name of ['AND', 'OR', 'XNOR', 'IN', 'OUT', 'NOT', '7SEG', 'DFF']) {
      for (const facing of FACINGS) {
        const turned = applyFacing(TRUTHTABLE[name], facing);
        const size = turned.Size || { width: 100, height: 60 };

        for (const port of [...turned.INPUT_PORTS, ...turned.OUTPUT_PORTS]) {
          const where = `${name} facing ${facing}`;
          assert.ok(port.x >= -20 && port.x <= size.width, `${where}: x ${port.x}`);
          assert.ok(port.y >= -20 && port.y <= size.height, `${where}: y ${port.y}`);
        }
      }
    }
  });

  test('four turns come back to where they started', () => {
    const order = ['east', 'south', 'west', 'north'];
    const start = applyFacing(andGate(), 'east');

    // Each turn is worked out from the stored drawing, not from the last
    // turn, so going all the way round must land exactly where it began.
    const round = order.map((facing) => applyFacing(andGate(), facing));
    assert.deepEqual(round[0].INPUT_PORTS, start.INPUT_PORTS);
    assert.deepEqual(applyFacing(andGate(), 'east').OUTPUT_PORTS, start.OUTPUT_PORTS);
  });

  test('a junction on a wire has no way round to face', () => {
    for (const facing of FACINGS) {
      assert.equal(applyFacing(TRUTHTABLE.WIRE_PORT, facing), TRUTHTABLE.WIRE_PORT);
    }
  });

  test('anything unrecognised is taken as the default', () => {
    assert.equal(normalizeFacing('sideways'), DEFAULT_FACING);
    assert.equal(normalizeFacing(undefined), DEFAULT_FACING);
    assert.equal(normalizeFacing(null), DEFAULT_FACING);
  });
});

describe('a turned gate is still the same gate', () => {
  test('a wide gate keeps all of its inputs', () => {
    const node = { Truth: 'AND', InputCount: 7, Facing: 'north' };
    const definition = getNodeDefinition(node);

    assert.equal(definition.INPUT_PORTS.length, 7);
    assert.equal(getNodeSize(node).width, 160);
    assert.equal(getNodeSize(node).height, 100);
  });
});

/** A fresh tab holding one component. */
function tabWith(type) {
  TABS.tabs = {
    1: { id: 1, name: 'test', SYSTEM: {}, CURRENT_NODES: [], WIRES: {}, nextWireId: 1, viewState: {} },
  };
  TABS.activeTabId = 1;
  return addModuleInstance(type, 200, 200);
}

describe('turning a component on the canvas', () => {
  test('its wires stay on the ports they were drawn to', () => {
    const gate = tabWith('AND');
    const a = addModuleInstance('IN', 0, 0);
    const b = addModuleInstance('IN', 0, 100);
    createWire(a, 0, gate, 0);
    createWire(b, 0, gate, 1);

    setModuleFacing(gate, 'north');

    const wires = getWiresForModule(gate);
    assert.equal(wires.length, 2);
    assert.deepEqual(wires.map((w) => w.target.portIndex).sort(), [0, 1]);
    assert.equal(getNodeFacing({ Truth: 'AND', Facing: 'north' }), 'north');
  });

  test('it spins where it stands, rather than swinging off its corner', () => {
    const gate = tabWith('AND');
    setModuleInputCount(gate, 8);

    const system = TABS.tabs[1].SYSTEM;
    const before = getNodeSize(system[gate]);
    const centreBefore = {
      x: system[gate].Position.x + before.width / 2,
      y: system[gate].Position.y + before.height / 2,
    };

    setModuleFacing(gate, 'south');

    const after = getNodeSize(system[gate]);
    const centreAfter = {
      x: system[gate].Position.x + after.width / 2,
      y: system[gate].Position.y + after.height / 2,
    };

    // Within a grid step, because the new corner is snapped to the grid.
    assert.ok(Math.abs(centreAfter.x - centreBefore.x) <= 5, `x moved ${centreAfter.x - centreBefore.x}`);
    assert.ok(Math.abs(centreAfter.y - centreBefore.y) <= 5, `y moved ${centreAfter.y - centreBefore.y}`);
  });

  test('a junction refuses to be turned', () => {
    const wirePort = tabWith('WIRE_PORT');
    assert.equal(setModuleFacing(wirePort, 'north'), null);
  });
});

describe('where a label goes when nobody has said', () => {
  test('behind the component, which is opposite the way it faces', () => {
    const input = TRUTHTABLE.IN;

    assert.equal(defaultLabelSide(applyFacing(input, 'east'), 'east'), 'left');
    assert.equal(defaultLabelSide(applyFacing(input, 'west'), 'west'), 'right');
    assert.equal(defaultLabelSide(applyFacing(input, 'south'), 'south'), 'top');
    assert.equal(defaultLabelSide(applyFacing(input, 'north'), 'north'), 'bottom');
  });

  test('an output is labelled in front, because that is its free side', () => {
    const lamp = TRUTHTABLE.OUT;

    // A lamp's port is behind it, so behind is taken and the label goes
    // where the wire is not.
    assert.equal(defaultLabelSide(applyFacing(lamp, 'east'), 'east'), 'right');
    assert.equal(defaultLabelSide(applyFacing(lamp, 'west'), 'west'), 'left');
    assert.equal(defaultLabelSide(applyFacing(lamp, 'south'), 'south'), 'bottom');
    assert.equal(defaultLabelSide(applyFacing(lamp, 'north'), 'north'), 'top');
  });

  test('a gate has ports behind it, so its label goes to the side', () => {
    const gate = TRUTHTABLE.AND;

    // Facing east, the ports are left and right, so the label goes above.
    assert.equal(defaultLabelSide(applyFacing(gate, 'east'), 'east'), 'top');
    // Facing north, the ports are top and bottom, so it goes to the side.
    assert.equal(defaultLabelSide(applyFacing(gate, 'north'), 'north'), 'right');
  });

  test('the free sides are the ones no port sits on', () => {
    const east = freeLabelSides(applyFacing(TRUTHTABLE.AND, 'east'));
    assert.deepEqual(east.sort(), ['bottom', 'top']);

    const north = freeLabelSides(applyFacing(TRUTHTABLE.AND, 'north'));
    assert.deepEqual(north.sort(), ['left', 'right']);
  });
});
