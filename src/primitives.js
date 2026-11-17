// Sequential components: latches and flip-flops that come ready made.
//
// Students still build a latch out of gates, because that is the lesson. But
// once they have, nothing is gained by rebuilding it from gates every time a
// register or a counter needs one, and a gate-level flip-flop is fragile:
// it needs a clock slow enough for its feedback to settle, and a reset to
// give it a starting value. These components do the same job as a block.
//
// Each one is an ordinary registry entry. Its behaviour is a function of the
// signals at its input ports and what it remembered last step, the same
// contract every other component uses, so the simulator needs no special
// case for any of them.

import {
  UNKNOWN,
  normalizeSignal,
  invertSignal,
  lookupLogic,
  risingEdge,
} from './signal.js';

// --- Drawing --------------------------------------------------------------
//
// An IC-style box with labelled pins, which is how textbooks draw these.
// Follows the module geometry contract in sim.js: the viewBox dimensions
// equal the declared Size, and a port's x/y is the top-left of its dot, so
// the centre is PORT_CENTER_OFFSET further along.

const PORT_CENTER_OFFSET = 7;

// These components are drawn larger than the plain gates, because they carry
// labelled pins and a name and all of it has to stay readable on the canvas.
// Every dimension is in viewBox units, which the geometry contract makes
// equal to CSS pixels, so a font size here is the size it renders at.
const BOX_WIDTH = 140;
const BODY_LEFT = 25;
const BODY_RIGHT = 115;
const BODY_TOP = 10;
const PIN_SPACING = 20;
const VERTICAL_PADDING = 10;
// A band across the top of the box for the component's name, so it never
// sits on top of the first pin's label.
const TITLE_HEIGHT = 20;
const LABEL_INSET = 7;
// Enough room for the triangle that marks an edge-triggered clock input.
const CLOCK_MARK_WIDTH = 9;

const PIN_FONT = 10;
const NAME_FONT = 11;
// Advance width per character, as a fraction of the font size, used only to
// size the overbar drawn across a negated pin name. Pin names are capitals,
// and a capital in Arial runs about 0.78 of the font size.
const CHAR_WIDTH_RATIO = 0.78;

/** Pin centres, evenly spaced and centred on the pin area. */
function pinCentres(count, centreY) {
  const first = centreY - ((count - 1) * PIN_SPACING) / 2;
  return Array.from({ length: count }, (_, i) => first + i * PIN_SPACING);
}

/** A pin label, with an overbar when the name is written /Q. */
function pinLabel(name, x, y, anchor) {
  const barred = name.startsWith('/');
  const text = barred ? name.slice(1) : name;

  const label = `<text x="${x}" y="${(y + PIN_FONT * 0.34).toFixed(1)}" text-anchor="${anchor}" font-size="${PIN_FONT}" class="gate-pin-label">${text}</text>`;
  if (!barred) return label;

  // Spans the glyphs and sits just clear of their tops. Drawn thinner than
  // the symbol outlines, or at this size it reads as a minus sign rather
  // than a bar over the name.
  const width = text.length * PIN_FONT * CHAR_WIDTH_RATIO;
  const barX = anchor === 'start' ? x : x - width;
  const barY = y - PIN_FONT * 0.62;

  return `${label}<path class="gate-overbar" d="M${barX.toFixed(1)},${barY.toFixed(1)} h${width.toFixed(1)}"/>`;
}

/**
 * Build the artwork, ports and size for one boxed component.
 *
 * `inputs` and `outputs` are pin names in port order. A pin named CLK gets
 * the triangle that marks an edge-triggered input, and its label is moved
 * clear of it.
 */
export function buildBoxVisuals({ name, inputs, outputs }) {
  const pinRows = Math.max(inputs.length, outputs.length, 2);
  const pinAreaHeight = pinRows * PIN_SPACING;
  const bodyHeight = TITLE_HEIGHT + pinAreaHeight;
  const pinAreaCentreY = BODY_TOP + TITLE_HEIGHT + pinAreaHeight / 2;
  const svgHeight = bodyHeight + VERTICAL_PADDING * 2;

  const inputYs = pinCentres(inputs.length, pinAreaCentreY);
  const outputYs = pinCentres(outputs.length, pinAreaCentreY);

  const parts = [
    `<rect class="gate-body" x="${BODY_LEFT}" y="${BODY_TOP}" width="${BODY_RIGHT - BODY_LEFT}" height="${bodyHeight}" rx="4"/>`,
    `<text x="${(BODY_LEFT + BODY_RIGHT) / 2}" y="${BODY_TOP + TITLE_HEIGHT * 0.68}" text-anchor="middle" font-size="${NAME_FONT}" class="gate-name">${name}</text>`,
    // Separates the name from the pins.
    `<path class="gate-divider" d="M${BODY_LEFT},${BODY_TOP + TITLE_HEIGHT} H${BODY_RIGHT}"/>`,
  ];

  inputs.forEach((pin, i) => {
    const y = inputYs[i];
    const isClock = pin === 'CLK';

    if (isClock) {
      parts.push(
        `<path class="gate-line" d="M${BODY_LEFT},${(y - 5).toFixed(1)} L${BODY_LEFT + CLOCK_MARK_WIDTH},${y.toFixed(1)} L${BODY_LEFT},${(y + 5).toFixed(1)}"/>`
      );
    }

    parts.push(
      pinLabel(pin, BODY_LEFT + LABEL_INSET + (isClock ? CLOCK_MARK_WIDTH : 0), y, 'start')
    );
  });

  outputs.forEach((pin, i) => {
    parts.push(pinLabel(pin, BODY_RIGHT - LABEL_INSET, outputYs[i], 'end'));
  });

  return {
    graphic: `
      <svg viewBox="0 0 ${BOX_WIDTH} ${svgHeight}" xmlns="http://www.w3.org/2000/svg">
        ${parts.join('\n        ')}
      </svg>
    `,
    inputPorts: inputYs.map((y) => ({ x: BODY_LEFT - PORT_CENTER_OFFSET, y: y - PORT_CENTER_OFFSET })),
    outputPorts: outputYs.map((y) => ({ x: BODY_RIGHT - PORT_CENTER_OFFSET, y: y - PORT_CENTER_OFFSET })),
    // Must match the viewBox above exactly, or the art letterboxes away
    // from its ports -- see the geometry contract at the top of sim.js.
    size: { width: BOX_WIDTH, height: svgHeight },
  };
}

