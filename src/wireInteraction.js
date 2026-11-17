// functions created with assistance from claude ai

import { 
  createWire, 
  deleteWire, 
  getWireById, 
  getWiresToPort,
  updateWireOffset,
  getActiveSystem,
  TRUTHTABLE,
  CANVAS_VIEW,
  resolve_node,
  CURRENT_NODES,
  markEditTabAsModified,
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
  computeRenderedWire
} from './wireRenderer.js';
import { pointAt } from './routing.js';


export function createWireInteractionState() {
  return {
    draggingWire: null,       // { fromKey, fromPort }
    dragEndPoint: { x: 0, y: 0 },
    hoveredWireId: null,
    hoverMousePos: null,      // { x, y } screen coords of mouse over hovered wire
    draggingMidpoint: null,   // { wireId, startX, hasMoved }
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
  
  deleteWire(parentWireId);
  
  createWire(origSource.moduleKey, origSource.portIndex, wpKey, 0);
  
  createWire(wpKey, 0, origTarget.moduleKey, origTarget.portIndex);
  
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
  if (state.draggingWire && state.draggingWire.detachedFrom) {
    const { moduleKey } = state.draggingWire.detachedFrom;
    resolve_node(moduleKey);
  }
  state.draggingWire = null;
}


export function handleWireDrop(state, toKey, toPort) {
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
  if (reverse) {
    const endPos = getInputPortScreenPos(toKey, toPort, system, truthTable, canvasView);
    if (!endPos) return "";
    return getPreviewPath(state.dragEndPoint.x, state.dragEndPoint.y, endPos.x, endPos.y, 0);
  }

  const startPos = getOutputPortScreenPos(fromKey, fromPort, system, truthTable, canvasView);
  
  if (!startPos) return "";
  
  const sourceModule = getActiveSystem()[fromKey];
  const midXOffset = (() => {
    if (sourceModule?.Truth !== 'WIRE_PORT') return 0;
    const startWorldX = screenToWorld(startPos.x, startPos.y).x;
    const endWorldX = screenToWorld(state.dragEndPoint.x, state.dragEndPoint.y).x;
    const desiredMidXWorld = startWorldX + (endWorldX >= startWorldX ? 30 : -30);
    const worldOffset = desiredMidXWorld - ((startWorldX + endWorldX) / 2);
    return worldOffset * canvasView.zoom;
  })();

  return getPreviewPath(startPos.x, startPos.y, state.dragEndPoint.x, state.dragEndPoint.y, midXOffset);
}


export function startMidpointDrag(state, wireId, event) {
  const wire = getWireById(wireId);
  const rendered = wire
    ? computeRenderedWire(wire, getActiveSystem(), TRUTHTABLE, false)
    : null;

  const axis = rendered?.axis === 'y' ? 'y' : 'x';

  // A wire with no offset of its own is being routed automatically, and the
  // part being taken hold of may sit well away from halfway. Recording
  // where it actually is means the first pixel of the drag moves it from
  // there, instead of snapping it back to the middle.
  const placed = axis === 'y' ? wire?.channelOffset : wire?.midXOffset;

  if (wire && rendered && !placed) {
    const start = getOutputPortWorldPos(wire.source.moduleKey, wire.source.portIndex, getActiveSystem(), TRUTHTABLE);
    const end = getInputPortWorldPos(wire.target.moduleKey, wire.target.portIndex, getActiveSystem(), TRUTHTABLE);

    if (start && end) {
      // midX and midY are where the route says its movable part sits. For a
      // wire drawn as one straight run that is simply halfway, so taking
      // hold of it does not jump the corner to the far end -- which reading
      // the second point would do, since a straight run's second point is
      // the target.
      const offset = axis === 'y'
        ? rendered.midY - (start.y + end.y) / 2
        : rendered.midX - (start.x + end.x) / 2;

      if (offset) {
        if (axis === 'y') wire.channelOffset = offset;
        else wire.midXOffset = offset;
        updateWireOffset(wireId, axis, offset);
      }
    }
  }

  state.draggingMidpoint = {
    wireId,
    axis,
    startX: event.clientX,
    startY: event.clientY,
    hasMoved: false
  };
}

export function moveMidpoint(state, event) {
  if (!state.draggingMidpoint) return;

  const { axis } = state.draggingMidpoint;

  // A wire is dragged along whichever axis its shape allows: sideways when
  // it runs forwards, up and down when it has to go around.
  const delta = axis === 'y'
    ? event.clientY - state.draggingMidpoint.startY
    : event.clientX - state.draggingMidpoint.startX;

  if (!state.draggingMidpoint.hasMoved && Math.abs(delta) < 1) return;
  state.draggingMidpoint.hasMoved = true;

  const wire = getWireById(state.draggingMidpoint.wireId);
  if (wire) {
    const worldDelta = delta / CANVAS_VIEW.zoom;

    if (axis === 'y') wire.channelOffset = (wire.channelOffset || 0) + worldDelta;
    else wire.midXOffset = (wire.midXOffset || 0) + worldDelta;

    updateWireOffset(state.draggingMidpoint.wireId, axis, axis === 'y' ? wire.channelOffset : wire.midXOffset);
  }

  state.draggingMidpoint.startX = event.clientX;
  state.draggingMidpoint.startY = event.clientY;
}

export function stopMidpointDrag(state) {
  if (!state.draggingMidpoint) return;
  state.draggingMidpoint = null;
  markEditTabAsModified();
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

function createWirePortAtWorld(worldX, worldY) {
  const key = addModuleInstance("WIRE_PORT", worldX - 8, worldY - 8);
  return key;
}

export function deleteWirePortAndWires(wpKey) {
  deleteModuleAndConnections(wpKey);
}
