// The plain logic gates, drawn for however many inputs they are given.
//
// A gate's input count is a property of the instance, not of the type: one
// AND on the canvas can take two inputs and the next one six, and both are
// the same registry entry. That matters as soon as a circuit is built from
// minterms, where a product term needs one AND input per literal and the
// sum needs one OR input per term.
//
// So the artwork, the ports and the box size are generated from the count
// rather than written out once. buildGateVisuals() is the only thing that
// knows a gate's shape; resolveDefinition() is what every part of the app
// calls to get the right geometry for a particular node.
//
// Generated art obeys the module geometry contract in sim.js: the viewBox
// matches the declared Size, a port's x/y is the top-left of its dot, and
// anything drawn outside the body is a closed, filled shape.
//
// Nothing here imports the engine or Vue, so the shapes can be generated
// and checked on their own.

import { UNKNOWN, normalizeSignal, invertSignal } from './signal.js';

// --- Dimensions -----------------------------------------------------------
//
// Every number below is in viewBox units, which the geometry contract makes
// equal to CSS pixels. At two inputs these reproduce the hand-drawn symbols
// the app shipped with, pixel for pixel.

const PORT_CENTER_OFFSET = 7;

const BOX_WIDTH = 100;
const BODY_TOP = 10;
const VERTICAL_PADDING = 10;

/** Centre-to-centre spacing of input leads. */
const PITCH = 20;

export const DEFAULT_INPUT_COUNT = 2;
export const MIN_INPUT_COUNT = 1;
export const MAX_INPUT_COUNT = 12;

// AND: a flat back, a flat top and bottom, and a rounded nose. The nose is
// a semicircle at two inputs and keeps that radius as the gate grows, so a
// tall AND gains a straight right edge rather than ballooning sideways.
const AND_BACK_X = 20;
const AND_SHOULDER_X = 50;
const AND_RADIUS = 20;
const AND_NOSE_X = AND_SHOULDER_X + AND_RADIUS;

// OR: a curved back and two long sides meeting at a point.
const OR_BACK_X = 15;
const OR_NOSE_X = 72;
// How far the back curve bows out at its deepest, at the default height.
// A taller gate bows out further, up to a limit, or the back of a twelve
// input gate would read as a straight line.
const OR_BOW = 8;
const OR_BOW_LIMIT = 3;

// Each side is a curve from a back corner to the nose, shaped by two
// control points.
//
// The first is placed relative to the line between those two points: a
// fraction of the way along it, and a fixed distance out from it. That is
// what keeps the silhouette an OR gate at any height. Placing it at a
// fixed spot instead, as the two-input artwork did, leaves a tall gate
// bulging out near the shoulders and curving back in -- a crescent rather
// than a gate.
const OR_SIDE_ALONG = 0.4273;
const OR_SIDE_BULGE = 8;

// The second control sits a fixed distance from the nose, at any height,
// which is what keeps the point equally sharp on a tall gate.
const OR_NOSE_CONTROL_BACK = 8;
const OR_NOSE_CONTROL_RISE = 11;

// XOR: a second curve parallel to the back, drawn as a filled band.
const XOR_OUTER_OFFSET = 10;
const XOR_INNER_OFFSET = 5;

// The inversion bubble sits tangent to the nose; the output lead starts
// clear of it, so the mark that makes the gate inverting stays visible.
const BUBBLE_RADIUS = 5;
const BUBBLE_LEAD = 15;

// --- Helpers --------------------------------------------------------------

/** Round to one decimal, and drop a trailing .0, so paths stay readable. */
function n(value) {
  return Number(value.toFixed(1));
}

export function clampInputCount(value) {
  const count = Math.round(Number(value));
  if (!Number.isFinite(count)) return DEFAULT_INPUT_COUNT;
  return Math.max(MIN_INPUT_COUNT, Math.min(MAX_INPUT_COUNT, count));
}

