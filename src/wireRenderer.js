// Turning wires into something drawable.
//
// Routes are planned in world coordinates and only converted to screen
// coordinates at the end. That keeps a wire's shape fixed as the canvas is
// panned and zoomed: the route is a property of the circuit, not of where
// the user happens to be looking.

import { getActiveWires, getActiveSystem, TRUTHTABLE, CANVAS_VIEW, getModuleSize } from './sim.js';
import { planRoute, pathFromPoints, pointAt, totalLength, OBSTACLE_MARGIN } from './routing.js';

/** Corner rounding, in world units. */
const CORNER_RADIUS = 10;

function getPortAnchorOffset(gate, truthTable) {
  return truthTable[gate.Truth]?.isWirePort ? 5 : 7;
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

  const ports = truthTable[gate.Truth]?.[side] || [];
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

function toScreen(point, canvasView) {
  return {
    x: (point.x + canvasView.panX) * canvasView.zoom,
    y: (point.y + canvasView.panY) * canvasView.zoom,
  };
}

export function getOutputPortScreenPos(moduleKey, portIndex, system, truthTable, canvasView) {
  const world = getOutputPortWorldPos(moduleKey, portIndex, system, truthTable);
  return world ? toScreen(world, canvasView) : null;
}

export function getInputPortScreenPos(moduleKey, portIndex, system, truthTable, canvasView) {
  const world = getInputPortWorldPos(moduleKey, portIndex, system, truthTable);
  return world ? toScreen(world, canvasView) : null;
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
    const definition = truthTable[gate.Truth];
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
export function computeCursorDot(screenPoints, mouseX, mouseY, midX, midY, minDistance = 20) {
  const total = totalLength(screenPoints);
  if (total < minDistance * 2) return null;

  let bestT = 0;
  let bestDistance = Infinity;
  const steps = 200;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const point = pointAt(screenPoints, t);
    const distance = (point.x - mouseX) ** 2 + (point.y - mouseY) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      bestT = t;
    }
  }

  if (Math.sqrt(bestDistance) > 30) return null;

  const snap = pointAt(screenPoints, bestT);
  if (Math.hypot(snap.x - midX, snap.y - midY) < minDistance) return null;

  const margin = minDistance / total;
  if (bestT < margin || bestT > 1 - margin) return null;

  return { x: snap.x, y: snap.y, t: bestT };
}

export function computeRenderedWire(wire, system, truthTable, canvasView, isHovered = false, mousePos = null, obstacles = null) {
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
    midXOffset: wire.midXOffset || 0,
  });

  const screenPoints = route.points.map((point) => toScreen(point, canvasView));
  const mid = toScreen({ x: route.midX, y: route.midY }, canvasView);

  const cursorDot = isHovered && mousePos
    ? computeCursorDot(screenPoints, mousePos.x, mousePos.y, mid.x, mid.y)
    : null;

  return {
    wireId: wire.id,
    // State only -- the colour for it lives in CSS (.wire-path and friends).
    active: isSourcePortActive(wire, system),
    unknown: isSourcePortUnknown(wire, system),
    path: pathFromPoints(screenPoints, CORNER_RADIUS * canvasView.zoom),
    midX: mid.x,
    midY: mid.y,
    screenPoints,
    worldPoints: route.points,
    cursorDot,
    source: wire.source,
    target: wire.target,
  };
}

export function getAllRenderedWires(hoveredWireId = null, mousePos = null) {
  const wires = getActiveWires();
  const system = getActiveSystem();

  // Gathered once rather than per wire: every wire routes around the same
  // set of components.
  const obstacles = collectObstacles(system, TRUTHTABLE);

  const rendered = [];
  for (const wire of Object.values(wires)) {
    const isHovered = wire.id === hoveredWireId;
    const result = computeRenderedWire(
      wire, system, TRUTHTABLE, CANVAS_VIEW, isHovered, isHovered ? mousePos : null, obstacles
    );
    if (result) rendered.push(result);
  }
  return rendered;
}

/** How far along a wire a screen point falls, as a fraction of its length. */
export function findNearestT(wireId, screenX, screenY) {
  const wire = getActiveWires()[wireId];
  if (!wire) return 0.5;

  const rendered = computeRenderedWire(wire, getActiveSystem(), TRUTHTABLE, CANVAS_VIEW, false);
  if (!rendered) return 0.5;

  const total = totalLength(rendered.screenPoints);
  if (total === 0) return 0.5;

  let bestT = 0.5;
  let bestDistance = Infinity;
  const steps = 100;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const point = pointAt(rendered.screenPoints, t);
    const distance = (point.x - screenX) ** 2 + (point.y - screenY) ** 2;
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
export function getPreviewPath(startX, startY, endX, endY, midXOffset = 0) {
  const toWorld = (x, y) => ({
    x: x / CANVAS_VIEW.zoom - CANVAS_VIEW.panX,
    y: y / CANVAS_VIEW.zoom - CANVAS_VIEW.panY,
  });

  const route = planRoute(toWorld(startX, startY), toWorld(endX, endY), { midXOffset });
  const screenPoints = route.points.map((point) => toScreen(point, CANVAS_VIEW));

  return pathFromPoints(screenPoints, CORNER_RADIUS * CANVAS_VIEW.zoom);
}
