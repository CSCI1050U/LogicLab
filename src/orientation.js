// Which way a component faces.
//
// A component is drawn and its ports are placed as though it faced east:
// signals arrive on its left and leave on its right. Turning it is a
// rotation of that one drawing, by a quarter turn for each compass point,
// so there is still only one piece of artwork per component and only one
// set of port positions to keep right.
//
// What a facing changes is geometry, not behaviour. Port order is
// untouched -- input 0 is still input 0, wherever it has moved to -- so a
// wire, which is held by port index, stays on the port it was drawn to.
//
// Nothing here imports the engine or Vue.

import { resolveDefinition } from './gates.js';

export const FACINGS = ['north', 'east', 'south', 'west'];
export const DEFAULT_FACING = 'east';

/** Clockwise, from the drawing as it is stored. */
const ANGLES = { east: 0, south: 90, west: 180, north: 270 };

const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' };
const ACROSS = {
  north: ['east', 'west'],
  south: ['east', 'west'],
  east: ['north', 'south'],
  west: ['north', 'south'],
};

export function normalizeFacing(value) {
  return FACINGS.includes(value) ? value : DEFAULT_FACING;
}

export function facingAngle(facing) {
  return ANGLES[normalizeFacing(facing)];
}

/** Round to one decimal, so rotated ports do not carry long fractions. */
function round(value) {
  return Number(value.toFixed(1));
}

/**
 * Turn a point inside a box of `width` by `height`.
 *
 * Clockwise, and into the box the rotation produces: a quarter turn swaps
 * the box's dimensions, so a point's new home is measured against the
 * dimension it has moved on to.
 */
function rotatePoint(x, y, width, height, facing) {
  switch (normalizeFacing(facing)) {
    case 'south': return { x: height - y, y: x };
    case 'west': return { x: width - x, y: height - y };
    case 'north': return { x: y, y: width - x };
    default: return { x, y };
  }
}

/** A quarter turn swaps the box's width and height. */
export function rotateSize(size, facing) {
  const turned = normalizeFacing(facing);
  if (turned === 'east' || turned === 'west') return { ...size };
  return { width: size.height, height: size.width };
}

/**
 * Where the artwork has to be moved to after it is turned.
 *
 * Rotating about the origin takes the drawing off the box, so each turn is
 * followed by a shift that brings it back. Written as an SVG transform,
 * read right to left: turn, then move.
 */
export function symbolTransform(size, facing) {
  switch (normalizeFacing(facing)) {
    case 'south': return `translate(${size.height},0) rotate(90)`;
    case 'west': return `translate(${size.width},${size.height}) rotate(180)`;
    case 'north': return `translate(0,${size.width}) rotate(-90)`;
    default: return '';
  }
}

/**
 * A port's position records the top left of its dot, so it is the dot's
 * centre that is turned, and the corner worked back out afterwards.
 */
function rotatePorts(ports, size, facing, centreOffset) {
  return (ports || []).map((port) => {
    const centre = rotatePoint(
      port.x + centreOffset,
      port.y + centreOffset,
      size.width,
      size.height,
      facing
    );
    return { x: round(centre.x - centreOffset), y: round(centre.y - centreOffset) };
  });
}

// Turning a component is arithmetic on a handful of points, but it is asked
// for on every redraw, for every component and again for every wire end. So
// each turned definition is worked out once and kept.
//
// Kept against the definition it came from, and thrown away if that
// definition is rebuilt -- which is what happens when a custom module is
// edited, and what would otherwise leave a stale drawing on the canvas.
const turned = new WeakMap();

function cacheFor(definition) {
  const held = turned.get(definition);
  if (
    held &&
    held.inputs === definition.INPUT_PORTS &&
    held.outputs === definition.OUTPUT_PORTS &&
    held.size === definition.Size
  ) {
    return held.byFacing;
  }

  const fresh = {
    inputs: definition.INPUT_PORTS,
    outputs: definition.OUTPUT_PORTS,
    size: definition.Size,
    byFacing: new Map(),
  };
  turned.set(definition, fresh);
  return fresh.byFacing;
}