/**
 * How tall the gate's body is.
 *
 * Never shorter than two leads' worth, so a one-input gate is drawn at the
 * familiar size with its single lead centred rather than as a half-height
 * stub.
 */
function bodyHeight(inputCount) {
  return Math.max(inputCount, 2) * PITCH;
}

/** Lead centres, evenly spaced and centred on the body. */
function leadCentres(count, centreY) {
  const first = centreY - ((count - 1) * PITCH) / 2;
  return Array.from({ length: count }, (_, i) => first + i * PITCH);
}

// --- Shapes ---------------------------------------------------------------
//
// Each builder returns the body outline, where the output lead leaves it,
// and where an input lead at a given height meets it. The back of an OR is
// curved, so its leads meet it at different depths.

function andShape(top, bottom) {
  const r = AND_RADIUS;
  return {
    parts: [
      `<path class="gate-body" d="M${AND_BACK_X},${n(top)} H${AND_SHOULDER_X}` +
        ` A${r},${r} 0 0 1 ${AND_NOSE_X},${n(top + r)}` +
        ` V${n(bottom - r)}` +
        ` A${r},${r} 0 0 1 ${AND_SHOULDER_X},${n(bottom)} H${AND_BACK_X} Z"/>`,
    ],
    noseX: AND_NOSE_X,
    backXAt: () => AND_BACK_X,
  };
}

/**
 * The back of an OR gate: a quadratic between its two corners.
 *
 * The control point sits twice the bow out from them, which puts the
 * deepest point of the curve exactly `bow` to the right of the corners.
 * Returned as a segment to append to a path already at the starting
 * corner, not as a path of its own.
 */
function orBackSegment(to, centreY, bow, offset = 0) {
  const x = OR_BACK_X - offset;
  return `Q${n(x + 2 * bow)},${n(centreY)} ${n(x)},${n(to)}`;
}

/** Where an input lead at height y meets the back curve. */
function orBackXAt(y, top, bottom, bow) {
  // The curve's y runs linearly with its parameter, because the control
  // point sits at the midpoint height, so the parameter is just how far up
  // the lead is. The x it gives is the corner plus the bow, scaled by how
  // near the middle that is.
  const t = (y - bottom) / (top - bottom);
  return OR_BACK_X + 4 * bow * t * (1 - t);
}

/**
 * The control point that shapes the top side, between the back corner and
 * the nose: along the line joining them, then out from it.
 */
function orSideControl(top, centreY) {
  const dx = OR_NOSE_X - OR_BACK_X;
  const dy = centreY - top;
  const length = Math.hypot(dx, dy);

  const alongX = dx / length;
  const alongY = dy / length;
  // The normal that points away from the body on the upper side.
  const outX = alongY;
  const outY = -alongX;

  return {
    x: OR_BACK_X + alongX * OR_SIDE_ALONG * length + outX * OR_SIDE_BULGE,
    y: top + alongY * OR_SIDE_ALONG * length + outY * OR_SIDE_BULGE,
  };
}

function orShape(top, bottom, bow) {
  const centreY = (top + bottom) / 2;
  const side = orSideControl(top, centreY);

  return {
    parts: [
      `<path class="gate-body" d="M${OR_BACK_X},${n(top)}` +
        ` C${n(side.x)},${n(side.y)}` +
        ` ${n(OR_NOSE_X - OR_NOSE_CONTROL_BACK)},${n(centreY - OR_NOSE_CONTROL_RISE)}` +
        ` ${OR_NOSE_X},${n(centreY)}` +
        // The lower side is the upper one mirrored about the middle.
        ` C${n(OR_NOSE_X - OR_NOSE_CONTROL_BACK)},${n(centreY + OR_NOSE_CONTROL_RISE)}` +
        ` ${n(side.x)},${n(2 * centreY - side.y)}` +
        ` ${OR_BACK_X},${n(bottom)}` +
        ` ${orBackSegment(top, centreY, bow)} Z"/>`,
    ],
    noseX: OR_NOSE_X,
    backXAt: (y) => orBackXAt(y, top, bottom, bow),
  };
}

