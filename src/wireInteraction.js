// functions created with assistance from claude ai

import { 
  createWire, 
  deleteWire, 
  getWireById, 
  getWiresToPort,
  getWiresFromPort,
  updateWireMidXOffset,
  updateWireBranchT,
  getActiveWires,
  getActiveSystem,
  TRUTHTABLE,
  CANVAS_VIEW,
  resolve_node,
  CURRENT_NODES,
  markEditTabAsModified,
  syncWiresToModules,
  addModuleInstance,
  deleteModuleAndConnections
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
  if (!wire) return null;
  
  const system = getActiveSystem();
  const truthTable = TRUTHTABLE;
  const canvasView = CANVAS_VIEW;
  
  const rendered = computeRenderedWire(wire, system, truthTable, canvasView, false);
  if (!rendered) return null;
  const branchPoint = pointAlongSegments(rendered.segments, branchT);
  
  const worldX = branchPoint.x / canvasView.zoom - canvasView.panX;
  const worldY = branchPoint.y / canvasView.zoom - canvasView.panY;
  
  const wpKey = createWirePortAtWorld(worldX, worldY);
  if (!wpKey) return null;
  
  const origSource = wire.source;
  const origTarget = wire.target;
  const origMidX = wire.midXOffset || 0;
  
  deleteWire(parentWireId);
  
  createWire(origSource.moduleKey, origSource.portIndex, wpKey, 0);
  
  createWire(wpKey, 0, origTarget.moduleKey, origTarget.portIndex);
  
  resolve_node(wpKey);
  resolve_node(origTarget.moduleKey);
  
  state.draggingWire = {
    fromKey: wpKey,
    fromPort: 0,
    parentWireId: null,
    branchT: null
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
    parentWireId: wire.parentWireId || null,
    branchT: wire.branchT !== undefined ? wire.branchT : null,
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
  
  const { fromKey, fromPort, parentWireId, branchT, detachedFrom } = state.draggingWire;
  
  if (fromKey === toKey) {
    cancelWireDrag(state);
    return false;
  }

  const wireId = createWire(fromKey, fromPort, toKey, toPort, parentWireId, branchT);
  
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
  
  const worldX = state.dragEndPoint.x / canvasView.zoom - canvasView.panX;
  const worldY = state.dragEndPoint.y / canvasView.zoom - canvasView.panY;
  
  const wpKey = createWirePortAtWorld(worldX, worldY);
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
  
  const sourceModule = getActiveSystem()[fromKey];
  const midXOffset = (() => {
    if (sourceModule?.Truth !== 'WIRE_PORT') return 0;
    const startWorldX = startPos.x / canvasView.zoom - canvasView.panX;
    const endWorldX = state.dragEndPoint.x / canvasView.zoom - canvasView.panX;
    const desiredMidXWorld = startWorldX + (endWorldX >= startWorldX ? 30 : -30);
    const worldOffset = desiredMidXWorld - ((startWorldX + endWorldX) / 2);
    return worldOffset * canvasView.zoom;
  })();

  return getPreviewPath(startPos.x, startPos.y, state.dragEndPoint.x, state.dragEndPoint.y, midXOffset);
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
  
  // Only start dragging if pointer has moved at least 1 pixel
  if (!state.draggingMidpoint.hasMoved && Math.abs(deltaX) < 1) return;
  
  state.draggingMidpoint.hasMoved = true;
  
  const wire = getWireById(state.draggingMidpoint.wireId);
  if (wire) {
    const worldDeltaX = deltaX / CANVAS_VIEW.zoom;
    wire.midXOffset = (wire.midXOffset || 0) + worldDeltaX;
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

function createWirePortAtWorld(worldX, worldY) {
  const key = addModuleInstance("WIRE_PORT", worldX - 8, worldY - 8);
  return key;
}

export function deleteWirePortAndWires(wpKey) {
  deleteModuleAndConnections(wpKey);
}
