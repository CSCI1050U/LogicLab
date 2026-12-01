// Branching a wire.
//
// Pulling a new wire off an existing one puts a junction on it and splits
// it in two. What must not happen is the wire changing shape: it was drawn
// where it was on purpose, and a branch taken off it is a new wire, not a
// reason for the old one to move.
//
// Left to themselves the two halves each route from scratch, and a half
// that ends on a junction is a wire with almost no room -- which is the
// shape the router used to handle by doubling back on itself.

import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  TABS,
  TRUTHTABLE,
  addModuleInstance,
  createWire,
  getActiveSystem,
  getActiveWires,
  setModuleFacing,
} from '../src/sim.js';
import {
  computeRenderedWire,
  getInputPortWorldPos,
  getOutputPortWorldPos,
} from '../src/wireRenderer.js';
import { startBranchDrag, handleWireDrop } from '../src/wireInteraction.js';

function freshTab() {
  TABS.tabs = {
    1: { id: 1, name: 'test', SYSTEM: {}, CURRENT_NODES: [], WIRES: {}, nextWireId: 1, viewState: {} },
  };
  TABS.activeTabId = 1;
}

/** The points of every wire on the canvas, keyed by wire id. */
function shapes() {
  const system = getActiveSystem();
  const result = {};

  for (const [id, wire] of Object.entries(getActiveWires())) {
    const rendered = computeRenderedWire(wire, system, TRUTHTABLE, false);
    result[id] = rendered ? rendered.points.map((p) => [Math.round(p.x), Math.round(p.y)]) : null;
  }

  return result;
}

/**
 * A run of points reduced to its shape: the corners, and nothing else.
 *
 * Repeats go, and so does any point sitting between its two neighbours on
 * the same line -- which is what a junction is. Two halves joined back
 * together then reduce to the wire they were cut from, if nothing moved.
 */
function outline(points) {
  const kept = points.filter(
    (point, i) => i === 0 || point[0] !== points[i - 1][0] || point[1] !== points[i - 1][1]
  );

  return kept.filter((point, i) => {
    if (i === 0 || i === kept.length - 1) return true;
    const before = kept[i - 1];
    const after = kept[i + 1];
    const onARow = before[1] === point[1] && point[1] === after[1];
    const onAColumn = before[0] === point[0] && point[0] === after[0];
    return !(onARow || onAColumn);
  });
}

/**
 * How far along a run of points its vertical run is, as a fraction.
 *
 * Worked out rather than guessed, because the shape of a wire out of a
 * turned port is not the shape out of a plain one, and a fraction picked
 * for one lands somewhere else on the other.
 */
function downTheVertical(points) {
  const runs = [];
  let total = 0;

  for (let i = 1; i < points.length; i++) {
    const length = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    runs.push({ length, upright: points[i][0] === points[i - 1][0] && length > 0 });
    total += length;
  }

  let travelled = 0;
  for (const run of runs) {
    if (run.upright) return (travelled + run.length / 2) / total;
    travelled += run.length;
  }

  return 0.5;
}

/** Branch a wire a fraction of the way along it, as the pointer does. */
function branch(wireId, t) {
  const state = { draggingWire: null, dragEndPoint: null };
  const event = { clientX: 0, clientY: 0 };
  const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 800 }) };

  const junction = startBranchDrag(state, wireId, t, event, canvas);
  return { junction, state };
}

/** Is every step of this run either horizontal or vertical? */
function isOrthogonal(points) {
  for (let i = 1; i < points.length; i++) {
    const level = points[i][1] === points[i - 1][1];
    const upright = points[i][0] === points[i - 1][0];
    if (!level && !upright) return false;
  }
  return true;
}

