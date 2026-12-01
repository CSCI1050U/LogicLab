// functions created with assistance from claude ai

import { 
  createWire, 
  deleteWire, 
  getWireById, 
  getWiresToPort,
  updateWireBend,
  getActiveSystem,
  TRUTHTABLE,
  CANVAS_VIEW,
  resolve_node,
  CURRENT_NODES,
  markEditTabAsModified,
  recordChange,
  beginUndoGroup,
  endUndoGroup,
  addModuleInstance,
  deleteModuleAndConnections,
  screenToWorld
} from './sim.js';
import { 
  getOutputPortScreenPos, 
  getInputPortScreenPos,
  getOutputPortWorldPos,
  getInputPortWorldPos,
  getPreviewPath,
  computeRenderedWire,
  collectObstacles,
  endOf,
  routeEnds
} from './wireRenderer.js';
import { pointAt, bendBase } from './routing.js';


export function createWireInteractionState() {
  return {
    draggingWire: null,       // { fromKey, fromPort }
    dragEndPoint: { x: 0, y: 0 },
    hoveredWireId: null,
    hoverMousePos: null,      // { x, y } screen coords of mouse over hovered wire
    draggingCorner: null,     // { wireId, moves, startX, startY, hasMoved }
  };
}


export function startWireDrag(state, fromKey, fromPort, event, canvasEl) {
  state.draggingWire = { fromKey, fromPort };
  const rect = canvasEl.getBoundingClientRect();
  state.dragEndPoint = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}

/**
 * Draw a wire starting from the input end.
 *
 * Signals run one way, so the wire is still made from the output to the
 * input whichever end it was drawn from. Being able to start at either end
 * is a convenience: when ports are crowded it is often the input that is
 * easy to reach, and having to start at the output means moving things out
 * of the way first.
 */
export function startReverseWireDrag(state, toKey, toPort, event, canvasEl) {
  state.draggingWire = { toKey, toPort, reverse: true };

  const rect = canvasEl.getBoundingClientRect();
  state.dragEndPoint = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}

/**
 * Finish a wire that was drawn backwards, by dropping it on an output.
 *
 * The wire is created output to input, exactly as if it had been drawn
 * that way round.
 */
export function handleReverseWireDrop(state, fromKey, fromPort) {
  if (!state.draggingWire) return false;

  // Either a wire being drawn from an empty input, or one lifted off an
  // input and dropped on a different output. Both mean the same thing:
  // this output drives that input.
  const { reverse, detachedFrom } = state.draggingWire;
  const toKey = reverse ? state.draggingWire.toKey : detachedFrom?.moduleKey;
  const toPort = reverse ? state.draggingWire.toPort : detachedFrom?.portIndex;

  if (toKey === undefined || toKey === null) return false;

  if (fromKey === toKey) {
    cancelWireDrag(state);
    return false;
  }

  createWire(fromKey, fromPort, toKey, toPort);
  resolve_node(toKey);

  if (!CURRENT_NODES.includes(toKey)) {
    CURRENT_NODES.push(toKey);
  }

  state.draggingWire = null;
  return true;
}


export function startBranchDrag(state, parentWireId, branchT, event, canvasEl) {
  const wire = getWireById(parentWireId);
  if (!wire) return null;

  // One gesture: the junction, the two halves the wire is cut into, and
  // the branch that is about to be drawn from it. Taken back together,
  // because together is how they were made.
  beginUndoGroup();
  
  const system = getActiveSystem();
  const truthTable = TRUTHTABLE;
  const canvasView = CANVAS_VIEW;
  
  const rendered = computeRenderedWire(wire, system, truthTable, false);
  if (!rendered) return null;
  // Routes are planned in world coordinates, so the branch point is already
  // in the space createWirePortAtWorld expects.
  const branchPoint = pointAt(rendered.points, branchT);

  const wpKey = createWirePortAtWorld(branchPoint.x, branchPoint.y);
  if (!wpKey) return null;
  
  const origSource = wire.source;
  const origTarget = wire.target;
  
  // The shape the wire had before it was split, so the halves can be put
  // back on it.
  const wasShaped = rendered.shape;

  deleteWire(parentWireId);

  const beforeId = createWire(origSource.moduleKey, origSource.portIndex, wpKey, 0);
  const afterId = createWire(wpKey, 0, origTarget.moduleKey, origTarget.portIndex);

  // Branching splits one wire into two, and left to themselves the halves
  // each route from scratch: the runs they shared jump to whichever half
  // still has to cross them, at that half's own halfway point. The wire
  // appears to rearrange itself the instant it is touched.
  //
  // So both halves are put back on the shape they were cut from, each
  // taking the part of it that falls inside its own span. A half that does
  // not reach a run keeps that run at its own edge, which is the same as
  // not having it.
  if (wasShaped) {
    keepShape(beforeId, wasShaped);
    keepShape(afterId, wasShaped);
  }

  resolve_node(wpKey);
  resolve_node(origTarget.moduleKey);
  
  state.draggingWire = {
    fromKey: wpKey,
    fromPort: 0
  };

  const rect = canvasEl.getBoundingClientRect();
  state.dragEndPoint = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
  
  return wpKey;
}


