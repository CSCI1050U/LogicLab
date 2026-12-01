#!/usr/bin/env node
//
// Screenshot the real app, with a real circuit in it.
//
// The engine has tests; the canvas does not, and some of what can go wrong
// there is invisible to anything but a picture. A component that stops
// redrawing still has all its markup, just with stale numbers in it, so the
// page stays valid and the tests stay green while the circuit on screen
// comes apart.
//
// Usage:
//   node scripts/visual-check.mjs                 one shot of the demo circuit
//   node scripts/visual-check.mjs --circuit latch the feedback-loop circuit
//   node scripts/visual-check.mjs --circuit wide  gates with many inputs
//   node scripts/visual-check.mjs --circuit facing components turned each way
//   node scripts/visual-check.mjs --zoom 4        click zoom in 4 times first
//   node scripts/visual-check.mjs --dark          dark mode
//   node scripts/visual-check.mjs --out shot.png  where to write it
//
// Needs a chromium on PATH. It writes the page to a temporary directory and
// serves it over localhost, because a packaged browser usually cannot read
// files from a temporary path directly.

import { spawn, execSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, cpSync, existsSync, rmSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const next = process.argv[i + 1];
  return next && !next.startsWith('--') ? next : true;
}

const interact = !!arg('interact', false);
const circuitName = arg('circuit', 'demo');
const zoomClicks = Number(arg('zoom', 0)) || 0;
const dark = !!arg('dark', false);
const dockEdge = arg('dock', null);
const outPath = resolve(String(arg('out', join(root, 'visual-check.png'))));
const width = Number(arg('width', 1400)) || 1400;
const height = Number(arg('height', 860)) || 860;

// --- The circuits -------------------------------------------------------

async function buildCircuit(name) {
  globalThis.window = { innerWidth: width, innerHeight: height };
  globalThis.document = {
    createElement: () => ({ click() {}, setAttribute() {}, style: {} }),
    body: { appendChild() {}, removeChild() {} },
  };
  let saved = null;
  globalThis.localStorage = {
    getItem: () => null,
    setItem: (_k, v) => { saved = v; },
    removeItem() {}, clear() {},
  };
  const quiet = console.log;
  console.log = () => {};

  const sim = await import(join(root, 'src/sim.js'));
  const place = (type, x, y) => sim.addModuleInstance(type, x, y);
  const set = (key, value) => { sim.getActiveSystem()[key].State = value; };

  if (name === 'latch') {
    // A cross-coupled NOR latch: two of its wires run backwards, which is
    // the shape the router has to handle.
    const s = place('IN', 140, 180);
    const r = place('IN', 140, 380);
    const n1 = place('NOR', 380, 190);
    const n2 = place('NOR', 380, 340);
    const q = place('OUT', 640, 200);
    const qb = place('OUT', 640, 350);
    sim.createWire(r, 0, n1, 0);
    sim.createWire(n2, 0, n1, 1);
    sim.createWire(s, 0, n2, 0);
    sim.createWire(n1, 0, n2, 1);
    sim.createWire(n1, 0, q, 0);
    sim.createWire(n2, 0, qb, 0);
    set(s, 1); set(r, 0);
  } else if (name === 'wide') {
    // A sum of products, which is what wide gates are for. Three product
    // terms of three literals each, gathered by one three-input OR. Also
    // shows a gate that has been grown while wired, and the tallest gate
    // the panel offers.
    const ins = [];
    for (let i = 0; i < 3; i++) ins.push(place('IN', 100, 120 + i * 70));

    const terms = [];
    for (let term = 0; term < 3; term++) {
      const gate = place('AND', 340, 90 + term * 200);
      sim.setModuleInputCount(gate, 3);
      ins.forEach((from, port) => sim.createWire(from, 0, gate, port));
      terms.push(gate);
    }

    const sum = place('OR', 580, 220);
    sim.setModuleInputCount(sum, 3);
    terms.forEach((term, port) => sim.createWire(term, 0, sum, port));

    const out = place('OUT', 820, 300);
    sim.createWire(sum, 0, out, 0);

    const twelve = place('NAND', 980, 80);
    sim.setModuleInputCount(twelve, 12);
    sim.setModuleLabel(twelve, 'twelve inputs', 'bottom');

    ins.forEach((key, i) => set(key, i === 1 ? 0 : 1));
  } else if (name === 'facing') {
    // The same gate pointed four ways, each wired and labelled, plus an
    // input and an output turned to match. A turned component keeps its
    // port order, so the wires should land on the same ports they would
    // facing east.
    const points = ['east', 'south', 'west', 'north'];

    points.forEach((point, column) => {
      const x = 120 + column * 260;

      const a = place('IN', x, 110);
      const b = place('IN', x, 270);
      const gate = place('AND', x + 20, 420);
      const out = place('OUT', x + 20, 570);

      sim.setModuleFacing(gate, point);
      sim.setModuleFacing(a, point);
      sim.setModuleFacing(out, point);

      sim.createWire(a, 0, gate, 0);
      sim.createWire(b, 0, gate, 1);
      sim.createWire(gate, 0, out, 0);

      sim.setModuleLabel(a, point);
      set(a, 1); set(b, column % 2 === 0 ? 1 : 0);
    });
  } else if (name === 'levels') {
    // Pairs at increasing drops, for seeing where a wire stops being drawn
    // as one straight run and starts turning a corner. An input's output
    // sits ten units below an AND's first input, so an offset of -10 puts
    // the two exactly level; the rest step away from there.
    //
    // Reading down: five units out of line, level, five the other way, ten,
    // twenty. The first three should be single runs and the last two should
    // turn a corner.
    const offsets = [-5, -10, -15, -20, -30];
    offsets.forEach((offset, row) => {
      const y = 100 + row * 90;
      const from = place('IN', 140, y + offset);
      const gate = place('AND', 420, y);
      sim.createWire(from, 0, gate, 0);
      set(from, 1);
    });
  } else {
    // Something of everything the canvas has to draw: gates, a boxed
    // component, a clock, a display, crossing wires, and unknown signals.
    const a = place('IN', 120, 120);
    const b = place('IN', 120, 220);
    const clk = place('CLOCK', 120, 340);
    const and1 = place('AND', 320, 140);
    const xor1 = place('XOR', 320, 250);
    const not1 = place('NOT', 320, 360);
    const dff = place('DFF', 520, 160);
    const o1 = place('OUT', 760, 180);
    const o2 = place('OUT', 760, 280);
    const seg = place('7SEG', 560, 380);
    sim.createWire(a, 0, and1, 0);
    sim.createWire(b, 0, and1, 1);
    sim.createWire(a, 0, xor1, 0);
    sim.createWire(b, 0, xor1, 1);
    sim.createWire(clk, 0, not1, 0);
    sim.createWire(and1, 0, dff, 0);
    sim.createWire(clk, 0, dff, 1);
    sim.createWire(dff, 0, o1, 0);
    sim.createWire(dff, 1, o2, 0);
    sim.createWire(xor1, 0, seg, 0);
    sim.createWire(not1, 0, seg, 1);
    set(a, 1); set(b, 0);

    // Labels on all four sides, since each is positioned differently.
    sim.setModuleLabel(a, 'input A', 'top');
    sim.setModuleLabel(b, 'input B', 'left');
    sim.setModuleLabel(clk, 'clock', 'bottom');
    sim.setModuleLabel(dff, 'store', 'right');
  }

  for (let i = 0; i < 12; i++) sim.simulate();
  sim.saveToLocalStorage();
  console.log = quiet;
  return saved;
}

