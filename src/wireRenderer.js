// Turning wires into something drawable.
//
// Everything here is in world coordinates. The canvas draws wires inside
// the same transformed group as the components, so there is one conversion
// to the screen, applied by the browser, and none in this file.

import {
  getActiveWires,
  getActiveSystem,
  TRUTHTABLE,
  CANVAS_VIEW,
  getModuleSize,
  worldToScreen,
  screenToWorld,
} from './sim.js';
import { resolveNodeDefinition, normalizeFacing } from './orientation.js';
import { planRoute, pathFromPoints, pointAt, totalLength, spreadChannels, OBSTACLE_MARGIN } from './routing.js';

/** Corner rounding, in world units. */
const CORNER_RADIUS = 10;

/**
 * How close the pointer has to be to a wire for its branch dot to appear,
 * and how far that dot keeps away from the ends and the midpoint control.
 * Both are in world units, so they scale with the canvas like everything
 * else drawn on it.
 */
const BRANCH_REACH = 30;
const BRANCH_CLEARANCE = 20;

/** How far a branch keeps away from a corner, which has its own gesture. */
const CORNER_CLEARANCE = 16;

/** A junction on a wire, as opposed to a component with ports. */
function isJunction(gate, truthTable) {
  return !!(gate && resolveNodeDefinition(gate, truthTable)?.isWirePort);
}

/** Is this component turned so that its ports face up or down? */
function facesUpOrDown(gate) {
  const facing = normalizeFacing(gate?.Facing);
  return facing === 'north' || facing === 'south';
}

/**
 * What the router needs to know about one end of a wire.
 *
 * `junction` says the end is a dot on a wire rather than a port, so the
 * wire may leave it at any angle. `up` says the end is a port on a
 * component turned to face north or south, so the wire leaves it going up
 * or down. A junction is never `up`: it has no facing of its own.
 */
export function endOf(gate, truthTable) {
  const junction = isJunction(gate, truthTable);
  return { junction, up: !junction && facesUpOrDown(gate) };
}

/**
 * What the router needs to know about both ends of a wire.
 *
 * Shared, because the router measures a wire's bend from where a wire with
 * no bend would sit, and whoever records a bend has to measure from the
 * same place. It is also what the preview reads while a wire is being
 * drawn, so the shape under the pointer is the shape it will land in.
 * Judged differently anywhere and the wire jumps when it is let go.
 */
export function routeEnds(wire, system, truthTable) {
  const from = endOf(system[wire.source.moduleKey], truthTable);
  const to = endOf(system[wire.target.moduleKey], truthTable);

  return {
    fromJunction: from.junction,
    toJunction: to.junction,
    upOut: from.up,
    upIn: to.up,
  };
}

function getPortAnchorOffset(gate, truthTable) {
  return resolveNodeDefinition(gate, truthTable)?.isWirePort ? 5 : 7;
}

function sourcePortValue(wire, system) {
  const srcGate = system[wire.source.moduleKey];
  if (!srcGate) return null;

  const state = srcGate.State;
  if (Array.isArray(state)) {
    return state[wire.source?.portIndex ?? 0];
  }
  return state;
}

function isSourcePortActive(wire, system) {
  return Number(sourcePortValue(wire, system)) === 1;
}

// A wire carries nothing known when the thing driving it has no value yet:
// an unset latch, or a gate whose own inputs are unwired. Drawn the same as
// a low signal it would read as a deliberate 0, so it gets its own look.
function isSourcePortUnknown(wire, system) {
  const value = sourcePortValue(wire, system);
  return value !== 0 && value !== 1;
}

function portWorldPos(moduleKey, portIndex, side, system, truthTable) {
  const gate = system[moduleKey];
  if (!gate) return null;

  // Not truthTable[gate.Truth]: a gate's ports depend on how many inputs
  // this particular gate was given.
  const ports = resolveNodeDefinition(gate, truthTable)?.[side] || [];
  const port = ports[portIndex];
  if (!port) return null;

  const anchor = getPortAnchorOffset(gate, truthTable);
  return {
    x: gate.Position.x + port.x + anchor,
    y: gate.Position.y + port.y + anchor,
  };
}

export function getOutputPortWorldPos(moduleKey, portIndex, system, truthTable) {
  return portWorldPos(moduleKey, portIndex, 'OUTPUT_PORTS', system, truthTable);
}

export function getInputPortWorldPos(moduleKey, portIndex, system, truthTable) {
  return portWorldPos(moduleKey, portIndex, 'INPUT_PORTS', system, truthTable);
}

export function getOutputPortScreenPos(moduleKey, portIndex, system, truthTable) {
  const world = getOutputPortWorldPos(moduleKey, portIndex, system, truthTable);
  return world ? worldToScreen(world.x, world.y) : null;
}

export function getInputPortScreenPos(moduleKey, portIndex, system, truthTable) {
  const world = getInputPortWorldPos(moduleKey, portIndex, system, truthTable);
  return world ? worldToScreen(world.x, world.y) : null;
}

/**
 * The components a wire should route around, in world coordinates.
 *
 * Wire ports are junctions sitting on wires rather than things in the way,
 * so they are not obstacles.
 */
export function collectObstacles(system, truthTable) {
  const rects = [];

  for (const [key, gate] of Object.entries(system)) {
    const definition = resolveNodeDefinition(gate, truthTable);
    if (!definition || definition.isWirePort) continue;

    const size = getModuleSize(definition);
    rects.push({
      key,
      x: gate.Position.x,
      y: gate.Position.y,
      width: size.width,
      height: size.height,
    });
  }

  return rects;
}

