// The circuit as a picture, on its own.
//
// The promise an exported file makes is that it stands alone: dropped into
// a slide, a document or a printer, it looks like the circuit did. So what
// these check is mostly what is *not* in it -- no stylesheet, no custom
// properties, nothing that only means something inside the app.

import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  TABS,
  CANVAS_VIEW,
  addModuleInstance,
  createWire,
  exportFileName,
  getActiveSystem,
  setModuleFacing,
  setModuleInputCount,
  setModuleLabel,
  updateCurrentNodes,
  simulate,
  PORT_DOT_RADIUS,
} from '../src/sim.js';
import { circuitToSvg } from '../src/svgExport.js';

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
}

/** A switch feeding a gate feeding a lamp. */
function smallCircuit() {
  const a = addModuleInstance('IN', 100, 100);
  const g = addModuleInstance('AND', 300, 100);
  const o = addModuleInstance('OUT', 500, 100);
  createWire(a, 0, g, 0);
  createWire(g, 0, o, 0);
  return { a, g, o };
}

function viewBoxOf(svg) {
  const match = /viewBox="([^"]+)"/.exec(svg);
  const [x, y, width, height] = match[1].split(/\s+/).map(Number);
  return { x, y, width, height };
}

describe('an exported picture stands on its own', () => {
  beforeEach(freshCircuit);

  test('it is one svg document', () => {
    smallCircuit();
    const svg = circuitToSvg();

    assert.ok(svg.startsWith('<svg '), svg.slice(0, 40));
    assert.ok(svg.trimEnd().endsWith('</svg>'));
    assert.ok(svg.includes('xmlns="http://www.w3.org/2000/svg"'));
  });

  test('nothing in it needs the app\'s stylesheet', () => {
    smallCircuit();
    setModuleLabel(Object.keys(getActiveSystem())[0], 'A');
    const svg = circuitToSvg();

    assert.ok(!svg.includes('class='), 'a class survived, and nothing defines it');
    assert.ok(!svg.includes('var(--'), 'a custom property survived');
    assert.ok(!svg.includes('<style'), 'it should need no stylesheet at all');
  });

  test('every shape says how it is painted', () => {
    smallCircuit();
    const svg = circuitToSvg();

    assert.ok(svg.includes('stroke="#37474f"'), 'the symbol outlines');
    assert.ok(svg.includes('fill="#ffffff"'), 'a white background to sit on');
  });
});

describe('it holds the circuit, not the window', () => {
  beforeEach(freshCircuit);

  test('trimmed to what is in it, wherever that is', () => {
    const a = addModuleInstance('IN', 1000, 800);
    const g = addModuleInstance('AND', 1200, 800);
    createWire(a, 0, g, 0);

    const box = viewBoxOf(circuitToSvg());

    assert.ok(box.x > 900 && box.x < 1000, `left edge at ${box.x}`);
    assert.ok(box.width < 500, `too wide at ${box.width}`);
    assert.ok(box.height < 300, `too tall at ${box.height}`);
  });

  test('and does not move when the canvas does', () => {
    smallCircuit();
    const before = circuitToSvg();

    CANVAS_VIEW.zoom = 2;
    CANVAS_VIEW.panX = -300;
    CANVAS_VIEW.panY = 120;

    assert.equal(circuitToSvg(), before);
  });

  test('an empty circuit gives an empty picture rather than an error', () => {
    const svg = circuitToSvg();
    assert.ok(svg.startsWith('<svg '));
    assert.ok(viewBoxOf(svg).width > 0);
  });
});

describe('what the picture shows', () => {
  beforeEach(freshCircuit);

  test('a wire for every wire', () => {
    const { a, g } = smallCircuit();
    const paths = circuitToSvg().match(/<path d="M /g) || [];
    assert.equal(paths.length, 2, 'one for each wire');
    assert.ok(a && g);
  });

  test('a wire carrying a signal is drawn as carrying one', () => {
    const { a } = smallCircuit();
    getActiveSystem()[a].State = 1;
    updateCurrentNodes(a, 1);
    for (let i = 0; i < 5; i++) simulate();

    assert.ok(circuitToSvg().includes('stroke="#4caf50"'), 'a live wire');
  });

  test('and one nothing drives is drawn as unknown', () => {
    const g = addModuleInstance('AND', 300, 100);
    const o = addModuleInstance('OUT', 500, 100);
    createWire(g, 0, o, 0);

    const svg = circuitToSvg();
    assert.ok(svg.includes('stroke="#d97706"'), 'an unknown wire');
    assert.ok(svg.includes('stroke-dasharray'), 'dashed as well as coloured');
  });

  test('a switch that is on is filled', () => {
    const a = addModuleInstance('IN', 100, 100);
    getActiveSystem()[a].State = 1;

    assert.ok(circuitToSvg().includes('fill="#4caf50"'), 'the switch should be lit');
  });

  test('a label, with the characters that would break the file escaped', () => {
    const a = addModuleInstance('IN', 100, 100);
    setModuleLabel(a, 'A & <B>');

    const svg = circuitToSvg();
    assert.ok(svg.includes('A &amp; &lt;B&gt;'), 'the label should be escaped');
    assert.ok(!/<text[^>]*>A & </.test(svg));
  });

  test('a gate with more than two inputs, drawn as wide as it is', () => {
    const g = addModuleInstance('AND', 300, 100);
    setModuleInputCount(g, 7);

    // Counted by the size connection dots are drawn at, read from where
    // that size is set rather than written out again here.
    const svg = circuitToSvg();
    const ports = svg.match(new RegExp(`<circle [^>]*r="${PORT_DOT_RADIUS}"`, 'g')) || [];
    assert.equal(ports.length, 8, 'seven inputs and one output');
  });

  test('a turned component, turned', () => {
    const a = addModuleInstance('IN', 100, 100);
    setModuleFacing(a, 'south');

    assert.ok(/transform="[^"]*rotate/.test(circuitToSvg()), 'it should carry a turn');
  });

  test('a junction on a wire', () => {
    const a = addModuleInstance('IN', 100, 100);
    const j = addModuleInstance('WIRE_PORT', 300, 120);
    const g = addModuleInstance('AND', 500, 100);
    createWire(a, 0, j, 0);
    createWire(j, 0, g, 0);

    const svg = circuitToSvg();
    assert.ok(svg.includes('#666666'), 'the junction should be drawn');
  });
});

describe('the file it is offered as', () => {
  test('is named after the tab, as the circuit data is', () => {
    assert.equal(exportFileName('Half Adder', 'svg'), 'Half Adder.svg');
    assert.equal(exportFileName('', 'svg'), 'circuit.svg');
    assert.equal(exportFileName('Half Adder'), 'Half Adder.json', 'json is still the default');
  });
});