describe('branching leaves the wire it came from alone', () => {
  beforeEach(freshTab);

  test('a branch off the vertical run keeps that run straight', () => {
    // The case that showed this up: an input turned to face south, its
    // wire dropping down and then running east into a gate.
    const input = addModuleInstance('IN', 200, 100);
    setModuleFacing(input, 'south');
    const gate = addModuleInstance('AND', 420, 320);
    const wireId = createWire(input, 0, gate, 0);

    const before = shapes()[wireId];
    const verticalX = before[1][0];
    assert.equal(before[2][0], verticalX, 'its two middle points share a vertical');
    assert.equal(verticalX, before[0][0], 'a wire out of a south facing port runs straight down');

    const { junction } = branch(wireId, downTheVertical(before));
    assert.ok(junction, 'branching should make a junction');

    const after = shapes();
    const halves = Object.values(after);
    assert.equal(halves.length, 2);

    // Read end to end, the two halves are the wire that was there before.
    const joined = outline([...halves[0], ...halves[1]]);
    assert.deepEqual(joined, outline(before));

    for (const half of halves) {
      assert.ok(isOrthogonal(half), `a half runs crooked: ${JSON.stringify(half)}`);
    }
  });

  test('the junction lands on the wire, not on the nearest grid step', () => {
    const input = addModuleInstance('IN', 200, 100);
    setModuleFacing(input, 'south');
    const gate = addModuleInstance('AND', 420, 320);
    const wireId = createWire(input, 0, gate, 0);

    const before = shapes()[wireId];
    const verticalX = before[1][0];
    const { junction } = branch(wireId, downTheVertical(before));

    const halves = Object.values(shapes());
    // Both halves meet the junction, and both meet it on the vertical.
    assert.equal(halves[0][halves[0].length - 1][0], verticalX);
    assert.equal(halves[1][0][0], verticalX);
    assert.ok(getActiveSystem()[junction]);
  });

  test('a branch off a straight wire leaves both halves straight', () => {
    const input = addModuleInstance('IN', 140, 295);
    const gate = addModuleInstance('AND', 420, 300);
    const wireId = createWire(input, 0, gate, 0);

    const before = shapes()[wireId];
    assert.equal(before.length, 2, 'nearly level ports are drawn as one run');

    branch(wireId, 0.1);

    for (const half of Object.values(shapes())) {
      assert.equal(outline(half).length, 2, `a half gained a corner: ${JSON.stringify(half)}`);

      // Doubling back is what this used to do: a half with a junction at
      // one end was read as having no room, so it ran out past the
      // junction and came back to meet it. Checked step by step, because
      // the overshoot is a few units and the two ends alone cannot see it.
      for (let i = 1; i < half.length; i++) {
        assert.ok(
          half[i][0] >= half[i - 1][0],
          `a half doubles back: ${JSON.stringify(half)}`
        );
      }
    }
  });

  test('a branch off the first run leaves the vertical where it was', () => {
    const input = addModuleInstance('IN', 140, 300);
    const gate = addModuleInstance('AND', 460, 380);
    const wireId = createWire(input, 0, gate, 0);

    const before = shapes()[wireId];
    const verticalX = before[1][0];

    branch(wireId, 0.1);

    const halves = Object.values(shapes());
    const stillThere = halves.some((half) =>
      half.some((point, i) => i > 0 && point[0] === verticalX && half[i - 1][0] === verticalX)
    );
    assert.ok(stillThere, `no half runs down at x=${verticalX}: ${JSON.stringify(halves)}`);
  });

  test('the new branch is a wire of its own, going where it was dropped', () => {
    const input = addModuleInstance('IN', 200, 100);
    setModuleFacing(input, 'south');
    const gate = addModuleInstance('AND', 420, 320);
    const above = addModuleInstance('AND', 420, 140);
    const wireId = createWire(input, 0, gate, 0);

    const before = shapes()[wireId];
    const { junction, state } = branch(wireId, downTheVertical(before));
    handleWireDrop(state, above, 0);

    const after = shapes();
    assert.equal(Object.keys(after).length, 3, 'two halves and the branch');

    // The branch starts at the junction and ends at the gate above.
    const wires = Object.values(getActiveWires());
    const branchWire = wires.find((w) => w.target.moduleKey === above);
    assert.ok(branchWire, 'the branch should reach the gate it was dropped on');
    assert.equal(branchWire.source.moduleKey, junction);

    // And the wire it was taken off is still the shape it was.
    const halves = wires
      .filter((w) => w !== branchWire)
      .map((w) => after[w.id]);
    assert.deepEqual(outline([...halves[0], ...halves[1]]), outline(before));
  });
});