function xorShape(top, bottom, bow) {
  const base = orShape(top, bottom, bow);
  const centreY = (top + bottom) / 2;
  const outerX = OR_BACK_X - XOR_OUTER_OFFSET;
  const innerX = OR_BACK_X - XOR_INNER_OFFSET;

  // A band, not a line: a bare stroke in the gate colour nearly vanishes
  // against a dark canvas, which is why the second curve is filled. Drawn
  // down its outer edge and back up its inner one, so the two curves close
  // into one shape.
  return {
    parts: [
      ...base.parts,
      `<path class="gate-body" d="M${n(outerX)},${n(top)}` +
        ` ${orBackSegment(bottom, centreY, bow, XOR_OUTER_OFFSET)}` +
        ` L${n(innerX)},${n(bottom)}` +
        ` ${orBackSegment(top, centreY, bow, XOR_INNER_OFFSET)} Z"/>`,
    ],
    noseX: OR_NOSE_X,
    backXAt: (y) => base.backXAt(y) - XOR_OUTER_OFFSET,
  };
}

const SHAPES = {
  and: (top, bottom) => andShape(top, bottom),
  or: (top, bottom, bow) => orShape(top, bottom, bow),
  xor: (top, bottom, bow) => xorShape(top, bottom, bow),
};

// --- Behaviour ------------------------------------------------------------
//
// Written as a reduction over the inputs rather than a truth table, because
// a table for twelve inputs would hold four thousand rows and the lookup
// that resolves unknowns walks every combination of them.
//
// Unknowns are resolved the same way a table lookup resolves them: an
// unknown that cannot change the answer does not make the answer unknown.
// An AND with one input low is low whatever the others do.

const REDUCERS = {
  // Low if any input is low. Otherwise unknown if anything is unknown.
  and: (inputs) => {
    if (inputs.includes(0)) return 0;
    return inputs.includes(UNKNOWN) ? UNKNOWN : 1;
  },

  // High if any input is high.
  or: (inputs) => {
    if (inputs.includes(1)) return 1;
    return inputs.includes(UNKNOWN) ? UNKNOWN : 0;
  },

  // Odd parity: high when an odd number of inputs are high. Every input
  // matters, so a single unknown makes the answer unknown.
  xor: (inputs) => {
    if (inputs.includes(UNKNOWN)) return UNKNOWN;
    return inputs.reduce((parity, value) => parity ^ value, 0);
  },
};

/**
 * The gates whose input count can be changed, and how each one is drawn and
 * evaluated.
 *
 * Listed in the order they appear in the palette: the plain ones first,
 * then the same three negated, so a gate and its opposite are a fixed
 * distance apart.
 */
export const SCALABLE_GATES = {
  AND: { shape: 'and', logic: 'and', inverting: false },
  OR: { shape: 'or', logic: 'or', inverting: false },
  XOR: { shape: 'xor', logic: 'xor', inverting: false },
  NAND: { shape: 'and', logic: 'and', inverting: true },
  NOR: { shape: 'or', logic: 'or', inverting: true },
  XNOR: { shape: 'xor', logic: 'xor', inverting: true },
};

export function isScalableGate(truth) {
  return Object.prototype.hasOwnProperty.call(SCALABLE_GATES, truth);
}

function gateBehaviour({ inputs, definition }) {
  const gate = SCALABLE_GATES[definition.GateName];
  if (!gate) return { State: UNKNOWN };

  const signals = inputs.map(normalizeSignal);
  const result = REDUCERS[gate.logic](signals);

  return { State: gate.inverting ? invertSignal(result) : result };
}

// --- Building -------------------------------------------------------------