// --- The checks -----------------------------------------------------------
//
// Scripted interactions, run against the real app. They cover the things
// that break silently: a component that stops following the pointer, a port
// that stops accepting a wire, a control that stops appearing. None of it
// shows up in a screenshot, and none of it is reachable from the engine
// tests.

const INTERACTION_SCRIPT = `
const results = [];
const check = (name, passed, detail) =>
  results.push((passed ? 'PASS  ' : 'FAIL  ') + name + (detail ? '   [' + detail + ']' : ''));
const report = () => { document.getElementById('results').textContent = results.join('\\n'); };
const centre = (el) => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };

/**
 * A point that is actually on a path, in screen coordinates.
 *
 * Taking a fraction of the bounding box instead lands in empty space for
 * anything that is not a straight line -- which is every wire that turns a
 * corner, and every feedback loop.
 */
const pointOnPath = (pathEl, fraction) => {
  const at = pathEl.getPointAtLength(pathEl.getTotalLength() * fraction);
  const m = pathEl.getScreenCTM();
  return { x: at.x * m.a + at.y * m.c + m.e, y: at.x * m.b + at.y * m.d + m.f };
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Which way a drawn path sets off: across, or up and down.
 *
 * That is what a preview promises about the port it was started at, and
 * the one part of its shape that does not depend on what it will be
 * dropped on or what it has to route around.
 */
const setsOff = (path) => {
  const numbers = (path || '').match(/-?[\\d.]+/g);
  if (!numbers || numbers.length < 4) return null;

  const start = { x: Number(numbers[0]), y: Number(numbers[1]) };

  // The first point that is actually somewhere else. A wire out of a port
  // that faces up or down begins in that port's own column, so its first
  // step has no length and says nothing about which way it is going.
  for (let i = 2; i + 1 < numbers.length; i += 2) {
    const dx = Number(numbers[i]) - start.x;
    const dy = Number(numbers[i + 1]) - start.y;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    return Math.abs(dx) > Math.abs(dy) ? 'across' : 'down';
  }

  return 'nowhere';
};

async function run() {
  const d = frame.contentDocument, w = frame.contentWindow;

  // If the app itself throws, say so. A check that fails because the page
  // fell over should not read like a feature that stopped working.
  w.addEventListener('error', (e) => {
    const where = (e.error && e.error.stack || '').split('\\n').slice(1, 3).join(' <- ').trim();
    results.push('FAIL  the app threw   [' + e.message + (where ? '   ' + where : '') + ']');
  });
  const nodes = () => [...d.querySelectorAll('.circuit-node')];
  const wires = () => d.querySelectorAll('.wire-path').length;
  const junctions = () => d.querySelectorAll('.wire-port').length;

  check('the circuit is drawn', nodes().length > 0 && wires() > 0, nodes().length + ' components, ' + wires() + ' wires');
  check('the palette is filled', d.querySelectorAll('.module-item, [class*=module-card], .modules-list *').length > 0);

  // --- labelling a component ---
  //
  // A label is set against the drawing, not against the box the drawing
  // sits in: the room either side of a symbol is for its leads, and a
  // label set against the box ends up a long way from the thing it names.
  // Measured against the symbol's ink, which is what a reader sees.
  const inkOf = (el) => {
    const b = el.getBBox();
    const m = el.getScreenCTM();
    const at = (x, y) => ({ x: x * m.a + y * m.c + m.e, y: x * m.b + y * m.d + m.f });
    const one = at(b.x, b.y);
    const two = at(b.x + b.width, b.y + b.height);

    return {
      left: Math.min(one.x, two.x),
      right: Math.max(one.x, two.x),
      top: Math.min(one.y, two.y),
      bottom: Math.max(one.y, two.y),
    };
  };

  const lamp = nodes().find((node) => node.dataset.type === 'OUT');

  if (!lamp) {
    results.push('SKIP  a label sits beside what it names   [no output here]');
  } else {
    lamp.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    await wait(250);

    const labelButton = [...d.querySelectorAll('button')].find((b) => /Label/.test(b.textContent));
    labelButton.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    await wait(250);

    const typed = d.querySelector('.label-input');
    typed.value = 'result';
    typed.dispatchEvent(new w.Event('input', { bubbles: true }));

    const chosen = [...d.querySelectorAll('.label-side-btn')].find((b) => b.classList.contains('label-side-btn-active'));
    check('an output facing east offers its label on the right', /Right/.test(chosen?.textContent || ''),
      'it offered ' + (chosen?.textContent.trim() || 'nothing'));

    d.querySelector('.label-save-btn').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    await wait(400);

    // The component itself has to survive being labelled. It once went
    // missing until something else was clicked, which is the kind of
    // fault that reads as the tool losing your work.
    const symbol = lamp.querySelector('.node-symbol');
    const stillDrawn = symbol && symbol.getBBox().width > 0 && !!symbol.querySelector('svg');
    check('the component is still drawn once it has been labelled', stillDrawn,
      symbol ? 'ink ' + Math.round(symbol.getBBox().width) + ' wide' : 'no symbol');

    const ink = inkOf(lamp.querySelector('.node-symbol'));
    const tag = lamp.querySelector('.node-label').getBoundingClientRect();

    check('and puts it there', tag.left >= ink.right - 1,
      'symbol ends at ' + Math.round(ink.right) + ', label starts at ' + Math.round(tag.left));
    check('close enough to read as its own', tag.left - ink.right < 16,
      Math.round(tag.left - ink.right) + ' units away');
  }

  // --- dragging a component out of the palette ---
  //
  // What follows the pointer should be the component that will land, at
  // the size it will land at, ghosted because it has not landed yet. It
  // used to be a square with the drawing squashed into it.
  const tile = d.querySelector('.module-item');

  if (!tile) {
    results.push('SKIP  what is dragged looks like what will be dropped   [no palette]');
  } else {
    let shown = null;
    const carrier = {
      setData() {},
      setDragImage(element, x, y) {
        shown = {
          width: parseFloat(element.style.width),
          height: parseFloat(element.style.height),
          opacity: parseFloat(element.style.opacity),
          heldX: x,
          heldY: y,
          viewBox: element.querySelector('svg')?.getAttribute('viewBox'),
        };
      },
    };

    const started = new w.DragEvent('dragstart', { bubbles: true, cancelable: true });
    Object.defineProperty(started, 'dataTransfer', { value: carrier });
    tile.dispatchEvent(started);

    if (!shown || !shown.viewBox) {
      results.push('SKIP  what is dragged looks like what will be dropped   [no drag image]');
    } else {
      const [, , boxW, boxH] = shown.viewBox.trim().split(/[\\s,]+/).map(Number);

      check('what is dragged is the shape of what will be dropped',
        Math.abs(shown.width / shown.height - boxW / boxH) < 0.02,
        shown.width + 'x' + shown.height + ' against a ' + boxW + 'x' + boxH + ' drawing');

      check('and the size it will be dropped at', shown.width === boxW && shown.height === boxH,
        shown.width + 'x' + shown.height);

      check('and ghosted, because it has not landed yet', shown.opacity > 0 && shown.opacity < 1,
        'opacity ' + shown.opacity);

      check('and held at its middle, where the drop puts it',
        Math.abs(shown.heldX - shown.width / 2) < 1 && Math.abs(shown.heldY - shown.height / 2) < 1,
        'held at ' + Math.round(shown.heldX) + ',' + Math.round(shown.heldY));
    }
  }

  // --- the name under a component in the palette ---
  //
  // The name sits in a box with its overflow clipped, so a box shorter
  // than the line it holds cuts the tails off letters like g and p. The
  // line is the same height whichever letters are in it, so any tile
  // answers for all of them.
  const firstName = d.querySelector('.module-name');

  if (!firstName) {
    results.push('SKIP  a component name is not clipped by its box   [no palette]');
  } else {
    check('a component name is not clipped by its box',
      firstName.scrollHeight <= firstName.clientHeight,
      'box ' + firstName.clientHeight + ', line ' + firstName.scrollHeight);
  }

  // --- where the palette sits ---
  //
  // Docking is layout, and layout is what a screenshot shows and nothing
  // else checks. Each edge is driven and then measured: a palette that
  // claims to be on the left but is drawn in the middle would pass any
  // test of its own markup.
  const palette = d.querySelector('.modules-container');
  const dockPicker = d.querySelector('.dock-select');

  check('the palette can be put against any of the four edges',
    !!dockPicker && dockPicker.options.length === 4,
    (dockPicker ? dockPicker.options.length : 0) + ' offered');

  // Down the left to begin with: the right is where the properties panel
  // opens, and the two cannot share it.
  check('and starts down the left', !!palette && palette.classList.contains('dock-left'),
    palette ? palette.className : 'no palette');

  if (palette && dockPicker && dockPicker.options.length === 4) {
    const canvasArea = () => d.querySelector('.canvas').getBoundingClientRect();

    const dockTo = async (where) => {
      dockPicker.value = where;
      dockPicker.dispatchEvent(new w.Event('change', { bubbles: true }));
      await wait(450);

      const p = palette.getBoundingClientRect();
      const c = canvasArea();
      return {
        left: p.left - c.left,
        right: c.right - p.right,
        top: p.top - c.top,
        bottom: c.bottom - p.bottom,
        upright: p.height > p.width,
      };
    };

    const NEAR = 40;

    const top = await dockTo('top');
    check('along the top, it sits at the top and runs across',
      top.top < NEAR && !top.upright, 'top gap ' + Math.round(top.top));

    const left = await dockTo('left');
    check('down the left, it sits at the left and stands up',
      left.left < NEAR && left.upright, 'left gap ' + Math.round(left.left));

    // Standing up, the components go two abreast: a window is far taller
    // than a component, and a single file wastes half the width.
    const tiles = [...d.querySelectorAll('.module-item')].map((t) => t.getBoundingClientRect());
    check('and the components go two abreast',
      tiles.length > 1 && Math.abs(tiles[0].top - tiles[1].top) < 2 && tiles[1].left > tiles[0].left,
      tiles.length + ' shown');

    // The delete corner is a drop target, and a palette drawn over it
    // cannot be dropped through. They share the bottom left, so the one
    // that moved has to stop short of the one that did not.
    const bin = d.querySelector('.trash-zone').getBoundingClientRect();
    const over = palette.getBoundingClientRect();
    const clash = !(over.right < bin.left || over.left > bin.right ||
                    over.bottom < bin.top || over.top > bin.bottom);
    check('and leaves the delete corner clear', !clash,
      'palette ends at ' + Math.round(over.bottom) + ', the corner starts at ' + Math.round(bin.top));

    // The paging arrow sits in the padding at the end of the strip. Get
    // the sizing wrong and the strip overflows its box, far enough for
    // the arrow to land on top of the first component -- which looks like
    // a stray mark rather than a control.
    const pager = d.querySelector('.scroll-arrow-left').getBoundingClientRect();
    check('and the paging arrow is clear of them',
      tiles.length > 0 && tiles[0].top >= pager.bottom,
      'arrow ends at ' + Math.round(pager.bottom) + ', first component starts at ' +
        (tiles.length ? Math.round(tiles[0].top) : '?'));

    const right = await dockTo('right');
    check('down the right, it sits at the right and stands up',
      right.right < NEAR && right.upright, 'right gap ' + Math.round(right.right));

    const bottom = await dockTo('bottom');
    check('along the bottom, it sits at the bottom and runs across',
      bottom.bottom < NEAR && !bottom.upright, 'bottom gap ' + Math.round(bottom.bottom));

    // Put back where it was found, so the checks that follow see the
    // circuit laid out the way they expect.
    check('and it never covers the bar along the top', top.top >= 0, 'it reached ' + Math.round(top.top));
  }

  // The simulation controls belong in the bar along the top. They used to
  // float over the canvas, where they covered the top of every circuit --
  // which is invisible to every other check here, because the circuit is
  // still drawn underneath them.
  const bar = d.querySelector('.tab-bar');
  const panel = d.querySelector('.control-panel');
  const canvasBox = d.querySelector('.canvas');

  check('the simulation controls sit in the bar along the top', !!bar && bar.contains(panel));
  check('so nothing covers the top of the circuit',
    !!panel && !!canvasBox &&
      panel.getBoundingClientRect().bottom <= canvasBox.getBoundingClientRect().top + 1,
    panel && canvasBox
      ? 'controls end at ' + Math.round(panel.getBoundingClientRect().bottom) +
        ', canvas starts at ' + Math.round(canvasBox.getBoundingClientRect().top)
      : 'not found');

  // --- selecting and moving ---
  const node = nodes()[3];
  node.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(250);
  check('clicking selects a component', d.querySelectorAll('.circuit-node.is-selected').length === 1);
  check('selecting opens the details panel', !!d.querySelector('.module-details'));

  const before = node.getAttribute('transform');
  const from = centre(node);
  node.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: from.x, clientY: from.y }));
  w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: from.x + 60, clientY: from.y + 40 }));
  w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: from.x + 60, clientY: from.y + 40 }));
  await wait(300);
  const moved = nodes()[3].getAttribute('transform');
  const shift = (a, b) => {
    const pa = a.match(/-?[\\d.]+/g).map(Number), pb = b.match(/-?[\\d.]+/g).map(Number);
    return [pb[0] - pa[0], pb[1] - pa[1]];
  };
  const [dx, dy] = shift(before, moved);
  check('dragging moves it as far as the pointer went', dx === 60 && dy === 40, 'moved ' + dx + ',' + dy);

  // --- drawing a wire ---
  // Found by type rather than by how many ports they have: a gate can be
  // given any number of inputs, so a three-input AND has four ports like
  // the display does, and a count no longer names a component.
  const dff = nodes().find((n) => n.dataset.type === 'DFF');
  const source = nodes().find((n) => n.dataset.type === 'IN');
  if (dff && source) {
    const target = [...dff.querySelectorAll('.port')][2];
    const sp = centre(source.querySelector('.port')), tp = centre(target);
    const wiresBefore = wires();
    source.querySelector('.port').dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: sp.x, clientY: sp.y }));
    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: (sp.x + tp.x) / 2, clientY: (sp.y + tp.y) / 2 }));
    await wait(200);
    check('a preview follows the pointer while drawing', !!d.querySelector('.wire-preview'));

    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: tp.x, clientY: tp.y }));
    await wait(150);

    // The preview is a promise about where the wire will go. Read with the
    // pointer already over the port it is about to be dropped on, because
    // that is the moment the promise is made. Planned any differently from
    // the wire it becomes, it jumps on release, which makes one hard to aim.
    const promised = d.querySelector('.wire-preview')?.getAttribute('d');

    target.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: tp.x, clientY: tp.y }));
    await wait(300);
    check('dropping on a free port makes a wire', wires() === wiresBefore + 1, wiresBefore + ' -> ' + wires());

    // Which way the wire sets off from the port it was started at. That is
    // what the preview promises and what used to be broken: a wire out of
    // a port facing south was shown leaving sideways and snapped to
    // running straight down the moment it was let go. Where its first turn
    // lands depends on what it has to route around, and the drop target is
    // not known while the pointer is still moving, so the rest of the
    // shape is not compared.
    const shown = setsOff(promised);
    const made = [...d.querySelectorAll('.wire-path')]
      .map((p) => p.getAttribute('d'))
      .filter((path) => promised && path.startsWith(promised.slice(0, promised.indexOf('L'))));

    check('and the wire it makes sets off the way it was shown',
      !!shown && made.length > 0 && made.every((path) => setsOff(path) === shown),
      'shown ' + shown + ', made ' + made.map(setsOff).join('/'));
  }

  // --- what a preview promises about a turned port ---
  //
  // A component turned to face north or south is left going up or down. A
  // preview planned without knowing that shows the wire setting off
  // sideways, and it snaps to the right shape the moment it is let go,
  // which makes a wire hard to aim.
  const turnedSource = nodes().find(
    (node) =>
      node.querySelectorAll('.port').length === 1 &&
      /rotate/.test(node.querySelector('.node-symbol')?.getAttribute('transform') || '')
  );

  if (!turnedSource) {
    results.push('SKIP  a preview out of a turned port sets off the way it faces   [none here]');
  } else {
    const port = turnedSource.querySelector('.port');
    const pp = centre(port);

    port.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: pp.x, clientY: pp.y }));
    // Well to the right and below, where a wire that ignored the facing
    // would set off across rather than down.
    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: pp.x + 220, clientY: pp.y + 160 }));
    await wait(250);

    const shape = d.querySelector('.wire-preview')?.getAttribute('d');
    check('a preview out of a turned port sets off the way it faces', setsOff(shape) === 'down',
      'it set off ' + setsOff(shape));

    // Let go over nothing, so the circuit is as it was.
    w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: pp.x + 220, clientY: pp.y + 160 }));
    await wait(200);
  }

  // --- the controls that appear on a wire ---
  const strip = [...d.querySelectorAll('path')].find((x) => x.getAttribute('stroke') === 'transparent');
  if (strip) {
    const group = strip.closest('.wire-group');
    const line = group.querySelector('.wire-path');

    // Run along the wire looking for somewhere a branch can start, the way
    // a person does. The middle of a wire is for repositioning it, so the
    // dot lives at the ends, and where that is depends on the shape.
    let dot = null;
    for (const fraction of [0.12, 0.88, 0.2, 0.8, 0.3, 0.7, 0.5]) {
      const near = pointOnPath(line, fraction);
      strip.dispatchEvent(new w.MouseEvent('mouseenter', { bubbles: true, clientX: near.x, clientY: near.y }));
      strip.dispatchEvent(new w.MouseEvent('mousemove', { bubbles: true, clientX: near.x, clientY: near.y }));
      await wait(150);
      dot = group.querySelector('.branch-dot');
      if (dot) break;
    }

    // The handle lives in its own layer above every wire, so it is found
    // by the wire's id rather than inside the wire's own group.
    const handleLayer = d.querySelector('.wire-corners[data-wire="' + group.dataset.wire + '"]');
    if (!/Q/.test(line.getAttribute('d'))) {
      results.push('SKIP  hovering a wire shows its corners   [this wire runs straight]');
    } else {
      check('hovering a wire shows its corners', !!handleLayer?.querySelector('.corner-reach'));
    }
    check('hovering a wire shows a branch dot', !!dot);
    if (dot) {
      const junctionsBefore = junctions();
      const c = centre(dot);
      dot.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: c.x, clientY: c.y }));
      w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: c.x, clientY: c.y + 70 }));
      w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: c.x, clientY: c.y + 70 }));
      await wait(400);
      check('dragging the branch dot makes a junction', junctions() > junctionsBefore, junctionsBefore + ' -> ' + junctions());
    }
  }

  // --- moving the end of a wire ---
  //
  // Taking hold of a wire where it meets an input port lifts it off, and
  // dropping it on another port reconnects it there.
  // The display's ports are all inputs, so index three is certainly a free
  // input and not an output. Picking it by port count once landed on the
  // flip-flop, which has five ports and only three inputs, and the check
  // passed for the wrong reason.
  const sevenSeg = nodes().find((n) => n.dataset.type === '7SEG');
  const wired = nodes().find((n) => n.dataset.type === 'AND');

  if (sevenSeg && wired) {
    const grab = [...wired.querySelectorAll('.port')][0];
    const free = [...sevenSeg.querySelectorAll('.port')][3];
    const gp = centre(grab), fp = centre(free);
    const held = wires();

    grab.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: gp.x, clientY: gp.y }));
    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: (gp.x + fp.x) / 2, clientY: (gp.y + fp.y) / 2 }));
    await wait(250);
    check('the end of a wire lifts off its port', wires() === held - 1, held + ' -> ' + wires() + ' while held');

    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: fp.x, clientY: fp.y }));
    free.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: fp.x, clientY: fp.y }));
    await wait(300);
    check('dropping it on another port reconnects it', wires() === held, held + ' -> ' + wires());
  }

  // --- drawing a wire backwards ---
  //
  // Signals run one way, but a wire can be drawn from either end. Starting
  // at an empty input and dropping on an output makes the same wire.
  const sink = nodes().find((n) => n.dataset.type === '7SEG');
  const driver = nodes().find((n) => n.dataset.type === 'IN');

  if (sink && driver) {
    const emptyInput = [...sink.querySelectorAll('.port')][2];
    const output = driver.querySelector('.port');
    const ep = centre(emptyInput), op = centre(output);
    const had = wires();

    emptyInput.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: ep.x, clientY: ep.y }));
    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: (ep.x + op.x) / 2, clientY: (ep.y + op.y) / 2 }));
    await wait(250);
    check('drawing from an empty input shows a preview', !!d.querySelector('.wire-preview'));

    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: op.x, clientY: op.y }));
    output.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: op.x, clientY: op.y }));
    await wait(300);
    check('dropping it on an output makes the wire', wires() === had + 1, had + ' -> ' + wires());
  }

  // --- the corner moves, the rest branches ---
  const handled = [...d.querySelectorAll('.wire-corners')].find((h) => h.querySelector('.corner-reach'));
  const shaped = handled && d.querySelector('.wire-group[data-wire="' + handled.dataset.wire + '"]');
  if (shaped) {
    const corner = handled.querySelector('.corner-reach');
    const cb = corner.getBoundingClientRect();
    const cp = { x: cb.left + cb.width / 2, y: cb.top + cb.height / 2 };

    // What is actually under the pointer, rather than what we meant to aim
    // at. Dispatching an event straight at an element skips hit testing,
    // so anything lying on top with no handler of its own is invisible to
    // every other check here -- which is exactly how one got in. Asked
    // before the drag, while the corner is still where it was measured.
    const topmost = d.elementFromPoint(cp.x, cp.y);
    check(
      'the corner is what the pointer actually lands on',
      topmost && topmost.classList.contains('corner-reach'),
      topmost ? (topmost.getAttribute('class') || topmost.tagName) : 'nothing'
    );

    // And the pointer it shows is the only warning of which gesture a
    // press will start, so read it from whatever is really on top.
    const cornerCursor = topmost ? w.getComputedStyle(topmost).cursor : 'none';
    check('the corner shows a diagonal pointer', /nwse-resize|nesw-resize/.test(cornerCursor), cornerCursor);

    // Somewhere on the wire that is not the corner and not a port, which
    // is where branching lives.
    let branchCursor = 'none';
    for (const fraction of [0.15, 0.85, 0.25, 0.75, 0.1, 0.9]) {
      const spot = pointOnPath(shaped.querySelector('.wire-path'), fraction);
      const at = d.elementFromPoint(spot.x, spot.y);
      if (at && (at.classList.contains('wire-reach') || at.classList.contains('branch-reach'))) {
        branchCursor = w.getComputedStyle(at).cursor;
        break;
      }
    }
    check('the rest of the wire shows the branching pointer', branchCursor === 'crosshair', branchCursor);

    const hadJunctions = junctions();
    const shapeBefore = shaped.querySelector('.wire-path').getAttribute('d');

    corner.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: cp.x, clientY: cp.y }));
    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: cp.x + 30, clientY: cp.y + 30 }));
    w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: cp.x + 30, clientY: cp.y + 30 }));
    await wait(300);

    check('dragging the corner reshapes the wire', shapeBefore !== shaped.querySelector('.wire-path').getAttribute('d'));
    check('dragging the corner does not branch it', junctions() === hadJunctions, hadJunctions + ' -> ' + junctions());
  }

  // --- branching without aiming at the dot ---
  //
  // The dot is an affordance, not a target. Dragging anywhere along a wire
  // starts a new one from that point, which is what makes branching
  // workable; hitting a five pixel dot was not.
  const reach = d.querySelector('.wire-reach');
  if (reach) {
    const at = pointOnPath(reach.closest('.wire-group').querySelector('.wire-path'), 0.35);
    const had = junctions();

    // A press with no movement must leave the wire alone, or every stray
    // click on a wire would litter the circuit with junctions.
    reach.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: at.x, clientY: at.y }));
    w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: at.x, clientY: at.y }));
    await wait(250);
    check('clicking a wire without dragging leaves it alone', junctions() === had, had + ' -> ' + junctions());

    reach.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: at.x, clientY: at.y }));
    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: at.x + 50, clientY: at.y + 45 }));
    w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: at.x + 50, clientY: at.y + 45 }));
    await wait(350);
    check('dragging from anywhere on a wire branches it', junctions() > had, had + ' -> ' + junctions());
  }

  // --- nothing should jump on the first movement ---
  //
  // A drag that measures from somewhere other than where the wire is drawn
  // leaps by the difference on its first pixel, then tracks the pointer
  // perfectly afterwards -- which makes it look like a rendering glitch
  // rather than the arithmetic mistake it is.
  const steady = [...d.querySelectorAll('.wire-corners')].find((h) => h.querySelector('.corner'));
  if (steady) {
    const id = steady.dataset.wire;
    const index = [...steady.querySelectorAll('.corner')].findIndex((c) => (c.dataset.moves || '').includes('y'));
    const reachAt = () => d.querySelectorAll('.wire-corners[data-wire="' + id + '"] .corner')[index].querySelector('.corner-reach');

    const from = centre(reachAt());
    reachAt().dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: from.x, clientY: from.y }));
    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: from.x + 4, clientY: from.y + 4 }));
    await wait(250);
    const landed = centre(reachAt());
    w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: from.x + 4, clientY: from.y + 4 }));
    await wait(200);

    const travelled = Math.hypot(landed.x - from.x, landed.y - from.y);
    check(
      'a bend follows the pointer from the first movement',
      travelled < 12,
      'pointer went 5.7, bend went ' + travelled.toFixed(1)
    );
  }

  // --- branching should not rearrange the wire ---
  //
  // Splitting a wire leaves two halves. Left to themselves each routes from
  // scratch, so the vertical they shared jumps to whichever half still
  // crosses it, at that half's own halfway point, and the wire appears to
  // rearrange itself the moment it is touched.
  //
  // Found by looking for a vertical run at the same place afterwards, not
  // by comparing path text: the text changes anyway when a wire is split,
  // and a comparison that cannot tell the difference reports success it
  // has not established.
  // Where a path runs vertically, found by walking it. Reading a point at
  // some fraction of its length instead would miss: a wire's vertical can
  // be a tenth of its length, so halfway along is not on it.
  const verticalRuns = (pathEl) => {
    const length = pathEl.getTotalLength();
    const m = pathEl.getScreenCTM();
    const found = [];
    let previous = null;
    let run = null;

    for (let i = 0; i <= 240; i++) {
      const at = pathEl.getPointAtLength((length * i) / 240);
      const here = { x: at.x * m.a + at.y * m.c + m.e, y: at.x * m.b + at.y * m.d + m.f };
      const down = previous && Math.abs(here.x - previous.x) < 0.5 && Math.abs(here.y - previous.y) > 0.2;

      // Collected as runs with a length, not as loose samples. A corner is
      // rounded, and the top of that curve is briefly vertical too, so a
      // wire whose vertical is shorter than the rounding has no straight
      // part at all while still offering a sample that looks like one.
      if (!down) {
        run = null;
      } else if (run && Math.abs(run.x - here.x) < 0.5) {
        run.length += Math.abs(here.y - previous.y);
      } else {
        run = { x: here.x, length: Math.abs(here.y - previous.y) };
        found.push(run);
      }

      previous = here;
    }
    return found;
  };

  /** Long enough that it is the wire's own run and not the top of a curve. */
  const STRAIGHT_ENOUGH = 12;

  const runsNear = (pathEl, x) =>
    verticalRuns(pathEl).some((run) => Math.abs(run.x - x) < 2 && run.length >= STRAIGHT_ENOUGH / 2);

  const zWire = [...d.querySelectorAll('.wire-group')].find(
    (g) => (g.querySelector('.wire-path').getAttribute('d').match(/Q/g) || []).length === 2
  );

  const zLine = zWire && zWire.querySelector('.wire-path');
  const straightRun = zLine && verticalRuns(zLine).find((run) => run.length >= STRAIGHT_ENOUGH);

  if (!zWire) {
    results.push('SKIP  branching leaves the rest of the wire where it was   [no Z wire here]');
  } else if (!straightRun) {
    results.push('SKIP  branching leaves the rest of the wire where it was   [its vertical is all corner]');
  } else {
    const line = zLine;
    const verticalX = straightRun.x;
    const strip = zWire.querySelector('.wire-reach');

    // Only the halves count. Any number of other wires run vertically
    // somewhere near, and asking whether any wire at all still has a
    // vertical there answers yes whatever happened to this one.
    const before = new Set([...d.querySelectorAll('.wire-group')].map((g) => g.dataset.wire));

    // Branch from the first horizontal, well before the vertical.
    const spot = pointOnPath(line, 0.1);
    strip.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: spot.x, clientY: spot.y }));
    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: spot.x, clientY: spot.y + 40 }));
    await wait(300);

    const halves = [...d.querySelectorAll('.wire-group')].filter((g) => !before.has(g.dataset.wire));
    const stillThere = halves.some((g) => runsNear(g.querySelector('.wire-path'), verticalX));

    check(
      'branching leaves the rest of the wire where it was',
      halves.length > 0 && verticalX !== undefined && stillThere,
      verticalX === undefined
        ? 'no vertical found to compare'
        : 'it ran down at x=' + verticalX.toFixed(0) + ', ' + halves.length + ' new wires'
    );

    w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: spot.x, clientY: spot.y + 40 }));
    await wait(250);
  }

  // --- moving a junction ---
  //
  // Branching leaves a junction on the wire. It is a thing on the canvas
  // like any other, so dragging it should move it.
  const junction = d.querySelector('.wire-port');
  if (!junction) {
    results.push('SKIP  dragging a junction moves it   [no junction on this circuit]');
  } else {
    const was = junction.getAttribute('transform');
    const jp = centre(junction);
    junction.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: jp.x, clientY: jp.y }));
    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: jp.x + 45, clientY: jp.y + 25 }));
    w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: jp.x + 45, clientY: jp.y + 25 }));
    await wait(300);
    const now = d.querySelector('.wire-port').getAttribute('transform');
    check('dragging a junction moves it', was !== now, was + ' -> ' + now);
  }

  // --- a wire that has to double back ---
  //
  // The shape a feedback loop makes. It used to collapse back across its
  // own gate the moment it was touched, because the only adjustment on
  // offer moved it sideways, which is the one direction this shape cannot
  // go.
  const backward = [...d.querySelectorAll('.wire-path')].find(
    (x) => (x.getAttribute('d').match(/Q/g) || []).length >= 4
  );

  if (!backward) {
    results.push('SKIP  dragging a wire that doubles back   [no such wire in this circuit]');
  } else {
    const group = backward.closest('.wire-group');
    const strip2 = [...group.querySelectorAll('path')].find((x) => x.getAttribute('stroke') === 'transparent');
    const leadsForward = (path) => {
      const n = path.getAttribute('d').match(/-?[\\d.]+/g).map(Number);
      return n[2] > n[0];
    };
    check('a wire that doubles back leaves its output forwards', leadsForward(backward));

    const hp = pointOnPath(backward, 0.3);
    strip2.dispatchEvent(new w.MouseEvent('mouseenter', { bubbles: true, clientX: hp.x, clientY: hp.y }));
    strip2.dispatchEvent(new w.MouseEvent('mousemove', { bubbles: true, clientX: hp.x, clientY: hp.y }));
    await wait(300);

    // A bend that can move up and down. The ones where the wire leaves a
    // port only move sideways, so dragging one of those vertically would
    // correctly do nothing.
    const vertical = [...d.querySelectorAll('.wire-corners[data-wire="' + group.dataset.wire + '"] .corner')]
      .find((c) => (c.dataset.moves || '').includes('y'));
    const handle = vertical && vertical.querySelector('.corner-reach');
    if (handle) {
      const was = backward.getAttribute('d');
      const hc = centre(handle);
      check('a corner of it can be reached', !!d.elementFromPoint(hc.x, hc.y)?.classList.contains('corner-reach'),
        (d.elementFromPoint(hc.x, hc.y) || {}).getAttribute?.('class') || 'nothing');
      handle.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: hc.x, clientY: hc.y }));
      w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: hc.x, clientY: hc.y + 35 }));
      w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: hc.x, clientY: hc.y + 35 }));
      await wait(300);

      const now = group.querySelector('.wire-path').getAttribute('d');
      check('dragging it up or down moves it', was !== now);
      check('and it still leaves its output forwards', leadsForward(group.querySelector('.wire-path')));
    }
  }

  // --- the delete zone ---
  const bin = d.querySelector('.trash-zone');
  if (bin) {
    check('the delete zone shows a bin', !!bin.querySelector('.trash-icon'));
    check('and says what it is for', !!bin.getAttribute('aria-label'), bin.getAttribute('aria-label') || 'nothing');

    // Carrying a component over it should light it up. The highlight used
    // to be written onto the element's style with the light theme's
    // colours in it, which repainted the zone white in the dark one.
    const victimNode = nodes()[0];
    const binBox = bin.getBoundingClientRect();
    const grabbed = centre(victimNode);

    // Read from the border rather than the background. The background is
    // in the zone's transition list, and a headless browser running on
    // virtual time never advances a transition, so it stays at its old
    // value however the rules change.
    const quiet = w.getComputedStyle(bin).borderTopStyle;

    victimNode.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: grabbed.x, clientY: grabbed.y }));
    w.dispatchEvent(new w.PointerEvent('pointermove', {
      bubbles: true,
      clientX: binBox.left + binBox.width / 2,
      clientY: binBox.top + binBox.height / 2,
    }));
    await wait(250);

    const lit = w.getComputedStyle(bin).borderTopStyle;
    check('it lights up when a component is carried over it', lit !== quiet, quiet + ' -> ' + lit);

    // Put it back rather than dropping it in.
    w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: grabbed.x, clientY: grabbed.y }));
    w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: grabbed.x, clientY: grabbed.y }));
    await wait(250);

    check('and goes quiet again afterwards', w.getComputedStyle(bin).borderTopStyle === quiet);
  }

  // --- changing how many inputs a gate has ---
  //
  // The gate has to be redrawn with the new ports, and the wires into the
  // ports that no longer exist have to go. Both are easy to half-do: the
  // ports can change while the artwork stays the size it was, or the ports
  // can vanish with wires still pointing at them.
  // Clicked one at a time, with a wait between: the panel is redrawn a
  // tick after the click, so asking straight away reports the component
  // selected before this one.
  let gate = null;
  for (const node of nodes()) {
    node.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    await wait(200);
    if (d.querySelector('#gate-inputs')) { gate = node; break; }
  }

  if (!gate) {
    results.push('SKIP  a gate can be given more inputs   [no gate on this circuit]');
  } else {
    const picker = d.querySelector('#gate-inputs');
    const portCount = () => gate.querySelectorAll('.port').length;
    const artHeight = () => gate.querySelector('.node-symbol svg').getAttribute('height');

    const startedWith = portCount();
    const startedTall = artHeight();
    const startedWires = wires();

    const choose = async (value) => {
      picker.value = String(value);
      picker.dispatchEvent(new w.Event('change', { bubbles: true }));
      await wait(300);
    };

    await choose(6);
    check('choosing more inputs adds the ports', portCount() === 7, startedWith + ' -> ' + portCount() + ' ports');
    check('and the gate is drawn taller to hold them', artHeight() !== startedTall, startedTall + ' -> ' + artHeight());

    // Put a wire on one of the new ports, so that shrinking the gate has
    // something to take away whatever circuit this is run against.
    const feed = nodes().find((node) => node.dataset.type === 'IN');
    const lastInput = [...gate.querySelectorAll('.port')][5];
    if (feed && lastInput) {
      const fp = centre(feed.querySelector('.port'));
      const lp = centre(lastInput);
      feed.querySelector('.port').dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, clientX: fp.x, clientY: fp.y }));
      w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: (fp.x + lp.x) / 2, clientY: (fp.y + lp.y) / 2 }));
      await wait(200);
      w.dispatchEvent(new w.PointerEvent('pointermove', { bubbles: true, clientX: lp.x, clientY: lp.y }));
      lastInput.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, clientX: lp.x, clientY: lp.y }));
      await wait(300);
    }

    const wiresBefore = wires();
    check('a wire can be drawn to a port that was just added', wiresBefore > startedWires, startedWires + ' -> ' + wiresBefore);

    await choose(1);
    check('choosing fewer inputs removes the ports', portCount() === 2, '7 -> ' + portCount() + ' ports');
    check('and cuts the wires that were on them', wires() < wiresBefore, wiresBefore + ' -> ' + wires());
    check('and says so', !!d.querySelector('.toast, .toast-notification, [class*=toast]'));
  }

  // --- turning a component ---
  //
  // The symbol has to turn, the box it sits in has to swap its sides, and
  // the wires on it have to stay put. The first two can happen without the
  // third: the ports are read in one place and the artwork drawn in
  // another, and a turn that reaches only one of them leaves a gate whose
  // wires meet it nowhere near its leads.
  const spinner = d.querySelector('#module-facing');
  if (!spinner) {
    results.push('SKIP  a component can be turned   [nothing selected offers it]');
  } else {
    const turned = nodes().find((node) => node.classList.contains('is-selected')) || gate;
    const box = () => turned.querySelector('.grab-area');
    const side = (name) => Number(box().getAttribute(name));
    const symbol = () => turned.querySelector('.node-symbol');

    const wasWide = side('width');
    const wasTall = side('height');
    const heldWires = wires();

    spinner.value = 'north';
    spinner.dispatchEvent(new w.Event('change', { bubbles: true }));
    await wait(350);

    check('turning a component swaps its box', side('width') === wasTall && side('height') === wasWide,
      wasWide + 'x' + wasTall + ' -> ' + side('width') + 'x' + side('height'));
    check('and turns the symbol with it', /rotate/.test(symbol().getAttribute('transform') || ''),
      symbol().getAttribute('transform') || 'no transform');
    check('and leaves its wires alone', wires() === heldWires, heldWires + ' -> ' + wires());

    // A port is only in the right place if a wire drawn to it lands there.
    // Comparing the numbers to each other would pass while both were wrong.
    const port = [...turned.querySelectorAll('.port')][0];
    const pb = port.getBoundingClientRect();
    const tb = turned.getBoundingClientRect();
    check('its ports move with it', pb.top + pb.height / 2 > tb.top + tb.height / 2,
      'first port is ' + (pb.top + pb.height / 2 > tb.top + tb.height / 2 ? 'below' : 'above') + ' the middle');

    spinner.value = 'east';
    spinner.dispatchEvent(new w.Event('change', { bubbles: true }));
    await wait(350);
    check('and turning it back restores the box', side('width') === wasWide && side('height') === wasTall,
      side('width') + 'x' + side('height'));
  }

  // --- deleting ---
  nodes()[0].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(200);
  const countBefore = nodes().length;
  w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
  await wait(300);
  check('Delete removes the selected component', nodes().length === countBefore - 1, countBefore + ' -> ' + nodes().length);

  // --- saving a circuit out ---
  //
  // The browser is never asked to download anything: the check reads the
  // name off the link the export builds, which is the part that can be
  // wrong without anyone noticing until a folder fills with files all
  // called the same thing.
  const named = [];
  const realCreate = d.createElement.bind(d);
  d.createElement = (tag) => {
    const made = realCreate(tag);
    if (String(tag).toLowerCase() === 'a') {
      made.click = () => named.push(made.getAttribute('download') || made.download || '');
    }
    return made;
  };

  const exporter = [...d.querySelectorAll('button')].find(
    (b) => /export|save|download/i.test(b.getAttribute('title') || b.textContent || '')
  );

  const picture = [...d.querySelectorAll('button')].find(
    (b) => /picture/i.test(b.getAttribute('title') || '')
  );

  if (!exporter) {
    results.push('SKIP  an exported circuit is named after its tab   [no export control found]');
  } else {
    const tabName = d.querySelector('.tab-name')?.textContent.replace(/[^\x20-\x7e]/g, '').trim();
    exporter.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    await wait(300);

    check('an exported circuit is named after its tab',
      named.length > 0 && named[0] === tabName + '.json',
      'tab "' + tabName + '" gave "' + (named[0] ?? 'nothing') + '"');

    if (!picture) {
      results.push('SKIP  a picture of the circuit can be saved too   [no control for it]');
    } else {
      picture.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
      await wait(300);
      check('a picture of the circuit can be saved too',
        named.length > 1 && named[1] === tabName + '.svg',
        'it gave "' + (named[1] ?? 'nothing') + '"');
    }
  }

  // The two file arrows have to point opposite ways, or one of them is
  // telling the user the wrong thing.
  // Read from the arrow head, not from the line under it: the line is
  // drawn in whichever direction happened to be convenient, and says
  // nothing about which way the arrow points.
  const arrowOf = (button) => {
    const head = button?.querySelector('polyline');
    if (!head) return null;

    const ys = (head.getAttribute('points') || '')
      .trim()
      .split(/[\\s,]+/)
      .map(Number)
      .filter((_, i) => i % 2 === 1);

    if (ys.length < 3) return null;
    return ys[1] < ys[0] ? 'up' : 'down';
  };

  const opener = [...d.querySelectorAll('button')].find(
    (b) => /open/i.test(b.getAttribute('title') || '')
  );

  check('opening a file and saving one point opposite ways',
    !!opener && !!exporter && arrowOf(opener) === 'up' && arrowOf(exporter) === 'down',
    'open points ' + arrowOf(opener) + ', save points ' + arrowOf(exporter));

  d.createElement = realCreate;

  // --- taking a change back ---
  //
  // Undo restores a snapshot of the whole circuit, so what is worth
  // driving here is the way in: the button, the keyboard, and whether
  // either of them reaches the engine at all.
  const titled = (start) =>
    [...d.querySelectorAll('button')].find((b) => (b.getAttribute('title') || '').startsWith(start));

  const undoBtn = titled('Undo');
  const redoBtn = titled('Redo');

  check('the control bar offers undo and redo', !!undoBtn && !!redoBtn);

  if (undoBtn && redoBtn) {
    check('undo is live once something has been changed', !undoBtn.disabled);

    const deleted = nodes().length;
    undoBtn.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    await wait(350);
    check('pressing it brings back what was deleted', nodes().length === deleted + 1,
      deleted + ' -> ' + nodes().length);

    // Again, by keyboard this time.
    nodes()[0].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    await wait(200);
    const held = nodes().length;
    w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
    await wait(300);

    w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
    await wait(350);
    check('Ctrl+Z does the same', nodes().length === held, held + ' -> ' + nodes().length);

    check('redo is offered once something has been taken back', !redoBtn.disabled);
    w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true, bubbles: true }));
    await wait(350);
    check('and Ctrl+Shift+Z puts it forward again', nodes().length === held - 1,
      held + ' -> ' + nodes().length);
  }

  // --- a window too narrow for one row ---
  //
  // The bar takes another row rather than squeezing its controls out of
  // reach. What has to hold whatever height it ends up at is the palette,
  // which floats over the circuit and must not be drawn under the bar.
  const barHeight = () => d.querySelector('.tab-bar').getBoundingClientRect().height;
  const paletteTop = () => d.querySelector('.modules-container').getBoundingClientRect().top;
  const barBottom = () => d.querySelector('.tab-bar').getBoundingClientRect().bottom;

  // Docked to the top, where being under the bar would show.
  const picker = d.querySelector('.dock-select');
  picker.value = 'top';
  picker.dispatchEvent(new w.Event('change', { bubbles: true }));
  await wait(400);

  const roomy = barHeight();
  check('the palette clears the bar', paletteTop() >= barBottom() - 1,
    'bar ends at ' + Math.round(barBottom()) + ', palette starts at ' + Math.round(paletteTop()));

  const fullWidth = frame.style.width;
  frame.style.width = '560px';
  await wait(600);

  const cramped = barHeight();
  check('and the bar takes another row when there is not the width for one',
    cramped > roomy + 4, Math.round(roomy) + ' -> ' + Math.round(cramped));
  check('and the palette still clears it', paletteTop() >= barBottom() - 1,
    'bar ends at ' + Math.round(barBottom()) + ', palette starts at ' + Math.round(paletteTop()));

  frame.style.width = fullWidth;
  await wait(400);

  // --- a wheel turned over the palette ---
  //
  // The palette floats over the canvas and is a child of it, so its wheel
  // events reach the canvas too. Scrolling a palette is not zooming a
  // circuit.
  const zoomNow = () => d.querySelector('.zoom-display')?.textContent.trim();

  const overPalette = d.querySelector('.module-item') || d.querySelector('.modules-panel');
  if (!overPalette) {
    results.push('SKIP  turning the wheel over the palette leaves the zoom alone   [no palette]');
  } else {
    const before = zoomNow();
    const spot = centre(overPalette);

    for (const deltaY of [-120, -120, 120]) {
      overPalette.dispatchEvent(new w.WheelEvent('wheel', {
        bubbles: true, cancelable: true, deltaY, clientX: spot.x, clientY: spot.y,
      }));
      await wait(150);
    }

    check('turning the wheel over the palette leaves the zoom alone', zoomNow() === before,
      before + ' -> ' + zoomNow());

    // And the canvas still zooms where it should.
    const canvasSpot = d.querySelector('.canvas');
    canvasSpot.dispatchEvent(new w.WheelEvent('wheel', {
      bubbles: true, cancelable: true, deltaY: -240, clientX: 400, clientY: 300,
    }));
    await wait(250);
    check('but the canvas still zooms', zoomNow() !== before, before + ' -> ' + zoomNow());
  }

  report();
}

run().catch((e) => { results.push('FAIL  the checks themselves threw   [' + e.message + ']'); report(); });
`;