describe('branching a wire that steps between two columns', () => {
  beforeEach(freshTab);

  test('its shape survives a branch off the first vertical', () => {
    // Turned at both ends: down out of the input, across, and down into
    // the gate. Three runs, where a plain wire has one vertical.
    const input = addModuleInstance('IN', 200, 100);
    setModuleFacing(input, 'south');
    const gate = addModuleInstance('AND', 420, 400);
    setModuleFacing(gate, 'south');
    const wireId = createWire(input, 0, gate, 0);

    const before = shapes()[wireId];
    assert.equal(outline(before).length, 4, `expected three runs: ${JSON.stringify(before)}`);

    branch(wireId, downTheVertical(before));

    const halves = Object.values(shapes());
    assert.equal(halves.length, 2);
    assert.deepEqual(outline([...halves[0], ...halves[1]]), outline(before));

    for (const half of halves) {
      assert.ok(isOrthogonal(half), `a half runs crooked: ${JSON.stringify(half)}`);
    }
  });

  test('and a branch off the run across', () => {
    const input = addModuleInstance('IN', 200, 100);
    setModuleFacing(input, 'south');
    const gate = addModuleInstance('AND', 420, 400);
    setModuleFacing(gate, 'south');
    const wireId = createWire(input, 0, gate, 0);

    const before = shapes()[wireId];

    // Where the run across begins, plus a little, is on that run.
    const corner = outline(before)[1];
    const total = before.reduce(
      (sum, point, i) => (i === 0 ? 0 : sum + Math.hypot(point[0] - before[i - 1][0], point[1] - before[i - 1][1])),
      0
    );
    const downTo = Math.abs(corner[1] - before[0][1]);
    branch(wireId, (downTo + 10) / total);

    const halves = Object.values(shapes());
    assert.deepEqual(outline([...halves[0], ...halves[1]]), outline(before));
  });
});

describe('a wire out of a port that faces down', () => {
  beforeEach(freshTab);

  test('runs straight down and turns once', () => {
    const input = addModuleInstance('IN', 220, 100);
    setModuleFacing(input, 'south');
    const gate = addModuleInstance('AND', 460, 400);
    const wireId = createWire(input, 0, gate, 0);

    const points = outline(shapes()[wireId]);
    assert.equal(points.length, 3, `expected one corner: ${JSON.stringify(points)}`);
    assert.equal(points[0][0], points[1][0], 'the first run is the vertical');
    assert.equal(points[1][1], points[2][1], 'the second run is the horizontal');
  });

  test('a branch off that vertical runs straight across to a gate level with it', () => {
    const input = addModuleInstance('IN', 220, 100);
    setModuleFacing(input, 'south');
    const gate = addModuleInstance('AND', 460, 400);
    const wireId = createWire(input, 0, gate, 0);

    const before = shapes()[wireId];
    const { junction, state } = branch(wireId, downTheVertical(before));

    // A gate whose input port is exactly level with the junction. Moved by
    // the gap between the two ports rather than placed by eye: a few units
    // out and the wire is drawn straight anyway, which would pass this
    // test without the ports lining up at all.
    const level = addModuleInstance('AND', 460, 0);
    const system = getActiveSystem();
    const junctionY = getOutputPortWorldPos(junction, 0, system, TRUTHTABLE).y;
    const portY = getInputPortWorldPos(level, 0, system, TRUTHTABLE).y;
    system[level].Position = {
      x: system[level].Position.x,
      y: system[level].Position.y + (junctionY - portY),
    };
    handleWireDrop(state, level, 0);

    const branchWire = Object.values(getActiveWires()).find((w) => w.target.moduleKey === level);
    const run = outline(shapes()[branchWire.id]);
    assert.equal(run.length, 2, `the branch should be one run across: ${JSON.stringify(run)}`);
    assert.equal(run[0][1], run[1][1], 'and that run should be level');
  });
});
