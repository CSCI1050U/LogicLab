// Taking a change back.
//
// Undo here is a snapshot of the whole circuit per step rather than an
// opposite for every kind of edit, so what these check is not that each
// operation reverses -- it does, by construction -- but the thing a
// snapshot cannot decide on its own: what counts as one step.

import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  TABS,
  TRUTHTABLE,
  CANVAS_VIEW,
  HISTORY,
  addModuleInstance,
  createWire,
  deleteWire,
  deleteModuleAndConnections,
  getActiveSystem,
  getActiveWires,
  loadFromLocalStorage,
  setModuleFacing,
  setModuleInputCount,
  setModuleLabel,
  updateModulePosition,
  beginUndoGroup,
  endUndoGroup,
  clearHistory,
  undo,
  redo,
  canUndo,
  canRedo,
  zoomIn,
  zoomOut,
  setPan,
} from '../src/sim.js';

// The engine only records once it is up: the circuit being loaded is not
// a change to take back.
loadFromLocalStorage();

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

  CANVAS_VIEW.zoom = 1;
  CANVAS_VIEW.panX = 0;
  CANVAS_VIEW.panY = 0;
  CANVAS_VIEW.currentZoomIndex = 3;

  clearHistory();
}

const parts = () => Object.keys(getActiveSystem()).length;
const wires = () => Object.keys(getActiveWires()).length;

describe('one change, one step', () => {
  beforeEach(freshCircuit);

  test('nothing to undo on a circuit as it was found', () => {
    assert.equal(canUndo(), false);
    assert.equal(canRedo(), false);
    assert.equal(undo(), false);
  });

  test('each edit is its own step', () => {
    const a = addModuleInstance('IN', 100, 100);
    const g = addModuleInstance('AND', 300, 100);
    createWire(a, 0, g, 0);

    assert.equal(HISTORY.undo, 3);
    assert.equal(parts(), 2);
    assert.equal(wires(), 1);

    undo();
    assert.deepEqual([parts(), wires()], [2, 0], 'the wire goes first');

    undo();
    assert.deepEqual([parts(), wires()], [1, 0]);

    undo();
    assert.deepEqual([parts(), wires()], [0, 0]);
    assert.equal(canUndo(), false);
  });

  test('and comes back', () => {
    const a = addModuleInstance('IN', 100, 100);
    const g = addModuleInstance('AND', 300, 100);
    createWire(a, 0, g, 0);

    undo();
    undo();
    undo();
    assert.equal(canRedo(), true);

    redo();
    redo();
    redo();
    assert.deepEqual([parts(), wires()], [2, 1]);
    assert.equal(canRedo(), false);
  });

  test('a new change closes off the way forward', () => {
    addModuleInstance('IN', 100, 100);
    undo();
    assert.equal(canRedo(), true);

    addModuleInstance('OUT', 400, 100);
    assert.equal(canRedo(), false, 'the undone change is no longer waiting');
    assert.equal(parts(), 1);
  });
});

describe('a gesture is one step, however many changes it reports', () => {
  beforeEach(freshCircuit);

  test('a drag of forty moves takes one press to undo', () => {
    const g = addModuleInstance('AND', 300, 100);
    const steps = HISTORY.undo;

    beginUndoGroup();
    for (let i = 0; i < 40; i++) updateModulePosition(g, 300 + i, 100 + i);
    endUndoGroup();

    assert.equal(HISTORY.undo, steps + 1);

    undo();
    assert.deepEqual(getActiveSystem()[g].Position, { x: 300, y: 100 });
  });

  test('a gesture left open does not swallow what follows', () => {
    const g = addModuleInstance('AND', 300, 100);

    beginUndoGroup();
    updateModulePosition(g, 400, 100);
    // No end: the next gesture starts anyway.
    beginUndoGroup();
    updateModulePosition(g, 500, 100);
    endUndoGroup();

    undo();
    assert.equal(getActiveSystem()[g].Position.x, 400, 'only the second gesture went');
  });

  test('undo closes any gesture still open', () => {
    const g = addModuleInstance('AND', 300, 100);

    beginUndoGroup();
    updateModulePosition(g, 400, 100);
    undo();

    addModuleInstance('IN', 0, 0);
    assert.equal(HISTORY.undo, 2, 'the next change is a step of its own');
  });
});