// --- The page that drives the app ---------------------------------------

function driverPage(circuitJson) {
  return `<!doctype html><meta charset=utf-8><title>visual check</title>
<style>html,body{margin:0;height:100%}iframe{width:${width}px;height:${height}px;border:0;display:block}</style>
<pre id=results${interact ? '' : ' hidden'}>running</pre>
<iframe id=app></iframe>
<script>
try {
  localStorage.setItem('circuit-data', ${JSON.stringify(circuitJson)});
  localStorage.setItem('darkMode', ${JSON.stringify(String(dark))});
  ${dockEdge ? `localStorage.setItem('moduleDock', ${JSON.stringify(String(dockEdge))});` : ''}
} catch (e) {}

const frame = document.getElementById('app');
frame.src = './index.html';

frame.onload = () => setTimeout(() => {
  if (${interact}) { ${INTERACTION_SCRIPT} ; return; }
  const clicks = ${zoomClicks};
  if (!clicks) return;
  const d = frame.contentDocument, w = frame.contentWindow;
  const buttons = [...d.querySelectorAll('.zoom-control-btn')];
  if (buttons.length < 2) return;
  const button = clicks > 0 ? buttons[buttons.length - 1] : buttons[0];
  let left = Math.abs(clicks);
  (function step() {
    if (left-- <= 0) return;
    button.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    setTimeout(step, 250);
  })();
}, 2000);
</script>`;
}

