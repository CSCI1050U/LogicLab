// wireInteraction.js - Wire interaction handlers (drag, drop, midpoint, branch)

import { 
  createWire, 
  deleteWire, 
  getWireById, 
  getWiresToPort,
  updateWireMidXOffset,
  updateWireBranchT,
  getActiveWires,
  getActiveSystem,
  TRUTHTABLE,
  CANVAS_VIEW,
  resolve_node,
  CURRENT_NODES,
  markEditTabAsModified,
  syncWiresToModules
} from './sim.js';
import { 
  getOutputPortScreenPos, 
  findNearestT, 
  getPreviewPath,
  getAllRenderedWires,
  computeRenderedWire,
  pointAlongSegments
} from './wireRenderer.js';


export function createWireInteractionState() {
  return {
    draggingWire: null,       // { fromKey, fromPort, parentWireId?, branchT? }
    dragEndPoint: { x: 0, y: 0 },
    hoveredWireId: null,
    hoverMousePos: null,      // { x, y } screen coords of mouse over hovered wire
    draggingMidpoint: null,   // { wireId, startX, hasMoved }
    draggingStem: null,        // { childWireId, parentWireId }
    selectedWireIndex: null,  // (legacy, replaced by hoveredWireId)
  };
}


export function startWireDrag(state, fromKey, fromPort, event, canvasEl) {
  state.draggingWire = { fromKey, fromPort, parentWireId: null, branchT: null };
  const rect = canvasEl.getBoundingClientRect();
  state.dragEndPoint = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}


export function startBranchDrag(state, parentWireId, branchT, event, canvasEl) {
  const wire = getWireById(parentWireId);
  if (!wire) return;
  
  state.draggingWire = {
    fromKey: wire.source.moduleKey,
    fromPort: wire.source.portIndex,
    parentWireId: parentWireId,
    branchT: branchT
  };

  const rect = canvasEl.getBoundingClientRect();
  state.dragEndPoint = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}


export function startDetachDrag(state, moduleKey, portIndex, event, canvasEl) {
  const wires = getWiresToPort(moduleKey, portIndex);
  if (wires.length === 0) return false;

  // Take the first wire connected to this input port
  const wire = wires[0];

  // Store the drag info from the wire's source
  state.draggingWire = {
    fromKey: wire.source.moduleKey,
    fromPort: wire.source.portIndex,
    parentWireId: wire.parentWireId || null,
    branchT: wire.branchT !== undefined ? wire.branchT : null,
    detachedFrom: { moduleKey, portIndex }
  };

  const rect = canvasEl.getBoundingClientRect();
  state.dragEndPoint = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };

  // Delete the wire now — it will be recreated on successful drop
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
    // Wire was already deleted during detach — re-resolve the old target
    const { moduleKey } = state.draggingWire.detachedFrom;
    resolve_node(moduleKey);
  }
  state.draggingWire = null;
}


export function handleWireDrop(state, toKey, toPort) {
  if (!state.draggingWire) return false;
  
  const { fromKey, fromPort, parentWireId, branchT, detachedFrom } = state.draggingWire;
  
  // Don't connect a module to itself
  if (fromKey === toKey) {
    cancelWireDrag(state);
    return false;
  }

  // Create the wire (reconnects or makes a new connection)
  const wireId = createWire(fromKey, fromPort, toKey, toPort, parentWireId, branchT);
  
  // Resolve the target gate to update its state
  resolve_node(toKey);
  
  // Add target to CURRENT_NODES if not already there
  if (!CURRENT_NODES.includes(toKey)) {
    CURRENT_NODES.push(toKey);
  }

  // If this was a detach-reconnect to a different port, re-resolve the old target too
  if (detachedFrom && (detachedFrom.moduleKey !== toKey || detachedFrom.portIndex !== toPort)) {
    resolve_node(detachedFrom.moduleKey);
  }

  state.draggingWire = null;
  return true;
}


export function getPreviewWirePath(state) {
  if (!state.draggingWire) return "";
  
  const { fromKey, fromPort, parentWireId, branchT } = state.draggingWire;
  const system = getActiveSystem();
  const truthTable = TRUTHTABLE;
  const canvasView = CANVAS_VIEW;
  
  let startPos;
  
  if (parentWireId && branchT !== null) {
    // Branch from existing wire - compute the branch point
    const parentWire = getWireById(parentWireId);
    if (parentWire) {
      const parentRendered = computeRenderedWire(parentWire, system, truthTable, canvasView, false);
      if (parentRendered) {
        startPos = pointAlongSegments(parentRendered.segments, branchT);
      }
    }
  }
  
  if (!startPos) {
    startPos = getOutputPortScreenPos(fromKey, fromPort, system, truthTable, canvasView);
  }
  
  if (!startPos) return "";
  
  return getPreviewPath(startPos.x, startPos.y, state.dragEndPoint.x, state.dragEndPoint.y);
}


export function startMidpointDrag(state, wireId, event) {
  state.draggingMidpoint = {
    wireId,
    startX: event.clientX,
    hasMoved: false
  };
}


export function moveMidpoint(state, event) {
  if (!state.draggingMidpoint) return;
  
  const deltaX = event.clientX - state.draggingMidpoint.startX;
  
  // Only start dragging if pointer has moved at least 3 pixels
  if (!state.draggingMidpoint.hasMoved && Math.abs(deltaX) < 3) return;
  
  state.draggingMidpoint.hasMoved = true;
  
  const wire = getWireById(state.draggingMidpoint.wireId);
  if (wire) {
    wire.midXOffset = (wire.midXOffset || 0) + deltaX;
    updateWireMidXOffset(state.draggingMidpoint.wireId, wire.midXOffset);
  }
  
  state.draggingMidpoint.startX = event.clientX;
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


// --- Branch stem drag (move a child wire's branch point along the parent wire) ---

export function startStemDrag(state, childWireId, parentWireId, event) {
  state.draggingStem = {
    childWireId,
    parentWireId
  };
}


export function moveStem(state, event, canvasEl) {
  if (!state.draggingStem) return;

  const { childWireId, parentWireId } = state.draggingStem;

  const rect = canvasEl.getBoundingClientRect();
  const screenX = event.clientX - rect.left;
  const screenY = event.clientY - rect.top;

  // Find the nearest t on the parent wire
  const newT = findNearestT(parentWireId, screenX, screenY);
  updateWireBranchT(childWireId, newT);
}


export function stopStemDrag(state) {
  if (!state.draggingStem) return;
  state.draggingStem = null;
  markEditTabAsModified();
}