/**
 * One component's definition, turned to face a given way.
 *
 * The artwork is left alone: it is the same drawing either way, and the
 * canvas turns it with a transform. What changes here is everything that
 * is measured in numbers -- the box and the ports -- because those are
 * read by the router and the canvas alike, and they have to agree.
 */
export function applyFacing(definition, facing, centreOffset = 7) {
  const turnedTo = normalizeFacing(facing);
  if (!definition || turnedTo === DEFAULT_FACING) return definition;
  // A junction on a wire is a dot. There is no way round for it to face.
  if (definition.isWirePort) return definition;

  const byFacing = cacheFor(definition);
  if (byFacing.has(turnedTo)) return byFacing.get(turnedTo);

  const size = definition.Size || { width: 100, height: 60 };
  const built = {
    ...definition,
    Facing: turnedTo,
    Size: rotateSize(size, turnedTo),
    INPUT_PORTS: rotatePorts(definition.INPUT_PORTS, size, turnedTo, centreOffset),
    OUTPUT_PORTS: rotatePorts(definition.OUTPUT_PORTS, size, turnedTo, centreOffset),
  };

  byFacing.set(turnedTo, built);
  return built;
}

/** The definition to draw and simulate one placed component with. */
export function resolveNodeDefinition(node, truthTable) {
  return applyFacing(resolveDefinition(node, truthTable), node?.Facing);
}

// --- Where a label goes ---------------------------------------------------

/** Which side of its box a port sits on. */
export function portSide(size, port) {
  const dx = port.x - size.width / 2;
  const dy = port.y - size.height / 2;

  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'bottom' : 'top';
}

/** Compass points named as sides of the box on screen. */
const AS_SIDE = { north: 'top', east: 'right', south: 'bottom', west: 'left' };

/** The sides of a component's box that no port sits on. */
export function freeLabelSides(definition) {
  const size = definition?.Size || { width: 100, height: 60 };
  const ports = [...(definition?.INPUT_PORTS || []), ...(definition?.OUTPUT_PORTS || [])];
  const taken = new Set(
    ports
      .filter((port) => port && typeof port.x === 'number' && typeof port.y === 'number')
      .map((port) => portSide(size, port))
  );

  return ['top', 'right', 'bottom', 'left'].filter((side) => !taken.has(side));
}

/**
 * Where a label goes when nobody has said.
 *
 * Out of the way of the wires, which means a side with no port on it. The
 * sides along the way the component faces are tried first, because that is
 * where a component with one port has its free side: an input facing east
 * has its port to the east, so its label goes west; an output facing east
 * has its port to the west, so its label goes east. Behind comes before in
 * front, so an input is labelled behind itself rather than across the wire
 * leaving it.
 *
 * A gate has ports both ahead and behind, so for one the choice falls
 * through to the sides across from the way it faces.
 */
export function defaultLabelSide(definition, facing) {
  const turnedTo = normalizeFacing(facing);
  const preferred = [OPPOSITE[turnedTo], turnedTo, ...ACROSS[turnedTo]].map((point) => AS_SIDE[point]);
  const free = freeLabelSides(definition);

  return preferred.find((side) => free.includes(side)) || preferred[0];
}

/**
 * Turn a rectangle with the component it is measured on.
 *
 * `size` is the box the rectangle was measured in, before the turn. Used
 * for the artwork's own extent, which is measured as it was drawn and has
 * to be read in the box the turn produces.
 */
export function rotateBox(box, size, facing) {
  const corners = [
    rotatePoint(box.x, box.y, size.width, size.height, facing),
    rotatePoint(box.x + box.width, box.y + box.height, size.width, size.height, facing),
  ];

  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);

  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.abs(xs[0] - xs[1]),
    height: Math.abs(ys[0] - ys[1]),
  };
}