// --- Serve and shoot -----------------------------------------------------

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json',
};

function serve(dir) {
  const server = createServer((req, res) => {
    const path = join(dir, decodeURIComponent(req.url.split('?')[0]));
    try {
      if (!statSync(path).isFile()) throw new Error('not a file');
      const ext = path.slice(path.lastIndexOf('.'));
      res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream' });
      res.end(readFileSync(path));
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

function chromium() {
  for (const name of ['chromium', 'chromium-browser', 'google-chrome', 'chrome']) {
    try {
      return execSync(`command -v ${name}`, { encoding: 'utf8' }).trim();
    } catch { /* keep looking */ }
  }
  return null;
}

const dist = join(root, 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error('No build found. Run `npm run build` first.');
  process.exit(1);
}

const browser = chromium();
if (!browser) {
  console.error('No chromium found on PATH, so there is nothing to take the picture with.');
  process.exit(1);
}

/**
 * The path the build expects to be served from.
 *
 * Vite is configured with a base path, and the built page asks for its
 * assets by absolute URL. Serve it anywhere else and every one of them is a
 *404, which renders as a perfectly blank page rather than an error.
 */
function basePath() {
  try {
    const config = readFileSync(join(root, 'vite.config.js'), 'utf8');
    const match = /base:\s*['"]([^'"]+)['"]/.exec(config);
    if (match) return match[1].replace(/^\/|\/$/g, '');
  } catch { /* fall through to serving from the root */ }
  return '';
}

const work = mkdtempSync(join(tmpdir(), 'logiclab-visual-'));
const base = basePath();
const site = join(work, 'app');
const appDir = base ? join(site, base) : site;
cpSync(dist, appDir, { recursive: true });
writeFileSync(join(appDir, 'visual-check.html'), driverPage(await buildCircuit(circuitName)));

const server = await serve(site);
const { port } = server.address();
const url = `http://127.0.0.1:${port}/${base ? base + '/' : ''}visual-check.html`;

/**
 * Somewhere the browser is actually allowed to write.
 *
 * A snap-packaged browser is confined: it can only write inside its own
 * directory under the home folder, not to a temporary path and not to the
 * project. The shot is taken there and moved into place afterwards.
 */
function stagingDir() {
  if (browser.includes('/snap/')) {
    const name = browser.split('/').filter(Boolean).pop();
    const snapDir = join(homedir(), 'snap', name, 'common');
    if (existsSync(snapDir)) return mkdtempSync(join(snapDir, 'shot-'));
  }
  return mkdtempSync(join(tmpdir(), 'logiclab-shot-'));
}

const staging = join(stagingDir(), 'shot.png');
// The checks drive the app step by step, with a wait after each one, so
// the time they need grows as more are added. Generous, because running
// out of it reports the app as never having loaded.
const budget = interact ? 30000 : 4000 + Math.abs(zoomClicks) * 300;

// Checking prints its findings; looking produces a picture.
const browserArgs = [
  '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  `--virtual-time-budget=${budget}`,
  `--window-size=${width},${height}`,
  interact ? '--dump-dom' : `--screenshot=${staging}`,
  url,
];

const page = await new Promise((done) => {
  const child = spawn(browser, browserArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  let errors = '';
  child.stdout.on('data', (chunk) => { out += chunk; });
  child.stderr.on('data', (chunk) => { errors += chunk; });
  child.on('exit', () => {
    if (!interact && !existsSync(staging)) {
      console.error('The browser did not produce an image.');
      console.error(errors.split('\n').filter((l) => !/fontconfig/i.test(l)).slice(-5).join('\n'));
    }
    done(out);
  });
});

server.close();

// Take the picture out of the browser's directory before clearing up, or
// there is nothing left to copy.
const shotTaken = existsSync(staging);
if (shotTaken) cpSync(staging, outPath);

rmSync(work, { recursive: true, force: true });
rmSync(dirname(staging), { recursive: true, force: true });

if (interact) {
  const match = /<pre id="results"[^>]*>([\s\S]*?)<\/pre>/.exec(page);
  const lines = match ? match[1].split('\n').map((l) => l.trim()).filter(Boolean) : [];

  if (!lines.length || lines[0] === 'running') {
    console.error('The checks did not finish. The app may not have loaded.');
    process.exit(1);
  }

  const decode = (text) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  lines.forEach((line) => console.log('  ' + decode(line)));

  const failed = lines.filter((l) => l.startsWith('FAIL')).length;
  const skipped = lines.filter((l) => l.startsWith('SKIP')).length;
  console.log(`\n  ${lines.length - failed - skipped} passed, ${failed} failed${skipped ? `, ${skipped} skipped` : ''}`);
  process.exit(failed ? 1 : 0);
}

if (shotTaken) {
  console.log(`${circuitName} circuit, zoom ${zoomClicks >= 0 ? '+' : ''}${zoomClicks}, ${dark ? 'dark' : 'light'} -> ${outPath}`);
} else {
  console.error('The browser did not produce an image.');
  process.exit(1);
}