/**
 * Artwork, ports and size for one gate at one input count.
 *
 * Growth is anchored to the top of the box: input 0 stays exactly where it
 * was, the new leads appear below it, and only the output moves. That keeps
 * the component still on the canvas, because its stored position is the top
 * left of this box, and it leaves one wire to follow the change instead of
 * all of them.
 */
export function buildGateVisuals(name, inputCount) {
  const gate = SCALABLE_GATES[name];
  if (!gate) throw new Error(`${name} is not a gate whose inputs can be changed`);

  const count = clampInputCount(inputCount);
  const height = bodyHeight(count);
  const top = BODY_TOP;
  const bottom = top + height;
  const centreY = top + height / 2;

  // A taller gate bows out further, so its back still reads as a curve.
  const bow = OR_BOW * Math.min(height / (DEFAULT_INPUT_COUNT * PITCH), OR_BOW_LIMIT);

  const shape = SHAPES[gate.shape](top, bottom, bow);
  const parts = [...shape.parts];

  const outputCentreX = gate.inverting ? shape.noseX + BUBBLE_LEAD : shape.noseX;
  if (gate.inverting) {
    parts.push(
      `<circle class="gate-body" cx="${n(shape.noseX + BUBBLE_RADIUS)}" cy="${n(centreY)}" r="${BUBBLE_RADIUS}"/>`
    );
  }

  const svgHeight = height + VERTICAL_PADDING * 2;

  return {
    graphic: `
      <svg viewBox="0 0 ${BOX_WIDTH} ${svgHeight}" xmlns="http://www.w3.org/2000/svg">
        ${parts.join('\n        ')}
      </svg>
    `,
    inputPorts: leadCentres(count, centreY).map((y) => ({
      x: n(shape.backXAt(y) - PORT_CENTER_OFFSET),
      y: n(y - PORT_CENTER_OFFSET),
    })),
    outputPorts: [{ x: n(outputCentreX - PORT_CENTER_OFFSET), y: n(centreY - PORT_CENTER_OFFSET) }],
    size: { width: BOX_WIDTH, height: svgHeight },
  };
}

/** A complete registry entry for a gate at a given input count. */
function gateDefinition(name, inputCount) {
  const visuals = buildGateVisuals(name, inputCount);

  return {
    GateName: name,
    Behaviour: gateBehaviour,
    // The behaviour above does the work. A truth table is not carried,
    // because one wide enough for twelve inputs is not worth holding.
    Logic: null,
    Graphic: visuals.graphic,
    Size: visuals.size,
    INPUT_PORTS: visuals.inputPorts,
    OUTPUT_PORTS: visuals.outputPorts,
    Categories: ['Basic Gates'],
  };
}

/** The registry entries for the gates as they appear in the palette. */
export const GATE_PRIMITIVES = Object.fromEntries(
  Object.keys(SCALABLE_GATES).map((name) => [name, gateDefinition(name, DEFAULT_INPUT_COUNT)])
);

// Variants are built once and reused. A gate at a given input count is
// always drawn the same way, and the canvas asks for its geometry on every
// redraw, so building the artwork afresh each time would be wasted work.
const variants = new Map();

function gateVariant(name, inputCount) {
  const key = `${name}:${inputCount}`;
  if (!variants.has(key)) variants.set(key, gateDefinition(name, inputCount));
  return variants.get(key);
}

/**
 * The definition to use for one placed component.
 *
 * Everything that reads a component's ports, size or artwork goes through
 * here rather than reading the registry directly, because for a gate those
 * depend on the node's own input count. For everything else this hands back
 * the registry entry untouched.
 */
export function resolveDefinition(node, truthTable) {
  const definition = truthTable?.[node?.Truth];
  if (!definition) return definition;
  if (!isScalableGate(node.Truth)) return definition;

  const count = clampInputCount(node.InputCount ?? DEFAULT_INPUT_COUNT);
  if (count === DEFAULT_INPUT_COUNT) return definition;

  return gateVariant(node.Truth, count);
}