// --- Next-state tables ----------------------------------------------------
//
// Written as truth tables over the data inputs and the value currently held,
// so lookupLogic resolves unknown inputs the same way it does for a gate: an
// unknown that cannot change the answer does not make the answer unknown.

// J, K, held -> next
const JK_NEXT = {
  '0,0,0': 0, '0,0,1': 1,   // both low: hold
  '0,1,0': 0, '0,1,1': 0,   // K alone: clear
  '1,0,0': 1, '1,0,1': 1,   // J alone: set
  '1,1,0': 1, '1,1,1': 0,   // both high: toggle
};

// T, held -> next
const T_NEXT = {
  '0,0': 0, '0,1': 1,       // low: hold
  '1,0': 1, '1,1': 0,       // high: toggle
};

// --- Behaviour ------------------------------------------------------------

/** What a flip-flop drives and remembers, given the value it now holds. */
function stored(q, clock) {
  return { State: [q, invertSignal(q)], memory: { q, clock } };
}

/**
 * The part every edge-triggered flip-flop shares.
 *
 * The reset is asynchronous: it does not wait for a clock edge, which is
 * what lets a student give a flip-flop a starting value. Without one, a
 * flip-flop wired to toggle has no defined state, because its input is its
 * own output and nothing ever says what it should start as.
 *
 * `capture(held)` says what to store when an edge arrives.
 */
function onRisingEdge({ clock, reset, memory, capture }) {
  const held = normalizeSignal(memory?.q);

  if (reset === 1) return stored(0, clock);
  if (reset === UNKNOWN) return stored(UNKNOWN, clock);

  const edge = risingEdge(memory?.clock, clock);
  if (edge === true) return stored(capture(held), clock);
  if (edge === false) return stored(held, clock);

  // Whether an edge happened is unknown, because the clock is. If capturing
  // would store what is already held, the answer is the same either way.
  const captured = capture(held);
  return stored(captured === held ? held : UNKNOWN, clock);
}

function dLatchBehaviour({ inputs, memory }) {
  const [data, enable] = inputs;
  const held = normalizeSignal(memory?.q);

  // Transparent while enabled, holding while not.
  if (enable === 1) return { State: [data, invertSignal(data)], memory: { q: data } };
  if (enable === 0) return { State: [held, invertSignal(held)], memory: { q: held } };

  // Enable is unknown, so whether it is transparent is unknown too. Same
  // answer either way when the data already matches what is held.
  const q = normalizeSignal(data) === held ? held : UNKNOWN;
  return { State: [q, invertSignal(q)], memory: { q } };
}

function dFlipFlopBehaviour({ inputs, memory }) {
  const [data, clock, reset] = inputs;
  return onRisingEdge({ clock, reset, memory, capture: () => normalizeSignal(data) });
}

function jkFlipFlopBehaviour({ inputs, memory }) {
  const [j, k, clock, reset] = inputs;
  return onRisingEdge({
    clock,
    reset,
    memory,
    capture: (held) => lookupLogic(JK_NEXT, [j, k, held]),
  });
}

function tFlipFlopBehaviour({ inputs, memory }) {
  const [toggle, clock, reset] = inputs;
  return onRisingEdge({
    clock,
    reset,
    memory,
    capture: (held) => lookupLogic(T_NEXT, [toggle, held]),
  });
}

// --- Registry entries -----------------------------------------------------

function boxed({ name, label, inputs, outputs, behaviour }) {
  const visuals = buildBoxVisuals({ name: label, inputs, outputs });

  return [name, {
    Behaviour: behaviour,
    Logic: null,
    Graphic: visuals.graphic,
    Size: visuals.size,
    INPUT_PORTS: visuals.inputPorts,
    OUTPUT_PORTS: visuals.outputPorts,
    Categories: ['Latches and Flip-flops'],
  }];
}

/** The components this file contributes, ready to merge into the registry. */
export const SEQUENTIAL_PRIMITIVES = Object.fromEntries([
  boxed({
    name: 'DLATCH',
    label: 'D latch',
    inputs: ['D', 'E'],
    outputs: ['Q', '/Q'],
    behaviour: dLatchBehaviour,
  }),
  boxed({
    name: 'DFF',
    label: 'D flip-flop',
    inputs: ['D', 'CLK', 'R'],
    outputs: ['Q', '/Q'],
    behaviour: dFlipFlopBehaviour,
  }),
  boxed({
    name: 'JKFF',
    label: 'JK flip-flop',
    inputs: ['J', 'K', 'CLK', 'R'],
    outputs: ['Q', '/Q'],
    behaviour: jkFlipFlopBehaviour,
  }),
  boxed({
    name: 'TFF',
    label: 'T flip-flop',
    inputs: ['T', 'CLK', 'R'],
    outputs: ['Q', '/Q'],
    behaviour: tFlipFlopBehaviour,
  }),
]);