export function startDetachDrag(state, moduleKey, portIndex, event, canvasEl) {
  const wires = getWiresToPort(moduleKey, portIndex);
  if (wires.length === 0) return false;

  const wire = wires[0];

  state.draggingWire = {
    fromKey: wire.source.moduleKey,
    fromPort: wire.source.portIndex,
    detachedFrom: { moduleKey, portIndex }
  };

  const rect = canvasEl.getBoundingClientRect();
  state.dragEndPoint = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };

  deleteWire(wire.id);

  return true;
}


export function moveWirePreview(state, event, canvasEl) {
  if (!state.draggingWire) return;
  const rect = canvasEl.getBoundingClientRect();
  state.dragEndPoint = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}


export function cancelWireDrag(state) {
  endUndoGroup();
  if (state.draggingWire && state.draggingWire.detachedFrom) {
    const { moduleKey } = state.draggingWire.detachedFrom;
    resolve_node(moduleKey);
  }
  state.draggingWire = null;
}


export function handleWireDrop(state, toKey, toPort) {
  endUndoGroup();
  if (!state.draggingWire) return false;
  
  const { fromKey, fromPort, detachedFrom } = state.draggingWire;
  
  if (fromKey === toKey) {
    cancelWireDrag(state);
    return false;
  }

  createWire(fromKey, fromPort, toKey, toPort);
  
  resolve_node(toKey);
  
  if (!CURRENT_NODES.includes(toKey)) {
    CURRENT_NODES.push(toKey);
  }

  if (detachedFrom && (detachedFrom.moduleKey !== toKey || detachedFrom.portIndex !== toPort)) {
    resolve_node(detachedFrom.moduleKey);
  }

  state.draggingWire = null;
  return true;
}

export function handleWireDropOnCanvas(state) {
  endUndoGroup();
  if (!state.draggingWire) return null;
  
  const { fromKey, fromPort, detachedFrom } = state.draggingWire;
  const canvasView = CANVAS_VIEW;
  
  const dropWorld = screenToWorld(state.dragEndPoint.x, state.dragEndPoint.y);
  
  const wpKey = createWirePortAtWorld(dropWorld.x, dropWorld.y);
  if (!wpKey) {
    cancelWireDrag(state);
    return null;
  }
  
  createWire(fromKey, fromPort, wpKey, 0);
  
  resolve_node(wpKey);
  
  if (detachedFrom) {
    resolve_node(detachedFrom.moduleKey);
  }
  
  state.draggingWire = null;
  return wpKey;
}


export function getPreviewWirePath(state) {
  if (!state.draggingWire) return "";
  
  const { fromKey, fromPort, reverse, toKey, toPort } = state.draggingWire;
  const system = getActiveSystem();
  const truthTable = TRUTHTABLE;
  const canvasView = CANVAS_VIEW;

  // Drawn from the input end, the pointer is where the output would be, so
  // the preview is planned from the pointer to the port rather than the
  // other way round. It then looks like the wire it is going to become.
  //
  // The end that is a real port is described to the router exactly as it
  // will be once the wire exists, so the shape under the pointer is the
  // shape it lands in. Without that, a wire out of a port facing south was
  // previewed leaving sideways and snapped to running straight down the
  // moment it was let go.
  // What the finished wire will route around, less the component it is
  // being drawn from -- a wire never treats its own end as in the way.
  // What it will be dropped on is not known yet, so that one is still in
  // the list; the preview is as close as it can be, not exact.
  const around = (key) => collectObstacles(system, truthTable).filter((rect) => rect.key !== key);

  if (reverse) {
    const endPos = getInputPortScreenPos(toKey, toPort, system, truthTable, canvasView);
    if (!endPos) return "";

    const held = endOf(system[toKey], truthTable);
    return getPreviewPath(state.dragEndPoint.x, state.dragEndPoint.y, endPos.x, endPos.y, {
      obstacles: around(toKey),
      toJunction: held.junction,
      upIn: held.up,
    });
  }

  const startPos = getOutputPortScreenPos(fromKey, fromPort, system, truthTable, canvasView);

  if (!startPos) return "";

  const held = endOf(system[fromKey], truthTable);
  return getPreviewPath(startPos.x, startPos.y, state.dragEndPoint.x, state.dragEndPoint.y, {
    obstacles: around(fromKey),
    fromJunction: held.junction,
    upOut: held.up,
  });
}


/**
 * Take hold of one of a wire's bends.
 *
 * Which bend was grabbed decides what moves: the ones where the wire
 * leaves a port can only move their own vertical, because their other side
 * is pinned to the port's row, and the ones on the run across move that
 * run as well. The bend records where it started so the drag measures from
 * there, rather than from wherever the automatic route had put it.
 */
