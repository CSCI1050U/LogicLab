// some functions created will assistance from claude ai

import { getActiveWires, getActiveSystem, TRUTHTABLE, CANVAS_VIEW } from './sim.js';


function getPortAnchorOffset(gate, truthTable) {
  return truthTable[gate.Truth]?.isWirePort ? 5 : 7;
}

function isSourcePortActive(wire, system) {
  const srcGate = system[wire.source.moduleKey];
  if (!srcGate) return false;

  const state = srcGate.State;
  if (Array.isArray(state)) {
    const portIndex = wire.source?.portIndex ?? 0;
    return Number(state[portIndex]) === 1;
  }

  return Number(state) === 1;
}


export function generateOrthogonalPath(x1, y1, x2, y2, midXOffset = 0, zoom = 1) {
  let midX = (x1 + x2) / 2 + midXOffset;
  const midY = (y1 + y2) / 2;

  const minMidX = Math.min(x1, x2);
  const maxMidX = Math.max(x1, x2);
  midX = Math.max(minMidX, Math.min(maxMidX, midX));

  const dy = y2 - y1;
  const s = dy > 0 ? 1 : (dy < 0 ? -1 : 1);
  const verticalDistance = Math.abs(dy);
  const maxCornerRadius = 15 * zoom;
  const verticalRadiusLimit = verticalDistance <= 1 ? 0 : Math.min(maxCornerRadius, verticalDistance / 2);
  const startHorizontal = Math.abs(midX - x1);
  const endHorizontal = Math.abs(x2 - midX);
  const startRadius = Math.min(verticalRadiusLimit, startHorizontal);
  const endRadius = Math.min(verticalRadiusLimit, endHorizontal);

  const startDir = midX > x1 ? 1 : -1;
  const endDir = x2 > midX ? 1 : -1;
  const path = `M ${x1} ${y1} L ${midX - startDir * startRadius} ${y1} Q ${midX} ${y1} ${midX} ${y1 + s * startRadius} L ${midX} ${y2 - s * endRadius} Q ${midX} ${y2} ${midX + endDir * endRadius} ${y2} L ${x2} ${y2}`;

  // Build segments for parametric point-along-path calculations
  const segments = [
    { type: 'H', x1: x1, y1: y1, x2: midX, y2: y1 },           // horizontal out
    { type: 'V', x1: midX, y1: y1, x2: midX, y2: y2 },          // vertical
    { type: 'H', x1: midX, y1: y2, x2: x2, y2: y2 }             // horizontal in
  ];

  return { path, midX, midY, segments };
}


export function getOutputPortScreenPos(moduleKey, portIndex, system, truthTable, canvasView) {
  const gate = system[moduleKey];
  if (!gate) return null;
  const outPorts = truthTable[gate.Truth]?.OUTPUT_PORTS || [];
  const port = outPorts[portIndex];
  if (!port) return null;
  const anchorOffset = getPortAnchorOffset(gate, truthTable);

  const gateScreenX = (gate.Position.x + canvasView.panX) * canvasView.zoom;
  const gateScreenY = (gate.Position.y + canvasView.panY) * canvasView.zoom;
  return {
    x: gateScreenX + (port.x + anchorOffset) * canvasView.zoom,
    y: gateScreenY + (port.y + anchorOffset) * canvasView.zoom
  };
}


export function getInputPortScreenPos(moduleKey, portIndex, system, truthTable, canvasView) {
  const gate = system[moduleKey];
  if (!gate) return null;
  const inPorts = truthTable[gate.Truth]?.INPUT_PORTS || [];
  const port = inPorts[portIndex];
  if (!port) return null;
  const anchorOffset = getPortAnchorOffset(gate, truthTable);

  const gateScreenX = (gate.Position.x + canvasView.panX) * canvasView.zoom;
  const gateScreenY = (gate.Position.y + canvasView.panY) * canvasView.zoom;
  return {
    x: gateScreenX + (port.x + anchorOffset) * canvasView.zoom,
    y: gateScreenY + (port.y + anchorOffset) * canvasView.zoom
  };
}


function totalSegmentLength(segments) {
  let total = 0;
  for (const seg of segments) {
    if (seg.type === 'H') {
      total += Math.abs(seg.x2 - seg.x1);
    } else {
      total += Math.abs(seg.y2 - seg.y1);
    }
  }
  return total;
}