/**
 * Find the point on a wire nearest the pointer, for the branch dot.
 *
 * Returns null when the pointer is too far away, or too near one of the
 * controls the dot would otherwise sit on top of.
 */
export function computeCursorDot(points, pointerX, pointerY, corners = []) {
  const total = totalLength(points);
  if (total < BRANCH_CLEARANCE * 2) return null;

  let bestT = 0;
  let bestDistance = Infinity;
  const steps = 200;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const point = pointAt(points, t);
    const distance = (point.x - pointerX) ** 2 + (point.y - pointerY) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      bestT = t;
    }
  }

  if (Math.sqrt(bestDistance) > BRANCH_REACH) return null;

  const snap = pointAt(points, bestT);

  // Keep clear of the corners, which are for moving the wire rather than
  // branching from it. Only the corners, though: the straight runs between
  // them all branch, so the whole length of a wire is useful.
  for (const corner of corners) {
    if (Math.hypot(snap.x - corner.x, snap.y - corner.y) < CORNER_CLEARANCE) return null;
  }

  const margin = BRANCH_CLEARANCE / total;
  if (bestT < margin || bestT > 1 - margin) return null;

  return { x: snap.x, y: snap.y, t: bestT };
}

export function computeRenderedWire(wire, system, truthTable, isHovered = false, pointerPos = null, obstacles = null, channel = null) {
  const start = getOutputPortWorldPos(wire.source.moduleKey, wire.source.portIndex, system, truthTable);
  const end = getInputPortWorldPos(wire.target.moduleKey, wire.target.portIndex, system, truthTable);
  if (!start || !end) return null;

  // A wire always touches the components at its own ends, so those two are
  // never obstacles for it.
  const all = obstacles || collectObstacles(system, truthTable);
  const inTheWay = all.filter(
    (rect) => rect.key !== wire.source.moduleKey && rect.key !== wire.target.moduleKey
  );

  const route = planRoute(start, end, {
    obstacles: inTheWay,
    bend: wire.bend,
    channel,
    ...routeEnds(wire, system, truthTable),
  });

  // The pointer arrives in screen coordinates; everything else here is in
  // the circuit's own.
  const pointer = pointerPos ? screenToWorld(pointerPos.x, pointerPos.y) : null;

  const cursorDot = isHovered && pointer
    ? computeCursorDot(route.points, pointer.x, pointer.y, route.corners)
    : null;

  return {
    wireId: wire.id,
    // State only -- the colour for it lives in CSS (.wire-path and friends).
    active: isSourcePortActive(wire, system),
    unknown: isSourcePortUnknown(wire, system),
    path: pathFromPoints(route.points, CORNER_RADIUS),
    midX: route.midX,
    midY: route.midY,
    shape: route.shape,
    placedByHand: route.placedByHand,
    // The bends that can be dragged. Everywhere else on the wire branches.
    corners: route.corners,
    points: route.points,
    cursorDot,
    source: wire.source,
    target: wire.target,
  };
}

export function getAllRenderedWires(hoveredWireId = null, pointerPos = null) {
  const wires = getActiveWires();
  const system = getActiveSystem();

  // Gathered once rather than per wire: every wire routes around the same
  // set of components.
  const obstacles = collectObstacles(system, TRUTHTABLE);

  const all = Object.values(wires);

  // Route everything first, then settle the wires that run along a channel
  // against each other in one pass. Letting each wire choose from where the
  // others had landed meant one wire moving changed the next one's choice,
  // and the whole set re-settled on every pointer move.
  const first = all.map((wire) => {
    const isHovered = wire.id === hoveredWireId;
    return {
      wire,
      isHovered,
      result: computeRenderedWire(
        wire, system, TRUTHTABLE, isHovered, isHovered ? pointerPos : null, obstacles
      ),
    };
  });

  // Only wires that go around have a channel to share.
  const sharing = first.filter((entry) => entry.result && entry.result.points.length > 4);

  const settled = spreadChannels(
    sharing.map((entry) => ({ y: entry.result.midY, fixed: entry.result.placedByHand }))
  );

  sharing.forEach((entry, i) => {
    if (settled[i] === entry.result.midY) return;

    // Only the wires that had to move are drawn again.
    entry.result = computeRenderedWire(
      entry.wire, system, TRUTHTABLE, entry.isHovered,
      entry.isHovered ? pointerPos : null, obstacles, settled[i]
    );
  });

  return first.map((entry) => entry.result).filter(Boolean);
}

/** How far along a wire a screen point falls, as a fraction of its length. */
export function findNearestT(wireId, screenX, screenY) {
  const wire = getActiveWires()[wireId];
  if (!wire) return 0.5;

  const rendered = computeRenderedWire(wire, getActiveSystem(), TRUTHTABLE, false);
  if (!rendered) return 0.5;

  if (totalLength(rendered.points) === 0) return 0.5;

  const pointer = screenToWorld(screenX, screenY);

  let bestT = 0.5;
  let bestDistance = Infinity;
  const steps = 100;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const point = pointAt(rendered.points, t);
    const distance = (point.x - pointer.x) ** 2 + (point.y - pointer.y) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      bestT = t;
    }
  }

  return bestT;
}

/**
 * The dashed line that follows the pointer while a wire is being drawn.
 *
 * Nothing is routed around yet: until the wire is dropped there is no
 * target, and a preview that jumped between channels as the pointer moved
 * would be harder to aim with, not easier.
 */
export function getPreviewPath(startX, startY, endX, endY, options = {}) {
  const route = planRoute(
    screenToWorld(startX, startY),
    screenToWorld(endX, endY),
    options
  );

  return pathFromPoints(route.points, CORNER_RADIUS);
}