export function startCornerDrag(state, wireId, cornerIndex, event) {
  const wire = getWireById(wireId);
  if (!wire) return;

  const rendered = computeRenderedWire(wire, getActiveSystem(), TRUTHTABLE, false);
  const corner = rendered?.corners?.[cornerIndex];
  if (!corner) return;

  // The bend is kept where it is being shown. Without this the first pixel
  // of the drag would jump it to wherever a wire with no bend would sit.
  const start = getOutputPortWorldPos(wire.source.moduleKey, wire.source.portIndex, getActiveSystem(), TRUTHTABLE);
  const end = getInputPortWorldPos(wire.target.moduleKey, wire.target.portIndex, getActiveSystem(), TRUTHTABLE);

  if (!wire.bend && start && end) {
    // Measured from the same place planRoute will measure from, or the
    // first pixel of the drag jumps the wire by the difference between
    // the two -- and for a wire that doubles back the difference is the
    // whole width of the gap it spans.
    const base = bendBase(start, end, routeEnds(wire, getActiveSystem(), TRUTHTABLE));

    wire.bend = {
      dx1: rendered.points[1].x - base.x1,
      dy: rendered.midY - base.y,
      dx2: rendered.points[rendered.points.length - 2].x - base.x2,
    };
    updateWireBend(wireId, wire.bend);
  }

  state.draggingCorner = {
    wireId,
    moves: corner.moves,
    startX: event.clientX,
    startY: event.clientY,
    hasMoved: false,
  };
}

export function moveCorner(state, event) {
  if (!state.draggingCorner) return;

  const { moves } = state.draggingCorner;
  const dx = event.clientX - state.draggingCorner.startX;
  const dy = event.clientY - state.draggingCorner.startY;

  if (!state.draggingCorner.hasMoved && Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
  state.draggingCorner.hasMoved = true;

  const wire = getWireById(state.draggingCorner.wireId);
  if (wire) {
    const bend = { ...(wire.bend || { dx1: 0, dy: 0, dx2: 0 }) };

    // A bend follows the pointer in whichever directions it can go.
    if (moves.includes('x1')) bend.dx1 = (bend.dx1 || 0) + dx / CANVAS_VIEW.zoom;
    if (moves.includes('x2')) bend.dx2 = (bend.dx2 || 0) + dx / CANVAS_VIEW.zoom;
    if (moves.includes('y')) bend.dy = (bend.dy || 0) + dy / CANVAS_VIEW.zoom;

    wire.bend = bend;
    updateWireBend(state.draggingCorner.wireId, bend);
  }

  state.draggingCorner.startX = event.clientX;
  state.draggingCorner.startY = event.clientY;
}

export function stopCornerDrag(state) {
  if (!state.draggingCorner) return;
  state.draggingCorner = null;

  // The bend itself was written straight into the wire as the pointer
  // moved. This is where it is recorded: once, at the end, so the whole
  // drag is one change to save and one to take back.
  markEditTabAsModified();
  recordChange();
}


export function setHoveredWire(state, wireId) {
  state.hoveredWireId = wireId;
}


export function updateHoverMousePos(state, x, y) {
  state.hoverMousePos = { x, y };
}


export function clearHoveredWire(state) {
  state.hoveredWireId = null;
  state.hoverMousePos = null;
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

/**
 * Bend a wire back onto a shape it used to be part of.
 *
 * A route is a vertical, a run across, and a second vertical. Half of a
 * wire may contain all three, or only part of one, so each is brought
 * inside the span this half covers. A run the half does not reach lands on
 * its own edge, where it has no length and changes nothing -- which is how
 * the half that was cut away from a run politely ignores it.
 */
function keepShape(wireId, shape) {
  const wire = getWireById(wireId);
  if (!wire) return;

  const system = getActiveSystem();
  const from = getOutputPortWorldPos(wire.source.moduleKey, wire.source.portIndex, system, TRUTHTABLE);
  const to = getInputPortWorldPos(wire.target.moduleKey, wire.target.portIndex, system, TRUTHTABLE);
  if (!from || !to) return;

  const lowX = Math.min(from.x, to.x);
  const highX = Math.max(from.x, to.x);
  const lowY = Math.min(from.y, to.y);
  const highY = Math.max(from.y, to.y);

  const base = bendBase(from, to, routeEnds(wire, system, TRUTHTABLE));

  const bend = {
    dx1: clamp(shape.x1, lowX, highX) - base.x1,
    dy: clamp(shape.y, lowY, highY) - base.y,
    dx2: clamp(shape.x2, lowX, highX) - base.x2,
  };

  wire.bend = bend;
  updateWireBend(wireId, bend);
}

function createWirePortAtWorld(worldX, worldY) {
  const key = addModuleInstance("WIRE_PORT", worldX - 8, worldY - 8);
  if (!key) return key;

  // Components snap to the grid; a junction does not. It belongs on the
  // wire it was pulled off, and snapping it moves it up to half a step
  // away from the line, which leaves a kink where the two halves meet.
  const node = getActiveSystem()[key];
  if (node) node.Position = { x: worldX - 8, y: worldY - 8 };

  return key;
}

export function deleteWirePortAndWires(wpKey) {
  deleteModuleAndConnections(wpKey);
}