export function pointAlongSegments(segments, t) {
  const total = totalSegmentLength(segments);
  if (total === 0) {
    return { x: segments[0]?.x1 || 0, y: segments[0]?.y1 || 0 };
  }

  let targetDist = t * total;
  for (const seg of segments) {
    const len = seg.type === 'H' ? Math.abs(seg.x2 - seg.x1) : Math.abs(seg.y2 - seg.y1);
    if (targetDist <= len) {
      const frac = len === 0 ? 0 : targetDist / len;
      return {
        x: seg.x1 + (seg.x2 - seg.x1) * frac,
        y: seg.y1 + (seg.y2 - seg.y1) * frac
      };
    }
    targetDist -= len;
  }

  // Fallback: return end point
  const last = segments[segments.length - 1];
  return { x: last.x2, y: last.y2 };
}

/**
 * Compute a single branch dot that follows the mouse cursor along the wire.
 * Returns { x, y, t } or null if too close to midpoint or wire endpoints.
 * 
 * @param {Array} segments - wire segments from generateOrthogonalPath
 * @param {number} mouseX - cursor screen X
 * @param {number} mouseY - cursor screen Y
 * @param {number} midX - midpoint control X position
 * @param {number} midY - midpoint control Y position
 * @param {number} minDistance - min pixel distance from midpoint/endpoints to hide dot
 */
export function computeCursorDot(segments, mouseX, mouseY, midX, midY, stemPositions = [], minDistance = 20) {
  const total = totalSegmentLength(segments);
  if (total < minDistance * 2) return null;

  // Find the nearest point on the wire to the mouse cursor
  let bestT = 0;
  let bestDist = Infinity;
  const steps = 200;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = pointAlongSegments(segments, t);
    const dx = pt.x - mouseX;
    const dy = pt.y - mouseY;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      bestT = t;
    }
  }

  const snapPoint = pointAlongSegments(segments, bestT);

  // Don't show if mouse is too far from the wire (> 30px)
  if (Math.sqrt(bestDist) > 30) return null;

  // Don't show if too close to midpoint control
  const dxMid = snapPoint.x - midX;
  const dyMid = snapPoint.y - midY;
  if (Math.sqrt(dxMid * dxMid + dyMid * dyMid) < minDistance) return null;

  // Don't show if too close to wire endpoints (within margin t range)
  const marginT = minDistance / total;
  if (bestT < marginT || bestT > 1 - marginT) return null;

  // Don't show if too close to any existing branch stem dot
  for (const stem of stemPositions) {
    const dxS = snapPoint.x - stem.x;
    const dyS = snapPoint.y - stem.y;
    if (Math.sqrt(dxS * dxS + dyS * dyS) < minDistance) return null;
  }

  return { x: snapPoint.x, y: snapPoint.y, t: bestT };
}


export function computeRenderedWire(wire, system, truthTable, canvasView, isHovered = false, mousePos = null) {
  const srcPos = getOutputPortScreenPos(wire.source.moduleKey, wire.source.portIndex, system, truthTable, canvasView);
  const tgtPos = getInputPortScreenPos(wire.target.moduleKey, wire.target.portIndex, system, truthTable, canvasView);
  if (!srcPos || !tgtPos) return null;

  const color = isSourcePortActive(wire, system) ? "#4caf50" : "#777";

  // If this wire branches from a parent, the start point is the branch point on the parent
  let x1 = srcPos.x;
  let y1 = srcPos.y;

  if (wire.parentWireId && wire.branchT !== null) {
    const parentWireRendered = computeParentWireSegments(wire.parentWireId, system, truthTable, canvasView);
    if (parentWireRendered) {
      const branchPoint = pointAlongSegments(parentWireRendered.segments, wire.branchT);
      x1 = branchPoint.x;
      y1 = branchPoint.y;
    }
  }

  const result = generateOrthogonalPath(x1, y1, tgtPos.x, tgtPos.y, (wire.midXOffset || 0) * canvasView.zoom, canvasView.zoom);
  
  // Compute branch stem dots (where child wires branch off this wire)
  let branchStems = [];
  if (isHovered) {
    const allWires = getActiveWires();
    for (const [childId, childWire] of Object.entries(allWires)) {
      if (childWire.parentWireId === wire.id && childWire.branchT !== null) {
        const pt = pointAlongSegments(result.segments, childWire.branchT);
        branchStems.push({ x: pt.x, y: pt.y, t: childWire.branchT, childWireId: childWire.id });
      }
    }
  }

  // Compute cursor-following branch dot (single dot, or null)
  let cursorDot = null;
  if (isHovered && mousePos) {
    cursorDot = computeCursorDot(result.segments, mousePos.x, mousePos.y, result.midX, result.midY, branchStems);
  }

  return {
    wireId: wire.id,
    path: result.path,
    color,
    midX: result.midX,
    midY: result.midY,
    segments: result.segments,
    cursorDot,
    branchStems,
    source: wire.source,
    target: wire.target,
    parentWireId: wire.parentWireId
  };
}


