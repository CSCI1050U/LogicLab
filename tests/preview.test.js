// The wire under the pointer, while it is being drawn.
//
// A preview is a promise about what will happen when the pointer is let
// go. If it is planned any differently from the wire it becomes, the wire
// jumps into a new shape on release -- which reads as the tool changing
// its mind, and makes a wire hard to aim.
//
// So these compare the two directly, as drawn: same path, to the character.

import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  TABS,
  TRUTHTABLE,
  CANVAS_VIEW,
  addModuleInstance,
  getActiveSystem,
  getActiveWires,
  setModuleFacing,
} from '../src/sim.js';
import {
  computeRenderedWire,
  getInputPortWorldPos,
  getOutputPortWorldPos,
} from '../src/wireRenderer.js';
import { getPreviewWirePath, handleWireDrop } from '../src/wireInteraction.js';
import { pathFromPoints } from '../src/routing.js';

/** The rounding the canvas draws wires with. */
const CORNER_RADIUS = 10;

function freshTab() {
  TABS.tabs = {
    1: { id: 1, name: 'test', SYSTEM: {}, CURRENT_NODES: [], WIRES: {}, nextWireId: 1, viewState: {} },
  };
  TABS.activeTabId = 1;

  // The preview is given screen coordinates. Left unzoomed and unpanned,
  // those are the circuit's own, so the two can be compared directly.
  CANVAS_VIEW.zoom = 1;
  CANVAS_VIEW.panX = 0;
  CANVAS_VIEW.panY = 0;
}

/**
 * Draw a wire from one port to another, and return what was shown on the
 * way and what was left behind.
 */
function drawWire(fromKey, fromPort, toKey, toPort) {
  const system = getActiveSystem();
  const to = getInputPortWorldPos(toKey, toPort, system, TRUTHTABLE);

  const state = {
    draggingWire: { fromKey, fromPort },
    dragEndPoint: { x: to.x, y: to.y },
  };

  const preview = getPreviewWirePath(state);
  handleWireDrop(state, toKey, toPort);

  const wire = Object.values(getActiveWires()).pop();
  const rendered = computeRenderedWire(wire, getActiveSystem(), TRUTHTABLE, false);

  return { preview, settled: pathFromPoints(rendered.points, CORNER_RADIUS) };
}

describe('the wire shown while drawing is the wire that lands', () => {
  beforeEach(freshTab);

  test('out of a port that faces south', () => {
    const input = addModuleInstance('IN', 220, 100);
    setModuleFacing(input, 'south');
    const gate = addModuleInstance('AND', 460, 400);

    const { preview, settled } = drawWire(input, 0, gate, 0);
    assert.equal(preview, settled);
    assert.ok(preview.length > 0);
  });

  test('out of a port that faces north', () => {
    const input = addModuleInstance('IN', 220, 500);
    setModuleFacing(input, 'north');
    const gate = addModuleInstance('AND', 460, 120);

    const { preview, settled } = drawWire(input, 0, gate, 0);
    assert.equal(preview, settled);
  });

  test('out of a junction, which has no facing of its own', () => {
    const input = addModuleInstance('IN', 140, 200);
    const junction = addModuleInstance('WIRE_PORT', 300, 260);
    const gate = addModuleInstance('AND', 460, 280);

    const { preview, settled } = drawWire(junction, 0, gate, 0);
    assert.equal(preview, settled);
    assert.ok(input);
  });

  test('between two plain ports, which is the ordinary case', () => {
    const input = addModuleInstance('IN', 140, 200);
    const gate = addModuleInstance('AND', 460, 280);

    const { preview, settled } = drawWire(input, 0, gate, 0);
    assert.equal(preview, settled);
  });

  test('the end being dragged is only known once it is dropped', () => {
    // A wire is previewed from the port it was started at. The other end
    // is the pointer, and what it will land on is not known until it
    // does, so a gate turned to face south -- whose input is met from
    // above -- settles into that shape on release rather than showing it
    // while the pointer is still moving.
    //
    // Written down because it is the one case where the two differ, and a
    // silent difference here is exactly what this file exists to catch.
    const input = addModuleInstance('IN', 160, 120);
    const gate = addModuleInstance('AND', 460, 360);
    setModuleFacing(gate, 'south');

    const { preview, settled } = drawWire(input, 0, gate, 0);
    assert.notEqual(preview, settled);

    // What is promised either way: the wire leaves the port it started at
    // the way that port faces.
    const from = getOutputPortWorldPos(input, 0, getActiveSystem(), TRUTHTABLE);
    assert.ok(preview.startsWith(`M ${from.x} ${from.y}`));
    assert.ok(settled.startsWith(`M ${from.x} ${from.y}`));
  });

  test('and the shape really is the one a turned port asks for', () => {
    // Guards the comparison above: two wrong shapes that matched each
    // other would pass it.
    const input = addModuleInstance('IN', 220, 100);
    setModuleFacing(input, 'south');
    const gate = addModuleInstance('AND', 460, 400);

    const from = getOutputPortWorldPos(input, 0, getActiveSystem(), TRUTHTABLE);
    const { preview } = drawWire(input, 0, gate, 0);

    // It starts at the port and runs straight down its column.
    assert.ok(
      preview.startsWith(`M ${from.x} ${from.y} L ${from.x} `),
      `the preview should set off downwards: ${preview}`
    );
  });
});
