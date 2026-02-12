// wireInteraction.js - Wire interaction handlers (drag, drop, midpoint, branch)

import { 
  createWire, 
  deleteWire, 
  getWireById, 
  updateWireMidXOffset,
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
    draggingMidpoint: null,   // { wireId, startX, hasMoved }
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


export function moveWirePreview(state, event, canvasEl) {
  if (!state.draggingWire) return;
  const rect = canvasEl.getBoundingClientRect();
  state.dragEndPoint = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}


export function cancelWireDrag(state) {
  state.draggingWire = null;
}


export function handleWireDrop(state, toKey, toPort) {
  if (!state.draggingWire) return false;
  
  const { fromKey, fromPort, parentWireId, branchT } = state.draggingWire;
  
  // Don't connect a module to itself
  if (fromKey === toKey) {
    cancelWireDrag(state);
    return false;
  }

  // Create the wire
  const wireId = createWire(fromKey, fromPort, toKey, toPort, parentWireId, branchT);
  
  // Resolve the target gate to update its state
  resolve_node(toKey);
  
  // Add target to CURRENT_NODES if not already there
  if (!CURRENT_NODES.includes(toKey)) {
    CURRENT_NODES.push(toKey);
  }

  cancelWireDrag(state);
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


export function clearHoveredWire(state) {
  state.hoveredWireId = null;
}