describe('moving the canvas is not a change to the circuit', () => {
  beforeEach(freshCircuit);

  test('zooming and panning leave nothing to undo', () => {
    addModuleInstance('IN', 100, 100);
    const steps = HISTORY.undo;

    zoomIn();
    zoomOut();
    setPan(50, 50);

    assert.equal(HISTORY.undo, steps);
  });

  test('and undo leaves the canvas where it is', () => {
    addModuleInstance('IN', 100, 100);
    zoomIn();

    const looking = { zoom: CANVAS_VIEW.zoom, panX: CANVAS_VIEW.panX, panY: CANVAS_VIEW.panY };
    undo();

    assert.deepEqual(
      { zoom: CANVAS_VIEW.zoom, panX: CANVAS_VIEW.panX, panY: CANVAS_VIEW.panY },
      looking
    );
  });
});

describe('what undo has to be able to put back', () => {
  beforeEach(freshCircuit);

  test('a deleted component, and the wires that went with it', () => {
    const a = addModuleInstance('IN', 100, 100);
    const g = addModuleInstance('AND', 300, 100);
    const o = addModuleInstance('OUT', 500, 100);
    createWire(a, 0, g, 0);
    createWire(g, 0, o, 0);

    deleteModuleAndConnections(g);
    assert.deepEqual([parts(), wires()], [2, 0]);

    undo();
    assert.deepEqual([parts(), wires()], [3, 2]);
    assert.ok(getActiveSystem()[g], 'the component is back');
  });

  test('a cut wire', () => {
    const a = addModuleInstance('IN', 100, 100);
    const g = addModuleInstance('AND', 300, 100);
    const id = createWire(a, 0, g, 0);

    deleteWire(id);
    assert.equal(wires(), 0);

    undo();
    assert.equal(wires(), 1);
  });

  test('a gate that was given more inputs', () => {
    const g = addModuleInstance('AND', 300, 100);
    setModuleInputCount(g, 7);

    undo();
    assert.equal(getActiveSystem()[g].InputCount ?? 2, 2);
  });

  test('the wires a gate lost when it was given fewer', () => {
    const g = addModuleInstance('AND', 300, 100);
    setModuleInputCount(g, 4);

    const feeds = [];
    for (let port = 0; port < 4; port++) {
      const source = addModuleInstance('IN', 0, port * 40);
      feeds.push(createWire(source, 0, g, port));
    }
    assert.equal(wires(), 4);

    setModuleInputCount(g, 1);
    assert.equal(wires(), 1);

    undo();
    assert.equal(wires(), 4, 'the cut wires come back with the ports');
  });

  test('which way a component was facing', () => {
    const g = addModuleInstance('AND', 300, 100);
    setModuleFacing(g, 'south');

    undo();
    assert.equal(getActiveSystem()[g].Facing ?? 'east', 'east');
  });

  test('a label', () => {
    const g = addModuleInstance('AND', 300, 100);
    setModuleLabel(g, 'carry out');

    undo();
    assert.equal(getActiveSystem()[g].Label, '');
  });
});

describe('the history has a bottom', () => {
  beforeEach(freshCircuit);

  test('it keeps the recent past, not all of it', () => {
    for (let i = 0; i < 80; i++) addModuleInstance('IN', i * 10, 0);

    assert.ok(HISTORY.undo <= 60, `kept ${HISTORY.undo} steps`);
    assert.ok(HISTORY.undo >= 50, `kept only ${HISTORY.undo} steps`);

    // What it does keep still works.
    const before = parts();
    undo();
    assert.equal(parts(), before - 1);
  });

  test('clearing it leaves the circuit alone', () => {
    addModuleInstance('IN', 100, 100);
    const before = parts();

    clearHistory();

    assert.equal(canUndo(), false);
    assert.equal(canRedo(), false);
    assert.equal(parts(), before);
    assert.ok(TRUTHTABLE.AND, 'the registry is untouched');
  });
});