function computeParentWireSegments(wireId, system, truthTable, canvasView) {
  const wires = getActiveWires();
  const wire = wires[wireId];
  if (!wire) return null;

  const srcPos = getOutputPortScreenPos(wire.source.moduleKey, wire.source.portIndex, system, truthTable, canvasView);
  const tgtPos = getInputPortScreenPos(wire.target.moduleKey, wire.target.portIndex, system, truthTable, canvasView);
  if (!srcPos || !tgtPos) return null;

  let x1 = srcPos.x;
  let y1 = srcPos.y;

  // Recursively resolve if this wire also has a parent
  if (wire.parentWireId && wire.branchT !== null) {
    const grandparent = computeParentWireSegments(wire.parentWireId, system, truthTable, canvasView);
    if (grandparent) {
      const bp = pointAlongSegments(grandparent.segments, wire.branchT);
      x1 = bp.x;
      y1 = bp.y;
    }
  }

  const result = generateOrthogonalPath(x1, y1, tgtPos.x, tgtPos.y, (wire.midXOffset || 0) * canvasView.zoom, canvasView.zoom);
  return { segments: result.segments, midX: result.midX, midY: result.midY };
}

/**
 * Get all rendered wires for the active tab.
 * Returns an array of rendered wire objects, sorted so parent wires come before children.
 * 
 * @param {string|null} hoveredWireId - the wire currently hovered (to show cursor dot)
 * @param {{x:number, y:number}|null} mousePos - current mouse position for cursor dot
 */
export function getAllRenderedWires(hoveredWireId = null, mousePos = null) {
  const wires = getActiveWires();
  const system = getActiveSystem();
  const truthTable = TRUTHTABLE;
  const canvasView = CANVAS_VIEW;

  // Sort: root wires first, then children
  const wireList = Object.values(wires);
  wireList.sort((a, b) => {
    const aIsRoot = a.parentWireId === null ? 0 : 1;
    const bIsRoot = b.parentWireId === null ? 0 : 1;
    return aIsRoot - bIsRoot;
  });

  const rendered = [];
  for (const wire of wireList) {
    const isHovered = wire.id === hoveredWireId;
    const rw = computeRenderedWire(wire, system, truthTable, canvasView, isHovered, isHovered ? mousePos : null);
    if (rw) {
      rendered.push(rw);
    }
  }
  return rendered;
}


export function findNearestT(wireId, screenX, screenY) {
  const wires = getActiveWires();
  const wire = wires[wireId];
  if (!wire) return 0.5;

  const system = getActiveSystem();
  const truthTable = TRUTHTABLE;
  const canvasView = CANVAS_VIEW;

  const rendered = computeRenderedWire(wire, system, truthTable, canvasView, false);
  if (!rendered) return 0.5;

  const total = totalSegmentLength(rendered.segments);
  if (total === 0) return 0.5;

  // Sample along the wire to find the closest point
  let bestT = 0.5;
  let bestDist = Infinity;
  const steps = 100;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = pointAlongSegments(rendered.segments, t);
    const dx = pt.x - screenX;
    const dy = pt.y - screenY;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      bestT = t;
    }
  }
  return bestT;
}


export function getPreviewPath(startX, startY, endX, endY, midXOffset = 0) {
  const result = generateOrthogonalPath(startX, startY, endX, endY, midXOffset, CANVAS_VIEW.zoom);
  return result.path;
}
