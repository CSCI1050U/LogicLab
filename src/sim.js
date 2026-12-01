// --- Module geometry contract --------------------------------------------
// A module is drawn into a box of `Size` CSS pixels, defaulting to
// MODULE_DEFAULT_SIZE. Its `Graphic` viewBox MUST declare the same width and
// height as that box (the viewBox origin is free, so content can overhang),
// which makes one viewBox unit equal one CSS pixel.
//
// INPUT_PORTS / OUTPUT_PORTS are expressed in that same space, as the
// top-left corner of the port dot; add PORT_CENTER_OFFSET to reach its centre,
// which is the point wires actually attach to.
//
// Placement rule: a dot's CENTRE sits on the outline at the point the lead
// meets the symbol, so it reads as attached rather than floating. The one
// exception is the output of an inverting gate, which sits tangent just past
// the bubble -- the inversion mark must stay visible, it is the whole point.
//
// Anything drawn OUTSIDE the body (the inversion bubble, XOR's second arc)
// must be a closed .gate-body shape carrying its own fill, never a bare
// stroke. A stroke in --gate-stroke is near-invisible against the dark-mode
// canvas; it is the light fill beside it that makes an outline readable.
// That is why XOR's arc is a filled band rather than a line.
//
// Break the equal-dimensions rule and the SVG letterboxes inside the box while
// the ports stay put, so the art and its ports drift apart.
import {
  UNKNOWN,
  isUnknown,
  normalizeSignal,
  invertSignal,
  tuple,
  lookupLogic,
  statesEqual,
  risingEdge,
} from './signal.js';
import { SEQUENTIAL_PRIMITIVES, buildBoxVisuals } from './primitives.js';
import {
  FACINGS,
  DEFAULT_FACING,
  normalizeFacing,
  resolveNodeDefinition,
  defaultLabelSide,
  freeLabelSides,
} from './orientation.js';
import {
  GATE_PRIMITIVES,
  resolveDefinition,
  isScalableGate,
  clampInputCount,
  DEFAULT_INPUT_COUNT,
  MIN_INPUT_COUNT,
  MAX_INPUT_COUNT,
} from './gates.js';
import { reactive } from 'vue';

// The three objects below hold everything that changes: the circuits, the
// components that can be placed, and where the canvas is looking. They are
// wrapped so that writing to them is enough to redraw whatever is showing
// them.
//
// Before this, the engine wrote to plain objects and the canvas was told to
// repaint by hand, from two dozen call sites. Anything that changed state
// without remembering to ask left the screen showing something that was no
// longer true -- and a stale component is not a visible failure, it is a
// correct-looking drawing of the wrong thing.
//
// Only this file imports Vue. The parts that are pure logic -- signal.js,
// routing.js, primitives.js -- stay free of it, and the tests still drive
// the engine under plain Node.

// Re-exported so callers can reach the signal vocabulary through sim.js.
export { UNKNOWN, isUnknown, normalizeSignal, invertSignal, lookupLogic, risingEdge };

// Re-exported for the same reason: the properties panel needs to know which
// components take a changeable number of inputs, and within what range.
export { isScalableGate, MIN_INPUT_COUNT, MAX_INPUT_COUNT, DEFAULT_INPUT_COUNT };

// And which ways a component can face, and where its label goes by default.
export { FACINGS, DEFAULT_FACING, defaultLabelSide, freeLabelSides };

// The order categories appear in the component palette. A component whose
// category is not listed here still shows up, after these; listing one only
// fixes where it sits. Kept beside the registry so adding a component with a
// new category needs no change in the palette.
export const CATEGORY_ORDER = [
  'Basic Gates',
  'Latches and Flip-flops',
  'Advanced Components',
  'Custom Modules',
];

export const MODULE_DEFAULT_SIZE = { width: 100, height: 60 };

// Half of a rendered port dot: .port is 10px wide with a 2px border.
export const PORT_CENTER_OFFSET = 7;
// Wire ports render as a smaller .wire-port-dot.
export const WIRE_PORT_CENTER_OFFSET = 5;

// How big a connection dot is drawn. Only how it looks: where a port sits
// is set by the offsets above, so changing this moves nothing. Shared, so
// the canvas and an exported picture draw them the same size.
export const PORT_DOT_RADIUS = 4;
export const PORT_DOT_STROKE = 1.5;

// Built-in module art carries no literal colours: it paints with the
// --gate-* custom properties defined in App.vue, so themes (and the
// light/dark toggle) restyle every gate without touching these strings.
// Custom user modules are the exception -- their colour is per-module data,
// held in ModuleColor and baked in by buildCustomModuleVisuals().
export function getModuleSize(moduleDef) {
  return moduleDef?.Size || MODULE_DEFAULT_SIZE;
}

/**
 * The definition to draw and simulate one placed component with.
 *
 * A gate's artwork, ports and size depend on how many inputs that
 * particular gate has been given, so they cannot be read straight off the
 * registry. Everything that needs a component's geometry asks here.
 */
export function getNodeDefinition(node) {
  return resolveNodeDefinition(node, TRUTHTABLE);
}

/** Which way one placed component faces. */
export function getNodeFacing(node) {
  return normalizeFacing(node?.Facing);
}

/** The box one placed component occupies. */
export function getNodeSize(node) {
  return getModuleSize(getNodeDefinition(node));
}

/** How many inputs one placed component has. */
export function getNodeInputCount(node) {
  return (getNodeDefinition(node)?.INPUT_PORTS || []).length;
}

// Hashmap of all logic gates with their truth tables and SVG graphics
// SVG generated with help from GPT-5
// this file is tha backbone of the website. most functions are contained here (expect for wiring)
export const TRUTHTABLE = reactive({
  "IN": {
    "Logic": {
      "0": 0,
      "1": 1
    },
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <path class="gate-body" d="M18,10 H58 L78,30 L58,50 H18 Z"/>
      </svg>
    `,
    "INPUT_PORTS": [],
    "OUTPUT_PORTS": [
      { x: 71, y: 23 }
    ],
    "Categories": ["Basic Gates"]
  },
  "OUT": {
    "Logic": {
      "0": 0,
      "1": 1
    },
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <path class="gate-body" d="M78,10 H38 L18,30 L38,50 H78 Z"/>
      </svg>
    `,
    "INPUT_PORTS": [
      { x: 11, y: 23 }
    ],
    "OUTPUT_PORTS": [],
    "Categories": ["Basic Gates"]
  },
  "NOT": {
    "Logic": {
      "0": 1,
      "1": 0
    },
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <path class="gate-body" d="M25,10 L68,30 L25,50 Z"/>
        <circle class="gate-body" cx="73" cy="30" r="5"/>
      </svg>
    `,
    "INPUT_PORTS": [
      { x: 18, y: 23 }
    ],
    "OUTPUT_PORTS": [
      { x: 76, y: 23 }
    ],
    "Categories": ["Basic Gates"]
  },
  // The plain gates. Their artwork, ports and size are generated, because
  // the number of inputs is a property of each placed gate rather than of
  // the type -- see gates.js. What sits here is each gate at its default
  // two inputs; a gate given more is resolved per node.
  ...GATE_PRIMITIVES,
  "CLOCK": {
    // Set at the bottom of this file, once the behaviours are defined.
    "Behaviour": null,
    "Logic": {
      "0": 0,
      "1": 1
    },
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <circle class="gate-body" cx="50" cy="30" r="20"/>
        <path class="gate-line" d="M36,30 Q41,21 46,30 T56,30 T66,30"/>
      </svg>
    `,
    "INPUT_PORTS": [],
    "OUTPUT_PORTS": [
      { x: 63, y: 23 }
    ],
    "Categories": ["Advanced Components"]
  },
  "TRISTATE": {
    // A buffer that can be switched out of the circuit. Enabled it passes
    // its input through; disabled it drives nothing, which this simulator
    // says as "nothing known" -- the same as a wire with no source. That
    // is what the third state is: not a value, but the absence of one.
    "Behaviour": null,
    "Logic": null,
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <path class="gate-body" d="M25,10 L68,30 L25,50 Z"/>
        <path class="gate-line" d="M46,8 V20"/>
      </svg>
    `,
    "INPUT_PORTS": [
      { x: 18, y: 23 },
      { x: 39, y: 1 }
    ],
    "OUTPUT_PORTS": [
      { x: 61, y: 23 }
    ],
    "Categories": ["Advanced Components"]
  },
  "7SEG": {
    "Behaviour": null,
    "Logic": null,
    "Graphic": `
      <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <rect class="seg-bezel" x="10" y="8" width="100" height="104" rx="6"/>
        <polygon class="seg" points="38,20 43,16 77,16 82,20 77,24 43,24"/>
        <polygon class="seg" points="84,22 89,26 87,50 82,54 77,50 79,26"/>
        <polygon class="seg" points="84,58 89,62 87,86 82,90 77,86 79,62"/>
        <polygon class="seg" points="38,92 43,88 77,88 82,92 77,96 43,96"/>
        <polygon class="seg" points="36,58 41,62 39,86 34,90 29,86 31,62"/>
        <polygon class="seg" points="36,22 41,26 39,50 34,54 29,50 31,26"/>
        <polygon class="seg" points="38,56 43,52 77,52 82,56 77,60 43,60"/>
      </svg>
    `,
    "Size": { width: 120, height: 120 },
    "INPUT_PORTS": [
      { x: 3, y: 14 },
      { x: 3, y: 40 },
      { x: 3, y: 66 },
      { x: 3, y: 92 }
    ],
    "OUTPUT_PORTS": [],
    "Categories": ["Advanced Components"]
  },
  "WIRE_PORT": {
    "Logic": {
      "0": 0,
      "1": 1
    },
    "Graphic": `
      <svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
        <circle class="wire-port-body" cx="8" cy="8" r="5"/>
      </svg>
    `,
    "Size": { width: 16, height: 16 },
    "INPUT_PORTS": [{
      x: 3,
      y: 3
    }],
    "OUTPUT_PORTS": [{
      x: 3,
      y: 3
    }],
    "Categories": [],
    "isWirePort": true
  }
});

export const TABS = reactive({
  tabs: {},
  activeTabId: null,
  nextTabId: 1
});

export let STEP_BY_STEP_MODE = 0; 

// Initialization flag to prevent saving blank state during startup
let isAppInitialized = false;

// World boundary: modules and panning are clamped to this rectangle
export const WORLD_BOUNDS = {
  minX: -3500,
  minY: -2500,
  maxX: 3500,
  maxY: 2500
};

export const CANVAS_VIEW = reactive({
  zoom: 1.0,
  panX: 0,
  panY: 0,
  zoomLevels: [0.25, 0.5, 0.75 ,1.0, 1.25 ,1.5, 1.75, 2.0],
  currentZoomIndex: 3,
  minZoom: 0.25,
  maxZoom: 2.0,
  // Actual pixel size of the canvas element (updated by Canvas.vue)
  canvasPixelWidth: 0,
  canvasPixelHeight: 0
});

export function clampPan() {
  // Use actual measured canvas size if available, otherwise fall back to estimate
  const viewportWidth = CANVAS_VIEW.canvasPixelWidth > 0
    ? CANVAS_VIEW.canvasPixelWidth
    : Math.max(window.innerWidth - 300, 400);
  const viewportHeight = CANVAS_VIEW.canvasPixelHeight > 0
    ? CANVAS_VIEW.canvasPixelHeight
    : Math.max(window.innerHeight - 100, 300);

  const worldViewW = viewportWidth / CANVAS_VIEW.zoom;
  const worldViewH = viewportHeight / CANVAS_VIEW.zoom;

  const worldW = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const worldH = WORLD_BOUNDS.maxY - WORLD_BOUNDS.minY;

  // Small padding (world units) so the dashed border line is always visible at the edge
  const pad = 20;

  if (worldViewW >= worldW + pad * 2) {
    // Viewport wider than world → center horizontally
    CANVAS_VIEW.panX = (worldViewW - (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX)) / 2;
  } else {
    const panXMin = worldViewW - WORLD_BOUNDS.maxX - pad;
    const panXMax = -WORLD_BOUNDS.minX + pad;
    CANVAS_VIEW.panX = Math.max(panXMin, Math.min(panXMax, CANVAS_VIEW.panX));
  }

  if (worldViewH >= worldH + pad * 2) {
    CANVAS_VIEW.panY = (worldViewH - (WORLD_BOUNDS.minY + WORLD_BOUNDS.maxY)) / 2;
  } else {
    const panYMin = worldViewH - WORLD_BOUNDS.maxY - pad;
    const panYMax = -WORLD_BOUNDS.minY + pad;
    CANVAS_VIEW.panY = Math.max(panYMin, Math.min(panYMax, CANVAS_VIEW.panY));
  }
}

/**
 * Everything worth keeping, as one string.
 *
 * The same shape goes to localStorage and onto the undo stack, so a step
 * that can be saved and reloaded is exactly a step that can be undone, and
 * the work of writing it out is done once per change rather than twice.
 */
function serializeState() {
  const customModules = {};
  for (const [key, value] of Object.entries(TRUTHTABLE)) {
    if (value.Subsystem) {
      customModules[key] = value;
    }
  }

  return JSON.stringify({ version: "1.0", customModules, tabs: TABS });
}

export function saveToLocalStorage(serialized = null) {
  try {
    localStorage.setItem('circuit-data', serialized ?? serializeState());
    console.log('Data saved to localStorage');
  } catch (error) {
    console.error('Error saving to localStorage:', error);
    if (error instanceof DOMException && error.code === 22) {
      console.warn('localStorage quota exceeded');
    }
  }
}

export function loadFromLocalStorage() {
  try {
    const savedData = localStorage.getItem('circuit-data');
    if (!savedData) {
      console.log('No saved data in localStorage');
      isAppInitialized = true;
      clearHistory();
      return false;
    }
    
    const data = JSON.parse(savedData);
    
    if (!data || typeof data !== 'object') {
      console.warn('Invalid data format in localStorage');
      return false;
    }
    
    if (data.customModules && typeof data.customModules === 'object') {
      for (const [key, value] of Object.entries(data.customModules)) {
        if (!TRUTHTABLE[key]) {
          TRUTHTABLE[key] = value;
        } else {
          let counter = 1;
          let newKey = `${key}_${counter}`;
          while (TRUTHTABLE[newKey]) {
            counter++;
            newKey = `${key}_${counter}`;
          }
          TRUTHTABLE[newKey] = value;
        }
      }
      console.log('Imported custom modules from localStorage');
    }
    
    if (data.tabs && data.tabs.tabs && typeof data.tabs.tabs === 'object') {
      const hasNonDefaultTabs = Object.keys(data.tabs.tabs).length > 0;
      if (hasNonDefaultTabs && Object.keys(TABS.tabs).length === 1) {
        const defaultTabId = Object.keys(TABS.tabs)[0];
        const defaultTab = TABS.tabs[defaultTabId];
        if (Object.keys(defaultTab.SYSTEM).length === 0) {
          delete TABS.tabs[defaultTabId];
        }
      }
      
      TABS.tabs = JSON.parse(JSON.stringify(data.tabs.tabs));
      TABS.activeTabId = data.tabs.activeTabId || null;
      TABS.nextTabId = data.tabs.nextTabId || 1;
      
      // Migrate all loaded tabs to wire model if needed
      for (const tabId of Object.keys(TABS.tabs)) {
        migrateToWireModel(TABS.tabs[tabId]);
      }

      if (Object.keys(TABS.tabs).length === 0) {
        createTab();
      } else if (!TABS.activeTabId || !TABS.tabs[TABS.activeTabId]) {
        TABS.activeTabId = Object.keys(TABS.tabs)[0];
      }
      
      console.log('Imported tabs from localStorage');
    }
    
    refreshAllCustomModuleVisuals();
    syncWiresToModules();

    isAppInitialized = true;
    saveToLocalStorage();
    clearHistory();

    return true;
  } catch (error) {
    console.error('Error loading from localStorage:', error);
    isAppInitialized = true;
    clearHistory();
    return false;
  }
}

// --- Undo -----------------------------------------------------------------
//
// A snapshot of the whole circuit per step, rather than an opposite for
// every kind of edit. The state is already written out in full on every
// change, for localStorage, so a snapshot costs nothing that was not being
// paid anyway -- and there is no edit it can fail to reverse, which is the
// way undo usually goes wrong.
//
// What counts as one step is the question a snapshot alone cannot answer.
// Dragging a component reports a new position on every pointer move, and a
// hundred of those are one step to the person who made them, so a gesture
// says where it begins and ends. Several changes made together in one go,
// like the two halves and the junction that branching a wire leaves
// behind, are one step too: they happen in a single turn, and only the
// first of them records anything.
//
// Moving the canvas is not a step at all. Undo puts back what the circuit
// was, and it would be a poor tool for that if half the presses only
// scrolled the view.

const UNDO_LIMIT = 60;

const undoStack = [];
const redoStack = [];

/** The state as it stood after the last change: the next thing to undo to. */
let lastSnapshot = null;

let groupOpen = false;
let groupRecorded = false;

/** How much there is to undo and redo, for the buttons that offer it. */
export const HISTORY = reactive({ undo: 0, redo: 0 });

function countHistory() {
  HISTORY.undo = undoStack.length;
  HISTORY.redo = redoStack.length;
}

/**
 * Begin a gesture: everything until endUndoGroup is one step.
 *
 * Opening a group closes any that was left open, so a gesture that ends
 * without saying so costs at most one merged step rather than swallowing
 * every edit that follows.
 */
export function beginUndoGroup() {
  groupOpen = true;
  groupRecorded = false;
}

export function endUndoGroup() {
  groupOpen = false;
  groupRecorded = false;
}

function recordUndoPoint() {
  if (lastSnapshot === null) return;

  if (groupOpen) {
    if (groupRecorded) return;
    groupRecorded = true;
  }

  undoStack.push(lastSnapshot);
  if (undoStack.length > UNDO_LIMIT) undoStack.shift();

  // Anything new makes the way forward a road not taken.
  redoStack.length = 0;
  countHistory();
}

/**
 * Put a remembered state back.
 *
 * The canvas is left where it is. Undo is for the circuit, and a view that
 * jumped about as steps were taken back would make it hard to watch what
 * was changing.
 */
function applyState(serialized) {
  const data = JSON.parse(serialized);

  for (const key of Object.keys(TRUTHTABLE)) {
    if (TRUTHTABLE[key].Subsystem && !data.customModules[key]) delete TRUTHTABLE[key];
  }
  for (const [key, value] of Object.entries(data.customModules || {})) {
    TRUTHTABLE[key] = value;
  }

  TABS.tabs = data.tabs.tabs;
  TABS.activeTabId = data.tabs.activeTabId;
  TABS.nextTabId = data.tabs.nextTabId;

  if (Object.keys(TABS.tabs).length === 0) {
    createTab();
  } else if (!TABS.activeTabId || !TABS.tabs[TABS.activeTabId]) {
    TABS.activeTabId = Object.keys(TABS.tabs)[0];
  }

  const active = TABS.tabs[TABS.activeTabId];
  if (active) {
    active.viewState = {
      zoom: CANVAS_VIEW.zoom,
      panX: CANVAS_VIEW.panX,
      panY: CANVAS_VIEW.panY,
      currentZoomIndex: CANVAS_VIEW.currentZoomIndex,
    };
  }

  syncWiresToModules();
}

function step(from, to) {
  if (from.length === 0) return false;

  endUndoGroup();

  const now = lastSnapshot ?? serializeState();
  const target = from.pop();

  to.push(now);
  applyState(target);
  lastSnapshot = target;

  countHistory();
  saveToLocalStorage(target);
  return true;
}

/** Take back the last change. */
export function undo() {
  return step(undoStack, redoStack);
}

/** Put back a change that was taken back. */
export function redo() {
  return step(redoStack, undoStack);
}

export function canUndo() {
  return HISTORY.undo > 0;
}

export function canRedo() {
  return HISTORY.redo > 0;
}

/** Forget the history, for a circuit that has just been loaded or cleared. */
export function clearHistory() {
  undoStack.length = 0;
  redoStack.length = 0;
  lastSnapshot = isAppInitialized ? serializeState() : null;
  endUndoGroup();
  countHistory();
}

/**
 * A change worth remembering: it goes on the undo stack and is saved.
 *
 * Called after the change has been made, so the state held from last time
 * is the state before it -- which is the one to come back to.
 */
function notifyStateChanged() {
  if (!isAppInitialized) return;

  recordUndoPoint();
  lastSnapshot = serializeState();
  saveToLocalStorage(lastSnapshot);
}

/**
 * A change to where the canvas is looking.
 *
 * Saved, so the view is where it was left next time, but not something to
 * undo.
 */
function notifyViewChanged() {
  if (!isAppInitialized) return;

  lastSnapshot = serializeState();
  saveToLocalStorage(lastSnapshot);
}

export function worldToScreen(worldX, worldY) {
  return {
    x: (worldX + CANVAS_VIEW.panX) * CANVAS_VIEW.zoom,
    y: (worldY + CANVAS_VIEW.panY) * CANVAS_VIEW.zoom
  };
}

export function screenToWorld(screenX, screenY) {
  return {
    x: screenX / CANVAS_VIEW.zoom - CANVAS_VIEW.panX,
    y: screenY / CANVAS_VIEW.zoom - CANVAS_VIEW.panY
  };
}

export function getActiveSystem() {
  if (!TABS.activeTabId || !TABS.tabs[TABS.activeTabId]) return {};
  return TABS.tabs[TABS.activeTabId].SYSTEM;
}

export function getActiveCurrentNodes() {
  if (!TABS.activeTabId || !TABS.tabs[TABS.activeTabId]) return [];
  return TABS.tabs[TABS.activeTabId].CURRENT_NODES;
}

export function getActiveWires() {
  if (!TABS.activeTabId || !TABS.tabs[TABS.activeTabId]) return {};
  if (!TABS.tabs[TABS.activeTabId].WIRES) {
    TABS.tabs[TABS.activeTabId].WIRES = {};
  }
  return TABS.tabs[TABS.activeTabId].WIRES;
}

export function getActiveNextWireId() {
  if (!TABS.activeTabId || !TABS.tabs[TABS.activeTabId]) return 1;
  if (!TABS.tabs[TABS.activeTabId].nextWireId) {
    TABS.tabs[TABS.activeTabId].nextWireId = 1;
  }
  return TABS.tabs[TABS.activeTabId].nextWireId;
}

function getPortScreenPos(moduleKey, portIndex, portType) {
  const system = getActiveSystem();
  const module = system[moduleKey];
  if (!module) return null;

  const definition = getNodeDefinition(module);
  const ports = definition?.[portType] || [];
  const port = ports[portIndex];
  if (!port) return null;

  const anchorOffset = definition?.isWirePort
    ? WIRE_PORT_CENTER_OFFSET
    : PORT_CENTER_OFFSET;

  return worldToScreen(
    module.Position.x + port.x + anchorOffset,
    module.Position.y + port.y + anchorOffset
  );
}

// --- Wire CRUD functions ---

export function createWire(sourceKey, sourcePort, targetKey, targetPort) {
  const wires = getActiveWires();
  const activeTab = TABS.tabs[TABS.activeTabId];
  if (!activeTab.nextWireId) activeTab.nextWireId = 1;
  
  const wireId = `w_${activeTab.nextWireId++}`;

  wires[wireId] = {
    id: wireId,
    source: { moduleKey: sourceKey, portIndex: sourcePort },
    target: { moduleKey: targetKey, portIndex: targetPort },
    bend: null
  };
  
  // Sync to module Inputs/Outputs for backward compatibility with simulation
  syncWiresToModules();
  
  markEditTabAsModified();
  notifyStateChanged();
  return wireId;
}

export function deleteWire(wireId) {
  const wires = getActiveWires();
  const wireToDelete = wires[wireId];
  if (!wireToDelete) return false;

  const detachedTargetKey = wireToDelete.target?.moduleKey || null;
  
  delete wires[wireId];
  
  // Sync to module Inputs/Outputs for backward compatibility
  syncWiresToModules();

  if (detachedTargetKey) {
    const activeSystem = getActiveSystem();
    const activeNodes = getActiveCurrentNodes();
    if (activeSystem[detachedTargetKey] && !activeNodes.includes(detachedTargetKey)) {
      activeNodes.push(detachedTargetKey);
    }
  }
  
  markEditTabAsModified();
  notifyStateChanged();
  return true;
}

export function getWiresFromPort(moduleKey, portIndex) {
  const wires = getActiveWires();
  return Object.values(wires).filter(
    w => w.source.moduleKey === moduleKey && w.source.portIndex === portIndex
  );
}

/** The value a node is driving out of one of its output ports. */
function valueAtPort(node, portIndex) {
  const state = node?.State;
  return normalizeSignal(Array.isArray(state) ? state[portIndex] : state);
}

/**
 * What one port of a placed component is carrying.
 *
 * An output carries what its component drives. An input carries what the
 * wire into it brings, which is the value at the far end of that wire --
 * the same value the wire itself is drawn with, so a port and the wire it
 * belongs to always agree. A port with nothing wired to it carries
 * nothing known.
 */
export function portSignal(nodeKey, portIndex, direction) {
  const system = getActiveSystem();
  const node = system[nodeKey];
  if (!node) return UNKNOWN;

  if (direction === 'output') return valueAtPort(node, portIndex);

  const incoming = getWiresToPort(nodeKey, portIndex);
  if (incoming.length === 0) return UNKNOWN;

  const wire = incoming[0];
  return valueAtPort(system[wire.source.moduleKey], wire.source.portIndex ?? 0);
}

export function getWiresToPort(moduleKey, portIndex) {
  const wires = getActiveWires();
  return Object.values(wires).filter(
    w => w.target.moduleKey === moduleKey && w.target.portIndex === portIndex
  );
}

export function getWireById(wireId) {
  const wires = getActiveWires();
  return wires[wireId] || null;
}

export function getWiresForModule(moduleKey) {
  const wires = getActiveWires();
  return Object.values(wires).filter(
    w => w.source.moduleKey === moduleKey || w.target.moduleKey === moduleKey
  );
}

export function deleteWiresForModule(moduleKey) {
  const wires = getActiveWires();
  const toDelete = Object.keys(wires).filter(
    id => wires[id].source.moduleKey === moduleKey || wires[id].target.moduleKey === moduleKey
  );
  for (const id of toDelete) {
    delete wires[id];
  }
}

/**
 * Record where the user put a wire.
 *
 * Which offset it is depends on the wire's shape: a wire with room ahead of
 * it is moved sideways, one that has to double back is moved up and down.
 * The two are kept apart so that a wire changing shape, because something
 * it connects has moved, does not inherit a number that meant something
 * else.
 */
/**
 * Record where the user has bent a wire.
 *
 * A route is a vertical, a run across, and a second vertical, and a bend
 * holds an offset for each. They are kept together so a wire that changes
 * shape -- because something it connects has moved -- does not end up
 * half positioned by hand and half not.
 */
export function updateWireBend(wireId, bend) {
  const wires = getActiveWires();
  if (!wires[wireId]) return;

  wires[wireId].bend = { dx1: bend.dx1 || 0, dy: bend.dy || 0, dx2: bend.dx2 || 0 };
}

// Rebuild module Inputs/Outputs arrays from WIRES store
// This keeps the simulation engine working without changes
export function syncWiresToModules() {
  const activeSystem = getActiveSystem();
  const wires = getActiveWires();
  
  // Clear all Inputs/Outputs
  for (const key in activeSystem) {
    activeSystem[key].Inputs = [];
    activeSystem[key].Outputs = [];
  }
  
  // Rebuild from wires
  for (const [wireId, wire] of Object.entries(wires)) {
    const srcModule = activeSystem[wire.source.moduleKey];
    const tgtModule = activeSystem[wire.target.moduleKey];
    if (!srcModule || !tgtModule) continue;
    
    srcModule.Outputs.push({
      key: wire.target.moduleKey,
      port: wire.target.portIndex,
      fromPort: wire.source.portIndex,
      bend: wire.bend || null,
      wireId: wireId
    });
    
    tgtModule.Inputs.push({
      key: wire.source.moduleKey,
      port: wire.source.portIndex,
      toPort: wire.target.portIndex,
      wireId: wireId
    });
  }
}

// Migrate old module-embedded connections to WIRES store
export function migrateToWireModel(tabData) {
  if (tabData.WIRES && Object.keys(tabData.WIRES).length > 0) {
    return; // Already migrated
  }
  
  if (!tabData.WIRES) tabData.WIRES = {};
  if (!tabData.nextWireId) tabData.nextWireId = 1;
  
  const system = tabData.SYSTEM;
  if (!system) return;
  
  // Track wires we've already created to avoid duplicates
  // (since each connection appears in both source.Outputs and target.Inputs)
  const created = new Set();
  
  for (const [key, module] of Object.entries(system)) {
    if (!Array.isArray(module.Outputs)) continue;
    for (const conn of module.Outputs) {
      const targetKey = typeof conn === 'string' ? conn : conn.key;
      const targetPort = typeof conn === 'string' ? 0 : (conn.port || 0);
      const sourcePort = typeof conn === 'string' ? 0 : (conn.fromPort || 0);
      
      const sig = `${key}:${sourcePort}->${targetKey}:${targetPort}`;
      if (created.has(sig)) continue;
      created.add(sig);
      
      const wireId = `w_${tabData.nextWireId++}`;
      tabData.WIRES[wireId] = {
        id: wireId,
        source: { moduleKey: key, portIndex: sourcePort },
        target: { moduleKey: targetKey, portIndex: targetPort },
        bend: null
      };
    }
  }
}

// function generated with help from GPT-5
export const SYSTEM = new Proxy({}, {
  get(target, prop) {
    return getActiveSystem()[prop];
  },
  set(target, prop, value) {
    const activeSystem = getActiveSystem();
    activeSystem[prop] = value;
    return true;
  },
  has(target, prop) {
    return prop in getActiveSystem();
  },
  deleteProperty(target, prop) {
    const activeSystem = getActiveSystem();
    delete activeSystem[prop];
    return true;
  },
  ownKeys(target) {
    return Object.keys(getActiveSystem());
  },
  getOwnPropertyDescriptor(target, prop) {
    const activeSystem = getActiveSystem();
    return Object.getOwnPropertyDescriptor(activeSystem, prop);
  }
});

// function generated with help from GPT-5
export const CURRENT_NODES = new Proxy([], {
  get(target, prop) {
    const activeNodes = getActiveCurrentNodes();
    if (prop === 'length') return activeNodes.length;
    if (prop === 'push') return (...args) => activeNodes.push(...args);
    if (prop === 'pop') return () => activeNodes.pop();
    if (prop === 'splice') return (...args) => activeNodes.splice(...args);
    if (prop === 'indexOf') return (item) => activeNodes.indexOf(item);
    if (prop === 'includes') return (item) => activeNodes.includes(item);
    if (prop === 'filter') return (fn) => activeNodes.filter(fn);
    if (prop === 'forEach') return (fn) => activeNodes.forEach(fn);
    if (prop === Symbol.iterator) return () => activeNodes[Symbol.iterator]();
    return activeNodes[prop];
  },
  set(target, prop, value) {
    const activeNodes = getActiveCurrentNodes();
    if (prop === 'length') {
      activeNodes.length = value;
      return true;
    }
    activeNodes[prop] = value;
    return true;
  }
});

function getNextCircuitTabNumber() {
  let highest = 0;

  for (const tab of Object.values(TABS.tabs)) {
    const match = /^Circuit\s+(\d+)$/.exec(tab.name || "");
    if (!match) continue;
    const number = parseInt(match[1], 10);
    if (number > highest) {
      highest = number;
    }
  }

  return highest + 1;
}

export function createTab(name = null) {
  const tabId = `tab_${TABS.nextTabId++}`;
  const tabName = name || `Circuit ${getNextCircuitTabNumber()}`;
  
  TABS.tabs[tabId] = {
    name: tabName,
    SYSTEM: {},
    CURRENT_NODES: [],
    WIRES: {},
    nextWireId: 1,
    isEditTab: false,
    viewState: {
      zoom: 1.0,
      panX: 0,
      panY: 0,
      currentZoomIndex: 2
    }
  };

  switchTab(tabId);
  return tabId;
}

export function createEditTab(moduleName) {
  if (!TRUTHTABLE[moduleName] || !TRUTHTABLE[moduleName].Subsystem) {
    console.warn(`Module ${moduleName} does not have a subsystem to edit`);
    return null;
  }

  const tabId = `edit_${moduleName}_${TABS.nextTabId++}`;
  const tabName = `Edit: ${moduleName}`;
  
  // Deep copy the subsystem for editing
  const subsystemCopy = JSON.parse(JSON.stringify(TRUTHTABLE[moduleName].Subsystem));
  
  // Load saved wires if available, otherwise will migrate from module connections
  const savedWires = TRUTHTABLE[moduleName].SubsystemWires 
    ? JSON.parse(JSON.stringify(TRUTHTABLE[moduleName].SubsystemWires)) 
    : {};
  const savedNextWireId = TRUTHTABLE[moduleName].SubsystemNextWireId || 1;
  
  TABS.tabs[tabId] = {
    name: tabName,
    SYSTEM: subsystemCopy,
    CURRENT_NODES: [],
    WIRES: savedWires,
    nextWireId: savedNextWireId,
    isEditTab: true,
    originalModuleName: moduleName,
    hasUnsavedChanges: false,
    viewState: {
      zoom: 1.0,
      panX: 0,
      panY: 0,
      currentZoomIndex: 2
    }
  };
  
  // Migrate old-style module connections to wire model if WIRES is empty
  migrateToWireModel(TABS.tabs[tabId]);
  
  TABS.activeTabId = tabId;
  
  // Sync wires to module Inputs/Outputs for the newly active tab
  syncWiresToModules();
  
  notifyStateChanged();
  return tabId;
}

export function switchTab(tabId) {
  if (!TABS.tabs[tabId]) {
    console.warn(`Tab ${tabId} does not exist`);
    return false;
  }
  
  // Save current view state before switching
  if (TABS.activeTabId && TABS.tabs[TABS.activeTabId]) {
    TABS.tabs[TABS.activeTabId].viewState = {
      zoom: CANVAS_VIEW.zoom,
      panX: CANVAS_VIEW.panX,
      panY: CANVAS_VIEW.panY,
      currentZoomIndex: CANVAS_VIEW.currentZoomIndex
    };
  }
  
  TABS.activeTabId = tabId;
  
  // Sync wires to module Inputs/Outputs for the newly active tab
  syncWiresToModules();
  
  // Restore view state for new active tab
  if (TABS.tabs[tabId].viewState) {
    CANVAS_VIEW.zoom = TABS.tabs[tabId].viewState.zoom;
    CANVAS_VIEW.panX = TABS.tabs[tabId].viewState.panX;
    CANVAS_VIEW.panY = TABS.tabs[tabId].viewState.panY;
    CANVAS_VIEW.currentZoomIndex = TABS.tabs[tabId].viewState.currentZoomIndex;
    clampPan();
  } else {
    // Initialize if missing
    TABS.tabs[tabId].viewState = {
      zoom: 1.0,
      panX: 0,
      panY: 0,
      currentZoomIndex: 2
    };
    CANVAS_VIEW.zoom = 1.0;
    CANVAS_VIEW.panX = 0;
    CANVAS_VIEW.panY = 0;
    CANVAS_VIEW.currentZoomIndex = 2;
  }
  
  notifyViewChanged();
  return true;
}

export function deleteTab(tabId) {
  if (!TABS.tabs[tabId]) return false;
  
  delete TABS.tabs[tabId];
  
  if (TABS.activeTabId === tabId) {
    const remainingTabs = Object.keys(TABS.tabs);
    TABS.activeTabId = remainingTabs.length > 0 ? remainingTabs[0] : null;
  }
  
  if (Object.keys(TABS.tabs).length === 0) {
    createTab();
  }
  
  notifyStateChanged();
  return true;
}

export function renameTab(tabId, newName) {
  if (!TABS.tabs[tabId]) return false;
  if (TABS.tabs[tabId].isEditTab) return false;
  
  TABS.tabs[tabId].name = newName;
  notifyStateChanged();
  return true;
}

export function getAllTabs() {
  return Object.keys(TABS.tabs).map(id => ({
    id,
    name: TABS.tabs[id].name,
    isActive: id === TABS.activeTabId,
    isEditTab: TABS.tabs[id].isEditTab || false,
    hasUnsavedChanges: TABS.tabs[id].hasUnsavedChanges || false,
    originalModuleName: TABS.tabs[id].originalModuleName || null
  }));
}

export function getActiveTabInfo() {
  const activeTab = TABS.tabs[TABS.activeTabId];
  if (!activeTab) return null;

  return {
    id: TABS.activeTabId,
    name: activeTab.name,
    isEditTab: !!activeTab.isEditTab,
    originalModuleName: activeTab.originalModuleName || null,
    hasUnsavedChanges: !!activeTab.hasUnsavedChanges
  };
}

export function getActiveEditModuleData() {
  const activeTab = TABS.tabs[TABS.activeTabId];
  if (!activeTab || !activeTab.isEditTab || !activeTab.originalModuleName) {
    return null;
  }

  const moduleDef = TRUTHTABLE[activeTab.originalModuleName];
  if (!moduleDef || !moduleDef.Subsystem) {
    return null;
  }

  return {
    moduleName: activeTab.originalModuleName,
    moduleColor: extractModuleColor(moduleDef)
  };
}

function getSubsystemBoundaryNodes(system, wires = null) {
  const inputNodes = [];
  const outputNodes = [];
  const outputSeen = new Set();

  const addOutputNode = (nodeKey) => {
    if (!nodeKey || outputSeen.has(nodeKey)) return;
    if (!system[nodeKey]) return;
    outputSeen.add(nodeKey);
    outputNodes.push(nodeKey);
  };

  for (const nodeKey in system) {
    const truthType = system[nodeKey]["Truth"];
    if (truthType === "IN" || truthType === "CLOCK") {
      inputNodes.push(nodeKey);
    } else if (truthType === "OUT") {
      addOutputNode(nodeKey);
    }
  }

  // Treat 7SEG as a boundary output source by exposing the signals wired into it.
  // Output order follows 7SEG input port index (0..3), and only connected ports are included.
  for (const [nodeKey, node] of Object.entries(system)) {
    if (node?.Truth !== "7SEG") continue;

    const sourcesByPort = [null, null, null, null];

    if (wires && typeof wires === 'object') {
      for (const wire of Object.values(wires)) {
        if (!wire?.target || wire.target.moduleKey !== nodeKey) continue;
        const portIndex = wire.target.portIndex ?? 0;
        if (portIndex < 0 || portIndex > 3) continue;
        sourcesByPort[portIndex] = wire.source?.moduleKey || null;
      }
    } else if (Array.isArray(node.Inputs)) {
      for (const conn of node.Inputs) {
        const portIndex = conn?.toPort ?? 0;
        if (portIndex < 0 || portIndex > 3) continue;
        sourcesByPort[portIndex] = conn?.key || null;
      }
    }

    for (let portIndex = 0; portIndex < 4; portIndex++) {
      addOutputNode(sourcesByPort[portIndex]);
    }
  }

  inputNodes.sort((a, b) => (system[a]?.Position?.y || 0) - (system[b]?.Position?.y || 0));
  outputNodes.sort((a, b) => (system[a]?.Position?.y || 0) - (system[b]?.Position?.y || 0));

  return { inputNodes, outputNodes };
}

function lightenColor(color, amount = 0.6) {
  const hex = (color || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return '#c7ced1';

  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  const newR = Math.round(r + (255 - r) * amount);
  const newG = Math.round(g + (255 - g) * amount);
  const newB = Math.round(b + (255 - b) * amount);

  return `#${newR.toString(16).padStart(2, '0')}${newG.toString(16).padStart(2, '0')}${newB.toString(16).padStart(2, '0')}`;
}

const DEFAULT_MODULE_COLOR = '#455a64';

// Custom modules store their colour explicitly. The regex only still matters
// for modules saved before ModuleColor existed; built-in gates paint with
// var(--gate-stroke) and deliberately fall through to the default.
function extractModuleColor(moduleDef) {
  if (moduleDef?.ModuleColor) return moduleDef.ModuleColor;
  const match = (moduleDef?.Graphic || '').match(/stroke="(#[0-9a-fA-F]{6})"/);
  return match ? match[1] : DEFAULT_MODULE_COLOR;
}

/**
 * What each boundary node is called, for the pins on a module's box.
 *
 * The name a person gave the switch or the lamp inside the circuit, so a
 * module's pins say what they are rather than where they happen to sit.
 * Unlabelled, a pin falls back to the node's own name, which at least
 * matches what is written inside the module when it is opened.
 */
function boundaryLabels(subsystem, nodeKeys) {
  return (nodeKeys || []).map((key) => {
    const label = String(subsystem?.[key]?.Label || '').trim();
    return label || key;
  });
}

/**
 * A custom component's artwork: a labelled box, like the flip-flops.
 *
 * The same drawing as the ready-made components, which is the point: a
 * component someone built is a component, and a rectangle with its pins
 * named is what a schematic uses for one. Its own colour is the only
 * thing that sets it apart.
 */
function buildCustomModuleVisuals(moduleName, inputLabels, outputLabels, moduleColor = '#455a64') {
  const visuals = buildBoxVisuals({
    name: moduleName,
    inputs: inputLabels,
    outputs: outputLabels,
    fill: lightenColor(moduleColor, 0.7),
    stroke: moduleColor,
  });

  return {
    graphic: visuals.graphic,
    inputPorts: visuals.inputPorts,
    outputPorts: visuals.outputPorts,
    size: visuals.size,
  };
}

/** Redraw a custom component from the circuit inside it. */
function refreshCustomModuleVisuals(definition, name) {
  if (!definition?.Subsystem) return;

  const visuals = buildCustomModuleVisuals(
    name,
    boundaryLabels(definition.Subsystem, definition.InputNodes),
    boundaryLabels(definition.Subsystem, definition.OutputNodes),
    definition.ModuleColor || '#455a64'
  );

  definition.Graphic = visuals.graphic;
  definition.Size = visuals.size;
  definition.INPUT_PORTS = visuals.inputPorts;
  definition.OUTPUT_PORTS = visuals.outputPorts;
}

/**
 * Redraw every custom component that was loaded from an earlier session.
 *
 * Their artwork is saved along with them, so one built before the box was
 * would keep its old shape for ever. Wires are held by port index, so they
 * follow the pins to wherever the new drawing puts them.
 */
function refreshAllCustomModuleVisuals() {
  for (const [name, definition] of Object.entries(TRUTHTABLE)) {
    refreshCustomModuleVisuals(definition, name);
  }
}

export function saveEditTab() {
  const activeTab = TABS.tabs[TABS.activeTabId];
  if (!activeTab || !activeTab.isEditTab) {
    console.warn('Current tab is not an edit tab');
    return false;
  }

  const moduleName = activeTab.originalModuleName;
  if (!TRUTHTABLE[moduleName]) {
    console.warn(`Module ${moduleName} not found in TRUTHTABLE`);
    return false;
  }

  const moduleDef = TRUTHTABLE[moduleName];
  const subsystemCopy = JSON.parse(JSON.stringify(activeTab.SYSTEM));
  const { inputNodes, outputNodes } = getSubsystemBoundaryNodes(activeTab.SYSTEM, activeTab.WIRES);
  const moduleColor = extractModuleColor(moduleDef);
  const visuals = buildCustomModuleVisuals(
    moduleName,
    boundaryLabels(subsystemCopy, inputNodes),
    boundaryLabels(subsystemCopy, outputNodes),
    moduleColor
  );

  moduleDef.Subsystem = subsystemCopy;
  moduleDef.InputNodes = inputNodes;
  moduleDef.OutputNodes = outputNodes;
  moduleDef.INPUT_PORTS = visuals.inputPorts;
  moduleDef.OUTPUT_PORTS = visuals.outputPorts;
  moduleDef.Graphic = visuals.graphic;
  moduleDef.Size = visuals.size;
  moduleDef.ModuleColor = moduleColor;
  
  // Also save wires data for the subsystem
  moduleDef.SubsystemWires = JSON.parse(JSON.stringify(activeTab.WIRES || {}));
  moduleDef.SubsystemNextWireId = activeTab.nextWireId || 1;

  // Reset cached internal subsystem state in existing instances so they rebuild next simulation tick
  for (const tabData of Object.values(TABS.tabs)) {
    if (!tabData?.SYSTEM) continue;
    for (const instance of Object.values(tabData.SYSTEM)) {
      if (instance?.Truth === moduleName) {
        delete instance.InternalState;
      }
    }
  }
  
  activeTab.hasUnsavedChanges = false;
  
  recalculateModuleLogic(moduleName);
  
  notifyStateChanged();
  
  console.log(`Module ${moduleName} has been updated`);
  return true;
}

/**
 * Note that the module being edited in this tab has unsaved changes.
 *
 * Only the flag. Saving is the caller's to do, with recordChange, because
 * every caller has a change of its own to record and two records of one
 * change would be two presses of undo to take it back.
 */
export function markEditTabAsModified() {
  const activeTab = TABS.tabs[TABS.activeTabId];
  if (activeTab && activeTab.isEditTab) {
    activeTab.hasUnsavedChanges = true;
  }
}

/**
 * Record a change made to the circuit's data directly, rather than through
 * one of the functions here: save it, and make it something undo can take
 * back.
 */
export function recordChange() {
  notifyStateChanged();
}

function recalculateModuleLogic(moduleName) {
  console.log(`Logic recalculation for ${moduleName} would happen here`);
}

if (Object.keys(TABS.tabs).length === 0) {
  createTab();
}

// Snap a value to the nearest quarter-grid step (grid = 25, step = 6.25)
export function snapToGrid(v, step = 5) {
  return Math.round(v / step) * step;
}

// Function generated with help from GPT-5
export function addModuleInstance(name, x = 0, y = 0) {
  const activeSystem = getActiveSystem();
  const activeNodes = getActiveCurrentNodes();

  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const keyPattern = new RegExp(`^${escapedName}(\\d+)$`);
  let maxId = 0;

  for (const existingKey of Object.keys(activeSystem)) {
    const match = existingKey.match(keyPattern);
    if (!match) continue;
    const numericId = Number.parseInt(match[1], 10);
    if (Number.isNaN(numericId)) continue;
    if (numericId > maxId) maxId = numericId;
  }

  let id = maxId + 1;
  let key = `${name}${id}`;
  while (activeSystem[key]) {
    id += 1;
    key = `${name}${id}`;
  }

  activeSystem[key] = {
    // A switch and a clock have a definite starting value; everything else
    // starts unknown until something drives it.
    State: (name === "IN" || name === "CLOCK") ? 0 : null,
    Truth: name,
    Inputs: [],
    Outputs: [],
    Position: {
      x: snapToGrid(x),
      y: snapToGrid(y)
    },
    Label: ""
  };

  if (name == "IN" || name == "CLOCK") {
    activeNodes.push(key);
    console.log("Current nodes updated:", activeNodes);
  }

  console.log("Module added:", key, activeSystem);
  
  markEditTabAsModified();
  notifyStateChanged();
  
  return key;
}

export function setModuleLabel(key, label, side = null) {
  const activeSystem = getActiveSystem();
  if (activeSystem[key]) {
    activeSystem[key].Label = label;
    if (typeof side === 'string' && ['top', 'right', 'bottom', 'left'].includes(side)) {
      activeSystem[key].LabelSide = side;
    }
    notifyStateChanged();
  }
}

/**
 * Change how many inputs one gate has.
 *
 * Wires are held by port index and their ends are worked out afresh on
 * every redraw, so the wires already on this gate simply follow its ports
 * to wherever they move. Growing therefore costs nothing: ports 0 upwards
 * keep their wires, and the new ports arrive unwired.
 *
 * Shrinking is the case that loses something. The ports above the new count
 * stop existing, so the wires into them are cut. The caller is told how
 * many went, because a wire disappearing without a word looks like a bug.
 *
 * Returns null if this component's inputs cannot be changed.
 */
export function setModuleInputCount(key, count) {
  const activeSystem = getActiveSystem();
  const node = activeSystem[key];
  if (!node || !isScalableGate(node.Truth)) return null;

  const next = clampInputCount(count);
  const current = clampInputCount(node.InputCount ?? DEFAULT_INPUT_COUNT);
  if (next === current) return { count: next, removedWires: 0 };

  let removedWires = 0;

  if (next < current) {
    const wires = getActiveWires();
    for (const [wireId, wire] of Object.entries(wires)) {
      if (wire.target?.moduleKey !== key) continue;
      if ((wire.target.portIndex ?? 0) < next) continue;
      delete wires[wireId];
      removedWires += 1;
    }
  }

  node.InputCount = next;

  if (removedWires > 0) syncWiresToModules();

  // The gate has to be worked out again either way: it has either lost a
  // driver, or gained an input that nothing drives yet.
  resolve_node(key);

  const activeNodes = getActiveCurrentNodes();
  if (!activeNodes.includes(key)) activeNodes.push(key);

  markEditTabAsModified();
  notifyStateChanged();

  return { count: next, removedWires };
}

/**
 * Turn a component to face a different way.
 *
 * Its ports move, but they keep their order: input 0 is still input 0, so
 * every wire stays on the port it was drawn to and simply follows it round.
 *
 * The component is turned about the middle of its box rather than its
 * corner. A quarter turn swaps the box's width and height, and turning
 * about the corner would throw a tall gate sideways across the canvas
 * instead of spinning it where it stands.
 */
export function setModuleFacing(key, facing) {
  const activeSystem = getActiveSystem();
  const node = activeSystem[key];
  if (!node) return null;

  const definition = getNodeDefinition(node);
  if (!definition || definition.isWirePort) return null;

  const next = normalizeFacing(facing);
  if (next === normalizeFacing(node.Facing)) return { facing: next };

  const before = getNodeSize(node);
  node.Facing = next;
  const after = getNodeSize(node);

  node.Position = {
    x: snapToGrid(node.Position.x + (before.width - after.width) / 2),
    y: snapToGrid(node.Position.y + (before.height - after.height) / 2),
  };

  markEditTabAsModified();
  notifyStateChanged();

  return { facing: next };
}

export function updateModulePosition(key, x, y) {
  const activeSystem = getActiveSystem();
  if (activeSystem[key]) {
    activeSystem[key].Position = {
      x: x,
      y: y
    };
    
    markEditTabAsModified();
    notifyStateChanged();
  }
}

// function generated with help from GPT-5
function adjustPanForZoomChange(oldZoom, newZoom) {
  const viewportWidth = window.innerWidth - 300; 
  const viewportHeight = window.innerHeight - 100;
  
  const canvasWidth = Math.max(viewportWidth || 600, 400);
  const canvasHeight = Math.max(viewportHeight || 500, 300);
  
  const centerScreenX = canvasWidth / 2;
  const centerScreenY = canvasHeight / 2;
  
  const worldCenterX = (centerScreenX / oldZoom) - CANVAS_VIEW.panX;
  const worldCenterY = (centerScreenY / oldZoom) - CANVAS_VIEW.panY;
  
  CANVAS_VIEW.panX = (centerScreenX / newZoom) - worldCenterX;
  CANVAS_VIEW.panY = (centerScreenY / newZoom) - worldCenterY;
  
  clampPan();
}

// Function generated with help from GPT-5
export function zoomIn() {
  if (CANVAS_VIEW.currentZoomIndex < CANVAS_VIEW.zoomLevels.length - 1) {
    const oldZoom = CANVAS_VIEW.zoom;
    CANVAS_VIEW.currentZoomIndex++;
    const newZoom = CANVAS_VIEW.zoomLevels[CANVAS_VIEW.currentZoomIndex];
    
    adjustPanForZoomChange(oldZoom, newZoom);
    
    CANVAS_VIEW.zoom = newZoom;
    clampPan();

    if (TABS.activeTabId && TABS.tabs[TABS.activeTabId]) {
      TABS.tabs[TABS.activeTabId].viewState.zoom = CANVAS_VIEW.zoom;
      TABS.tabs[TABS.activeTabId].viewState.panX = CANVAS_VIEW.panX;
      TABS.tabs[TABS.activeTabId].viewState.panY = CANVAS_VIEW.panY;
      TABS.tabs[TABS.activeTabId].viewState.currentZoomIndex = CANVAS_VIEW.currentZoomIndex;
    }
    
    notifyViewChanged();
    return true;
  }
  return false;
}

export function zoomOut() {
  if (CANVAS_VIEW.currentZoomIndex > 0) {
    const oldZoom = CANVAS_VIEW.zoom;
    CANVAS_VIEW.currentZoomIndex--;
    const newZoom = CANVAS_VIEW.zoomLevels[CANVAS_VIEW.currentZoomIndex];
    
    adjustPanForZoomChange(oldZoom, newZoom);
    
    CANVAS_VIEW.zoom = newZoom;
    clampPan();

    if (TABS.activeTabId && TABS.tabs[TABS.activeTabId]) {
      TABS.tabs[TABS.activeTabId].viewState.zoom = CANVAS_VIEW.zoom;
      TABS.tabs[TABS.activeTabId].viewState.panX = CANVAS_VIEW.panX;
      TABS.tabs[TABS.activeTabId].viewState.panY = CANVAS_VIEW.panY;
      TABS.tabs[TABS.activeTabId].viewState.currentZoomIndex = CANVAS_VIEW.currentZoomIndex;
    }
    
    notifyViewChanged();
    return true;
  }
  return false;
}

export function setZoom(zoomLevel) {
  const index = CANVAS_VIEW.zoomLevels.indexOf(zoomLevel);
  if (index !== -1) {
    CANVAS_VIEW.currentZoomIndex = index;
    CANVAS_VIEW.zoom = zoomLevel;
    

    if (TABS.activeTabId && TABS.tabs[TABS.activeTabId]) {
      TABS.tabs[TABS.activeTabId].viewState.zoom = CANVAS_VIEW.zoom;
      TABS.tabs[TABS.activeTabId].viewState.currentZoomIndex = CANVAS_VIEW.currentZoomIndex;
    }
    
    notifyViewChanged();
    return true;
  }
  return false;
}

export function getZoomLevel() {
  return CANVAS_VIEW.zoom;
}

export function getZoomPercentage() {
  return Math.round(CANVAS_VIEW.zoom * 100);
}

export function canZoomIn() {
  return CANVAS_VIEW.currentZoomIndex < CANVAS_VIEW.zoomLevels.length - 1;
}

export function canZoomOut() {
  return CANVAS_VIEW.currentZoomIndex > 0;
}

function adjustPanForZoomAtPoint(oldZoom, newZoom, screenX, screenY) {
  const worldX = (screenX / oldZoom) - CANVAS_VIEW.panX;
  const worldY = (screenY / oldZoom) - CANVAS_VIEW.panY;
  
  CANVAS_VIEW.panX = (screenX / newZoom) - worldX;
  CANVAS_VIEW.panY = (screenY / newZoom) - worldY;
  
  clampPan();
}

export function setZoomSmooth(zoomLevel, screenX = null, screenY = null) {
  const oldZoom = CANVAS_VIEW.zoom;
  const newZoom = Math.max(CANVAS_VIEW.minZoom, Math.min(CANVAS_VIEW.maxZoom, zoomLevel));
  
  if (newZoom === oldZoom) return false;
  
  let closestIndex = 0;
  let minDiff = Math.abs(CANVAS_VIEW.zoomLevels[0] - newZoom);
  for (let i = 1; i < CANVAS_VIEW.zoomLevels.length; i++) {
    const diff = Math.abs(CANVAS_VIEW.zoomLevels[i] - newZoom);
    if (diff < minDiff) {
      minDiff = diff;
      closestIndex = i;
    }
  }
  CANVAS_VIEW.currentZoomIndex = closestIndex;
  
  if (screenX !== null && screenY !== null) {
    adjustPanForZoomAtPoint(oldZoom, newZoom, screenX, screenY);
  } else {
    adjustPanForZoomChange(oldZoom, newZoom);
  }
  
  CANVAS_VIEW.zoom = newZoom;
  clampPan();
  
  if (TABS.activeTabId && TABS.tabs[TABS.activeTabId]) {
    TABS.tabs[TABS.activeTabId].viewState.zoom = CANVAS_VIEW.zoom;
    TABS.tabs[TABS.activeTabId].viewState.panX = CANVAS_VIEW.panX;
    TABS.tabs[TABS.activeTabId].viewState.panY = CANVAS_VIEW.panY;
    TABS.tabs[TABS.activeTabId].viewState.currentZoomIndex = CANVAS_VIEW.currentZoomIndex;
  }
  
  notifyViewChanged();
  return true;
}

export function setPan(x, y) {
  CANVAS_VIEW.panX = x;
  CANVAS_VIEW.panY = y;
  clampPan();

  if (TABS.activeTabId && TABS.tabs[TABS.activeTabId]) {
    TABS.tabs[TABS.activeTabId].viewState.panX = CANVAS_VIEW.panX;
    TABS.tabs[TABS.activeTabId].viewState.panY = CANVAS_VIEW.panY;
  }
  
  notifyViewChanged();
}

export function addToPan(deltaX, deltaY) {
  CANVAS_VIEW.panX += deltaX;
  CANVAS_VIEW.panY += deltaY;
  clampPan();

  if (TABS.activeTabId && TABS.tabs[TABS.activeTabId]) {
    TABS.tabs[TABS.activeTabId].viewState.panX = CANVAS_VIEW.panX;
    TABS.tabs[TABS.activeTabId].viewState.panY = CANVAS_VIEW.panY;
  }
  
  notifyViewChanged();
}

export function resetView() {
  CANVAS_VIEW.zoom = 1.0;
  CANVAS_VIEW.currentZoomIndex = 3;
  CANVAS_VIEW.panX = 0;
  CANVAS_VIEW.panY = 0;
  clampPan();

  if (TABS.activeTabId && TABS.tabs[TABS.activeTabId]) {
    TABS.tabs[TABS.activeTabId].viewState = {
      zoom: 1.0,
      panX: CANVAS_VIEW.panX,
      panY: CANVAS_VIEW.panY,
      currentZoomIndex: 3
    };
  }
  
  notifyViewChanged();
}

/**
 * The file name to offer when a circuit is saved out.
 *
 * It is the tab's own name, so the file on disk matches the tab it came
 * from and a folder of them can be told apart. A tab can be called
 * anything, though, and a file cannot: the characters a file system
 * refuses are dropped, as are leading and trailing dots, which name a
 * hidden file on one system and are not allowed at all on another. A tab
 * whose name survives none of that falls back to a plain one.
 */
export function exportFileName(tabName, extension = 'json') {
  const cleaned = String(tabName ?? '')
    // Reserved by one file system or another, plus the control characters.
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .trim()
    // Long enough for any name worth reading, short enough for every file
    // system to accept it.
    .slice(0, 60)
    .trim();

  return `${cleaned || 'circuit'}.${extension}`;
}

/**
 * The custom components one circuit needs, including the ones inside those.
 *
 * A module built from other modules carries them inside it, and a file
 * that left them out would import a component that cannot be drawn or
 * simulated.
 */
export function customModulesUsedBy(system, found = new Set()) {
  for (const node of Object.values(system || {})) {
    const name = node?.Truth;
    if (!name || found.has(name)) continue;

    const definition = TRUTHTABLE[name];
    if (!definition?.Subsystem) continue;

    found.add(name);
    customModulesUsedBy(definition.Subsystem, found);
  }

  return found;
}

/**
 * What a saved circuit holds.
 *
 * The tab being looked at, and nothing else. Saving every tab meant that
 * loading one circuit back brought every circuit with it, each as another
 * tab -- so a file saved and reloaded twice left three copies of
 * everything. The same goes for the custom components: only the ones this
 * circuit actually uses travel with it.
 */
export function exportPayload() {
  const activeTab = TABS.tabs[TABS.activeTabId];
  if (!activeTab) return null;

  const customModules = {};
  for (const name of customModulesUsedBy(activeTab.SYSTEM)) {
    customModules[name] = TRUTHTABLE[name];
  }

  return {
    version: "1.0",
    customModules,
    tabs: {
      tabs: { [TABS.activeTabId]: activeTab },
      activeTabId: TABS.activeTabId,
      nextTabId: TABS.nextTabId,
    },
  };
}

export function exportData() {
  const combined = exportPayload();
  if (!combined) return;

  const blob = new Blob([JSON.stringify(combined, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFileName(TABS.tabs[TABS.activeTabId]?.name);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * What makes a custom component the component it is.
 *
 * The circuit inside it, its boundary, and its colour. Not its artwork,
 * which is drawn from those and redrawn whenever the drawing changes, and
 * not the values its gates happened to be holding, which are cleared
 * every time it is placed.
 *
 * Compared on the whole saved entry instead, a component imported back
 * after any change to how components are drawn no longer matched the one
 * already there, and came in beside it as a second copy.
 */
function moduleFingerprint(definition) {
  const subsystem = {};

  for (const [key, node] of Object.entries(definition?.Subsystem || {})) {
    const { State, InternalState, Phase, ...rest } = node;
    subsystem[key] = rest;
  }

  return JSON.stringify({
    subsystem,
    wires: definition?.SubsystemWires || {},
    inputs: definition?.InputNodes || [],
    outputs: definition?.OutputNodes || [],
    colour: definition?.ModuleColor || null,
  });
}

function sameModule(a, b) {
  return moduleFingerprint(a) === moduleFingerprint(b);
}

/** Take in a circuit that was saved out, as already-parsed data. */
export function importPayload(data) {
  if (!data || typeof data !== 'object') {
    console.error('Invalid data format');
    return false;
  }

  
  // Import custom modules (avoid overwriting existing ones)
  if (data.customModules) {
    const importedModules = [];
    const skippedModules = [];
    
    for (const [key, value] of Object.entries(data.customModules)) {
      // Skip if an identical module already exists under the same name
      if (TRUTHTABLE[key] && sameModule(TRUTHTABLE[key], value)) {
        skippedModules.push(key);
        continue;
      }

      // Only import if module doesn't already exist
      if (!TRUTHTABLE[key]) {
        TRUTHTABLE[key] = value;
        importedModules.push(key);
      } else {
        // Create a unique name by appending a number
        let counter = 1;
        let newKey = `${key}_${counter}`;
        while (TRUTHTABLE[newKey]) {
          counter++;
          newKey = `${key}_${counter}`;
        }
        TRUTHTABLE[newKey] = value;
        importedModules.push(`${key} → ${newKey}`);
      }
    }
    
    if (importedModules.length > 0) {
      console.log('Imported custom modules:', importedModules);
    }
    if (skippedModules.length > 0) {
      console.log('Skipped existing modules:', skippedModules);
    }
  }
  
  // Import tabs (add as new tabs, don't overwrite existing ones)
  if (data.tabs && data.tabs.tabs) {
    const importedTabIds = [];
    let newActiveTabId = null;
    
    // Import each tab as a new tab
    for (const [oldTabId, tabData] of Object.entries(data.tabs.tabs)) {
      // Generate a new unique tab ID
      const newTabId = `tab_${TABS.nextTabId++}`;
      
      // Create the new tab with imported data
      TABS.tabs[newTabId] = {
        name: tabData.name || 'Imported Tab',
        SYSTEM: JSON.parse(JSON.stringify(tabData.SYSTEM || {})), // Deep clone
        CURRENT_NODES: [...(tabData.CURRENT_NODES || [])], // Clone array
        WIRES: JSON.parse(JSON.stringify(tabData.WIRES || {})), // Deep clone wires
        nextWireId: tabData.nextWireId || 1,
        isEditTab: tabData.isEditTab || false,
        originalModuleName: tabData.originalModuleName,
        hasUnsavedChanges: false, // Reset unsaved changes flag
        viewState: tabData.viewState || {
          zoom: 1.0,
          panX: 0,
          panY: 0,
          currentZoomIndex: 3
        }
      };
      
      // Migrate old-style connections to wire model if needed
      migrateToWireModel(TABS.tabs[newTabId]);
      
      importedTabIds.push(newTabId);
      
      // Remember the first imported tab to switch to it
      if (!newActiveTabId) {
        newActiveTabId = newTabId;
      }
    }
    
    // Switch to the first imported tab
    if (newActiveTabId) {
      TABS.activeTabId = newActiveTabId;
      
      // Restore the imported tab's view state to CANVAS_VIEW
      const activeViewState = TABS.tabs[newActiveTabId].viewState;
      CANVAS_VIEW.zoom = activeViewState.zoom;
      CANVAS_VIEW.panX = activeViewState.panX;
      CANVAS_VIEW.panY = activeViewState.panY;
      CANVAS_VIEW.currentZoomIndex = activeViewState.currentZoomIndex;
    }
    
    console.log(`Imported ${importedTabIds.length} tab(s):`, importedTabIds.map(id => TABS.tabs[id].name));
  }
  // Legacy format support (old exports that had system directly)
  else if (data.system) {
    // Create a new tab for the imported system
    const newTabId = createTab('Imported Circuit');
    const newSystem = TABS.tabs[newTabId].SYSTEM;
    Object.assign(newSystem, data.system);
    
    // Switch to the new tab
    switchTab(newTabId);
    
    console.log('Imported system to new tab (legacy format)');
  }
  
  // Trigger all necessary updates
  syncWiresToModules();
  
  console.log('Import completed successfully');
  return true;
}

/** Take in a circuit that was saved out, from the file it was saved to. */
export function importData(file) {
  const reader = new FileReader();

  reader.onload = (event) => {
    try {
      importPayload(JSON.parse(event.target.result));
    } catch (error) {
      console.error('Error importing data:', error);
      alert('Failed to import data. The file may be corrupted or in an invalid format.');
    }
  };

  reader.readAsText(file);
}

/**
 * Collect a node's input signals, one per input port.
 *
 * Ports are filled by position, so port 2 lands at index 2 whatever order
 * the wires were drawn in, and any port left without a wire stays unknown.
 *
 * Lives here rather than in signal.js because it needs the registry to know
 * how many input ports a component has.
 */
function gatherInputs(nodeData, system, moduleDef) {
  const portCount = (moduleDef?.INPUT_PORTS || []).length;
  const inputs = new Array(portCount).fill(UNKNOWN);

  for (const conn of nodeData["Inputs"] || []) {
    const toPort = conn.toPort ?? 0;
    if (toPort < 0 || toPort >= portCount) continue;

    const source = system[conn.key];
    if (!source) continue;

    const state = source["State"];
    inputs[toPort] = Array.isArray(state)
      ? normalizeSignal(state[conn.port || 0])
      : normalizeSignal(state);
  }

  return inputs;
}

/** The seven segments, in the order 7SEG reports them. */
const SEGMENT_SHAPES = [
  '38,20 43,16 77,16 82,20 77,24 43,24',
  '84,22 89,26 87,50 82,54 77,50 79,26',
  '84,58 89,62 87,86 82,90 77,86 79,62',
  '38,92 43,88 77,88 82,92 77,96 43,96',
  '36,58 41,62 39,86 34,90 29,86 31,62',
  '36,22 41,26 39,50 34,54 29,50 31,26',
  '38,56 43,52 77,52 82,56 77,60 43,60',
];

/**
 * The artwork to draw one placed component with.
 *
 * Almost always the one in the registry. The seven-segment display is the
 * exception: its parts light independently, so its art is built from the
 * value it is showing rather than taken off the shelf. Shared, so the
 * canvas and an exported picture cannot disagree about what is lit.
 */
export function nodeArtwork(node) {
  if (node?.Truth !== '7SEG') return getNodeDefinition(node)?.Graphic || '';

  const state = Array.isArray(node.State) ? node.State : [];
  const segments = SEGMENT_SHAPES.map(
    (points, i) => `<polygon class="seg${state[i] === 1 ? ' seg-on' : ''}" points="${points}"/>`
  ).join('\n            ');

  return `
    <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <rect class="seg-bezel" x="10" y="8" width="100" height="104" rx="6"/>
      ${segments}
    </svg>
  `;
}

/** Components whose whole body is filled to show the signal they carry. */
export function isStateFilled(node) {
  return ['IN', 'OUT', 'CLOCK'].includes(node?.Truth);
}

// Helper function to decode 4-bit input to 7-segment display pattern
function decode7Segment(inputs) {
  // Ensure we have 4 inputs
  while (inputs.length < 4) inputs.push(UNKNOWN);

  // One unknown bit can change the digit entirely, so the whole display is
  // unknown rather than showing a misleading number.
  if (inputs.some((bit) => bit === UNKNOWN)) {
    return [UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN];
  }
  
  // Convert 4-bit binary to decimal value (inputs[0] is MSB, inputs[3] is LSB)
  const val = (inputs[0] << 3) | (inputs[1] << 2) | (inputs[2] << 1) | inputs[3];
  
  // Segment patterns for 0-9, A-F (format: [a,b,c,d,e,f,g])
  const segMap = [
    [1,1,1,1,1,1,0], // 0
    [0,1,1,0,0,0,0], // 1
    [1,1,0,1,1,0,1], // 2
    [1,1,1,1,0,0,1], // 3
    [0,1,1,0,0,1,1], // 4
    [1,0,1,1,0,1,1], // 5
    [1,0,1,1,1,1,1], // 6
    [1,1,1,0,0,0,0], // 7
    [1,1,1,1,1,1,1], // 8
    [1,1,1,1,0,1,1], // 9
    [1,1,1,0,1,1,1], // A
    [0,0,1,1,1,1,1], // b
    [1,0,0,1,1,1,0], // C
    [0,1,1,1,1,0,1], // d
    [1,0,0,1,1,1,1], // E
    [1,0,0,0,1,1,1]  // F
  ];
  
  return (val >= 0 && val <= 15) ? segMap[val] : [0,0,0,0,0,0,0];
}

/**
 * A module's internals at power-up.
 *
 * The saved sub-circuit carries whatever values its gates happened to hold
 * when the module was created. Those are stale, so they are cleared: a new
 * instance starts with its gates unknown and its switches low, which is how
 * the same circuit would start if it were drawn on the canvas instead.
 */
function freshSubsystemState(subsystemDef) {
  const localSystem = JSON.parse(JSON.stringify(subsystemDef));

  for (const key in localSystem) {
    const truth = localSystem[key]["Truth"];
    localSystem[key]["State"] = (truth === "IN" || truth === "CLOCK") ? 0 : null;
    delete localSystem[key]["InternalState"];
    if (truth === "CLOCK") localSystem[key]["Phase"] = 0;
  }

  return localSystem;
}

function resolve_subsystem(nodeKey, subsystemDef, inputNodesList, outputNodesList, existingState, parentSystem = null) {
  const activeSystem = parentSystem || getActiveSystem();
  
  const localSystem = existingState || freshSubsystemState(subsystemDef);

  const globalInputs = activeSystem[nodeKey]["Inputs"];

  // Start every boundary input unknown. Ports with a wire are filled in
  // below; any port left without one stays unknown, exactly as it would on
  // a plain gate.
  for (let i = 0; i < inputNodesList.length; i++) {
    const localInputID = inputNodesList[i];
    if (localSystem[localInputID]) {
      localSystem[localInputID]["State"] = UNKNOWN;
    }
  }

  for (let i = 0; i < globalInputs.length; i++) {
    const conn = globalInputs[i];
    const localPortIndex = conn.toPort !== undefined ? conn.toPort : i;
    if (localPortIndex < 0 || localPortIndex >= inputNodesList.length) continue;

    const localInputID = inputNodesList[localPortIndex];
    if (!localSystem[localInputID]) continue;

    let val = UNKNOWN;
    const driverNode = activeSystem[conn.key];

    if (driverNode) {
      if (Array.isArray(driverNode.State)) {
        const portIdx = conn.port || 0;
        val = normalizeSignal(driverNode.State[portIdx]);
      } else {
        val = normalizeSignal(driverNode.State);
      }
    }

    localSystem[localInputID]["State"] = val;
  }

  // One step, and one step only. Every node inside the module is read
  // before any of them is written, which is the same rule the top level
  // follows. A module therefore takes as long to respond as the circuit it
  // was built from, instead of settling instantly, and the answer no longer
  // depends on the order its gates happen to be stored in.
  const nextStates = [];
  for (const localKey in localSystem) {
    if (localSystem[localKey]["Truth"] === "IN") continue;
    nextStates.push([localKey, computeNodeIn(localSystem, localKey)]);
  }

  // Still busy if anything inside changed, or if anything inside is itself
  // still busy. The caller keeps stepping a busy module even while its own
  // inputs sit still, so propagation within it can finish.
  let busy = false;

  for (const [localKey, next] of nextStates) {
    if (!next) continue;

    if (!statesEqual(localSystem[localKey]["State"], next.State)) busy = true;
    if (next.busy) busy = true;

    if (Object.prototype.hasOwnProperty.call(next, "memory")) {
      localSystem[localKey]["InternalState"] = next.memory;
    }
    localSystem[localKey]["State"] = next.State;
  }

  let finalOutputs = [];
  for (const outID of outputNodesList) {
    if (localSystem[outID]) {
      finalOutputs.push(normalizeSignal(localSystem[outID]["State"]));
    } else {
      finalOutputs.push(0);
    }
  }

  return {
    outputs: finalOutputs,
    newState: localSystem,
    busy
  };
}

// --- Component behaviour --------------------------------------------------
//
// A component's behaviour is one function: given the signals arriving at its
// input ports and whatever it remembered from last step, say what it drives
// and what it remembers now.
//
//   behaviour({ inputs, memory, node, system, nodeKey, definition })
//     -> { State, memory?, busy? }
//
//   inputs   signal per input port, in port order, each 0, 1 or UNKNOWN
//   memory   what this component returned as `memory` last step, else null
//   node     the live node, for reading per-instance settings
//   State    what the component drives: one signal, or an array of them
//   memory   what to remember for next step; omit to remember nothing
//   busy     true while the component is still settling internally, which
//            keeps it being stepped even when nothing feeding it changes
//
// Behaviour is the whole of what makes a component a component. Everything
// else in a registry entry -- ports, artwork, category -- is presentation.
// A component that needs to remember something returns `memory` and gets it
// back next step; nothing else has to know that it does.

/** Holds whatever value it was given: an input switch. */
function sourceBehaviour({ node }) {
  return { State: normalizeSignal(node.State) };
}

/** Reads its truth table, allowing unknown inputs. */
function combinationalBehaviour({ inputs, definition }) {
  return { State: lookupLogic(definition.Logic, inputs) };
}

/**
 * A free-running clock.
 *
 * Always reports itself busy, so a clock keeps running whether it sits on
 * the canvas or inside a custom module.
 */
function clockBehaviour({ node, memory }) {
  const halfPeriod = Math.max(
    1,
    Math.round(Number(node.HalfPeriod) || CLOCK_DEFAULT_HALF_PERIOD)
  );
  const phase = (Number(memory?.phase) || 0) + 1;

  if (phase >= halfPeriod) {
    return { State: node.State === 1 ? 0 : 1, memory: { phase: 0 }, busy: true };
  }
  return { State: normalizeSignal(node.State), memory: { phase }, busy: true };
}

/**
 * A buffer that can be taken out of the circuit.
 *
 * Enabled, it passes its input through. Disabled, it drives nothing at
 * all, which is not the same as driving a zero -- and which this
 * simulator already has a word for, because a wire nothing drives carries
 * nothing known.
 *
 * With the enable itself unknown, so is the output: driving a value and
 * driving nothing never agree.
 */
function tristateBehaviour({ inputs }) {
  const [data, enable] = inputs;

  if (enable === 0) return { State: UNKNOWN };
  if (enable === 1) return { State: normalizeSignal(data) };

  return { State: UNKNOWN };
}

/** A 7-segment display: lights the digit its four bits encode. */
function sevenSegmentBehaviour({ inputs }) {
  return { State: decode7Segment(inputs.slice(0, 4)) };
}

/** A custom module: advance the circuit saved inside it by one step. */
function subsystemBehaviour({ system, nodeKey, memory, definition }) {
  const result = resolve_subsystem(
    nodeKey,
    definition.Subsystem,
    definition.InputNodes,
    definition.OutputNodes,
    memory,
    system
  );
  return { State: result.outputs, memory: result.newState, busy: result.busy };
}

/**
 * Which behaviour a registry entry uses.
 *
 * A component can name its own with `Behaviour`. Otherwise one is chosen
 * from what the entry carries, which is what keeps the plain gates working
 * from nothing but their truth tables.
 */
function behaviourFor(definition) {
  if (typeof definition.Behaviour === 'function') return definition.Behaviour;
  if (definition.Subsystem) return subsystemBehaviour;
  if ((definition.INPUT_PORTS || []).length === 0) return sourceBehaviour;
  if (definition.Logic) return combinationalBehaviour;
  return null;
}

/**
 * Work out one node's next value, without writing anything.
 *
 * Returning the result instead of assigning it is what lets a step update
 * every node from the same snapshot of the circuit. Writing straight back
 * would let a signal cross several gates within one step, and would make
 * the result depend on the order the nodes happen to sit in.
 *
 * The same function serves the top-level canvas and the inside of a custom
 * module, so a component behaves identically wherever it is placed.
 *
 * Returns null when there is nothing to work out.
 */
function computeNodeIn(system, nodeKey) {
  const node = system?.[nodeKey];
  if (!node) return null;

  const definition = resolveDefinition(node, TRUTHTABLE);
  if (!definition) return null;

  const behaviour = behaviourFor(definition);
  if (!behaviour) return null;

  return behaviour({
    inputs: gatherInputs(node, system, definition),
    memory: node["InternalState"] ?? null,
    node,
    system,
    nodeKey,
    definition,
  });
}

export function computeNodeState(nodeKey) {
  return computeNodeIn(getActiveSystem(), nodeKey);
}

// The two built-ins that are not plain truth-table gates. Assigned here
// rather than in the registry literal above, which is declared before these
// functions exist.
TRUTHTABLE["CLOCK"].Behaviour = clockBehaviour;
TRUTHTABLE["TRISTATE"].Behaviour = tristateBehaviour;
TRUTHTABLE["7SEG"].Behaviour = sevenSegmentBehaviour;

// Latches and flip-flops, which live in their own file because they are
// ordinary registry entries and need nothing from here. Each brings its own
// behaviour, so the simulator treats them exactly like any other component.
Object.assign(TRUTHTABLE, SEQUENTIAL_PRIMITIVES);

/** Write a computed result back into the live system. */
function commitNodeState(node, next) {
  if (!next) return;

  const activeSystem = getActiveSystem();
  if (!activeSystem[node]) return;

  if (Object.prototype.hasOwnProperty.call(next, "memory")) {
    activeSystem[node]["InternalState"] = next.memory;
  }
  activeSystem[node]["State"] = next.State;
}

/**
 * Update one node straight away.
 *
 * Used when the circuit is edited rather than stepped -- after a wire is
 * joined or cut, the affected node is refreshed on the spot so the canvas
 * shows the change without waiting for the next simulation step.
 */
export function resolve_node(node) {
  commitNodeState(node, computeNodeState(node));
}

// --- Clock timing ---------------------------------------------------------
// One simulate() tick is one gate delay, so a clock that inverted every tick
// would have a period of two gate delays -- faster than any latch built from
// gates can settle, which leaves flip-flops in illegal states. A clock
// instead holds each level for HalfPeriod ticks.
//
// The default must clear the deepest feedback path a student is likely to
// build. A NAND gated D latch is three gates deep and a master-slave D
// flip-flop is six, so eight ticks per level leaves room for both.
export const CLOCK_DEFAULT_HALF_PERIOD = 8;

// Per-instance, so one circuit can carry clocks at different rates. Both
// fields live on the node, so they survive export, import and localStorage
// along with the rest of the system.

/**
 * Advance the circuit by one step. One step is one gate delay.
 *
 * Every node is read first and written afterwards, so each gate sees the
 * circuit as it stood at the start of the step. That is what keeps a signal
 * to exactly one gate per step, and what keeps the result independent of
 * the order the nodes were created in.
 *
 * Only nodes on the frontier are recomputed: the ones fed by something that
 * changed last step, plus the clocks, which change under their own steam.
 */
export function simulate() {
  const activeSystem = getActiveSystem();
  const activeNodes = getActiveCurrentNodes();

  const pending = [];
  const queued = new Set();

  // Read phase. Clocks run on their own timer rather than on their inputs,
  // so they are always on the list whether anything fed them or not.
  for (const node in activeSystem) {
    if (activeSystem[node]["Truth"] === "CLOCK") {
      pending.push([node, computeNodeState(node)]);
      queued.add(node);
    }
  }

  for (const node of activeNodes) {
    if (node == undefined || !activeSystem[node] || queued.has(node)) continue;
    pending.push([node, computeNodeState(node)]);
    queued.add(node);
  }

  // Write phase.
  for (const [node, next] of pending) {
    commitNodeState(node, next);
  }

  // Whatever these nodes feed has to be looked at next step.
  const temp_nodes = [];
  for (const [node, next] of pending) {
    if (!activeSystem[node]) continue;

    // A custom module takes several steps to settle internally, the same as
    // the circuit it was built from. While it is still settling it stays on
    // the frontier, so it keeps being stepped even though nothing feeding
    // it has changed.
    if (next?.busy && !temp_nodes.includes(node)) {
      temp_nodes.push(node);
    }

    for (const output of activeSystem[node]["Outputs"] || []) {
      if (!temp_nodes.includes(output.key)) {
        temp_nodes.push(output.key);
      }
    }
  }

  for (const node in activeSystem) {
    if (activeSystem[node]["Truth"] === "CLOCK" && !temp_nodes.includes(node)) {
      temp_nodes.push(node);
    }
  }

  activeNodes.length = 0;
  activeNodes.push(...temp_nodes);
}

export function moduleNameExists(moduleName) {
  if (!moduleName || typeof moduleName !== 'string') return false;
  const normalized = moduleName.trim().toLowerCase();
  if (!normalized) return false;

  return Object.keys(TRUTHTABLE).some(existingName => existingName.toLowerCase() === normalized);
}

export function createModule(moduleName, moduleColor = '#455a64') {
  if (!moduleName || moduleName.trim() === '') return null;

  const normalizedName = moduleName.trim();
  if (moduleNameExists(normalizedName)) return null;

  const activeSystem = getActiveSystem();
  const activeNodes = getActiveCurrentNodes();
  
  const { inputNodes: inputGates, outputNodes: outputGates } = getSubsystemBoundaryNodes(activeSystem, getActiveWires());

  if (inputGates.length === 0 && outputGates.length === 0) return null;

  const subsystemStructure = JSON.parse(JSON.stringify(activeSystem));
  const subsystemWires = JSON.parse(JSON.stringify(getActiveWires()));
  const subsystemNextWireId = TABS.tabs[TABS.activeTabId]?.nextWireId || 1;

  const logic = {}; 
  const visuals = buildCustomModuleVisuals(
    normalizedName,
    boundaryLabels(subsystemStructure, inputGates),
    boundaryLabels(subsystemStructure, outputGates),
    moduleColor
  );

  const newModuleDefinition = {
    "Logic": logic,
    "Subsystem": subsystemStructure,
    "SubsystemWires": subsystemWires,
    "SubsystemNextWireId": subsystemNextWireId,
    "InputNodes": inputGates,
    "OutputNodes": outputGates,
    "Graphic": visuals.graphic,
    "Size": visuals.size,
    "INPUT_PORTS": visuals.inputPorts,
    "OUTPUT_PORTS": visuals.outputPorts,
    "ModuleColor": moduleColor,
    "Categories": ["Custom Modules"]
  };

  const newTruthTable = {};
  
  // Copy existing modules first
  Object.keys(TRUTHTABLE).forEach(key => {
    if (key !== normalizedName) { 
      newTruthTable[key] = TRUTHTABLE[key];
    }
  });
  
  newTruthTable[normalizedName] = newModuleDefinition;
  
  Object.keys(TRUTHTABLE).forEach(key => delete TRUTHTABLE[key]);
  Object.assign(TRUTHTABLE, newTruthTable);

  const viewportWidth = CANVAS_VIEW.canvasPixelWidth > 0
    ? CANVAS_VIEW.canvasPixelWidth
    : Math.max(window.innerWidth - 300, 400);
  const viewportHeight = CANVAS_VIEW.canvasPixelHeight > 0
    ? CANVAS_VIEW.canvasPixelHeight
    : Math.max(window.innerHeight - 100, 300);

  const worldCenterX = (viewportWidth / 2) / CANVAS_VIEW.zoom - CANVAS_VIEW.panX;
  const worldCenterY = (viewportHeight / 2) / CANVAS_VIEW.zoom - CANVAS_VIEW.panY;

  const moduleHalfW = (visuals?.size?.width || 100) / 2;
  const moduleHalfH = (visuals?.size?.height || 60) / 2;
  const spawnX = worldCenterX - moduleHalfW;
  const spawnY = worldCenterY - moduleHalfH;
  
  Object.keys(activeSystem).forEach(key => delete activeSystem[key]);
  activeNodes.length = 0;
  
  // Clear wires for the active tab
  const activeWires = getActiveWires();
  Object.keys(activeWires).forEach(key => delete activeWires[key]);

  addModuleInstance(normalizedName, spawnX, spawnY);
  
  notifyStateChanged();
  return normalizedName;
}

function removeModuleInstancesFromSystem(system, wires, moduleName) {
  if (!system || !wires) return 0;

  const keysToRemove = new Set(
    Object.keys(system).filter(key => system[key]?.Truth === moduleName)
  );

  if (keysToRemove.size === 0) return 0;

  for (const [wireId, wire] of Object.entries(wires)) {
    if (keysToRemove.has(wire.source.moduleKey) || keysToRemove.has(wire.target.moduleKey)) {
      delete wires[wireId];
    }
  }

  for (const key of keysToRemove) {
    delete system[key];
  }

  return keysToRemove.size;
}

function syncWiresToSystem(system, wires) {
  if (!system || !wires) return;

  for (const key in system) {
    system[key].Inputs = [];
    system[key].Outputs = [];
  }

  for (const [wireId, wire] of Object.entries(wires)) {
    const srcModule = system[wire.source.moduleKey];
    const tgtModule = system[wire.target.moduleKey];
    if (!srcModule || !tgtModule) continue;

    srcModule.Outputs.push({
      key: wire.target.moduleKey,
      port: wire.target.portIndex,
      fromPort: wire.source.portIndex,
      bend: wire.bend || null,
      wireId: wireId
    });

    tgtModule.Inputs.push({
      key: wire.source.moduleKey,
      port: wire.source.portIndex,
      toPort: wire.target.portIndex,
      wireId: wireId
    });
  }
}

function renameModuleReferencesInSystem(system, oldName, newName) {
  if (!system) return 0;

  let updatedCount = 0;
  for (const moduleInstance of Object.values(system)) {
    if (!moduleInstance) continue;

    if (moduleInstance.Truth === oldName) {
      moduleInstance.Truth = newName;
      delete moduleInstance.InternalState;
      updatedCount++;
    }
  }

  return updatedCount;
}

export function updateCustomModule(oldModuleName, newModuleName, moduleColor = '#455a64') {
  const oldName = (oldModuleName || '').trim();
  const requestedName = (newModuleName || '').trim();

  if (!oldName || !requestedName) {
    return { success: false, reason: 'invalid-name' };
  }

  const existingModule = TRUTHTABLE[oldName];
  if (!existingModule || !existingModule.Subsystem) {
    return { success: false, reason: 'module-not-found' };
  }

  const isSameName = oldName.toLowerCase() === requestedName.toLowerCase();
  if (!isSameName && moduleNameExists(requestedName)) {
    return { success: false, reason: 'name-exists' };
  }

  const normalizedColor = /^#[0-9a-fA-F]{6}$/.test(moduleColor)
    ? moduleColor
    : extractModuleColor(existingModule);

  let inputNodes = Array.isArray(existingModule.InputNodes) ? existingModule.InputNodes : [];
  let outputNodes = Array.isArray(existingModule.OutputNodes) ? existingModule.OutputNodes : [];

  if (inputNodes.length === 0 && outputNodes.length === 0) {
    const boundaries = getSubsystemBoundaryNodes(existingModule.Subsystem, existingModule.SubsystemWires || {});
    inputNodes = boundaries.inputNodes;
    outputNodes = boundaries.outputNodes;
    existingModule.InputNodes = inputNodes;
    existingModule.OutputNodes = outputNodes;
  }

  const visuals = buildCustomModuleVisuals(
    requestedName,
    boundaryLabels(existingModule.Subsystem, inputNodes),
    boundaryLabels(existingModule.Subsystem, outputNodes),
    normalizedColor
  );
  existingModule.INPUT_PORTS = visuals.inputPorts;
  existingModule.OUTPUT_PORTS = visuals.outputPorts;
  existingModule.Graphic = visuals.graphic;
  existingModule.Size = visuals.size;
  existingModule.ModuleColor = normalizedColor;

  if (!isSameName) {
    for (const tabData of Object.values(TABS.tabs)) {
      if (!tabData) continue;

      renameModuleReferencesInSystem(tabData.SYSTEM, oldName, requestedName);

      if (tabData.isEditTab && tabData.originalModuleName === oldName) {
        tabData.originalModuleName = requestedName;
        tabData.name = `Edit: ${requestedName}`;
      }
    }

    for (const [moduleKey, moduleDef] of Object.entries(TRUTHTABLE)) {
      if (moduleKey === oldName || !moduleDef?.Subsystem) continue;
      renameModuleReferencesInSystem(moduleDef.Subsystem, oldName, requestedName);
    }

    const reorderedTruthTable = {};
    for (const [key, value] of Object.entries(TRUTHTABLE)) {
      if (key === oldName) {
        reorderedTruthTable[requestedName] = value;
      } else {
        reorderedTruthTable[key] = value;
      }
    }

    Object.keys(TRUTHTABLE).forEach(key => delete TRUTHTABLE[key]);
    Object.assign(TRUTHTABLE, reorderedTruthTable);
  }

  notifyStateChanged();

  return {
    success: true,
    moduleName: requestedName,
    color: normalizedColor
  };
}

export function deleteCustomModuleEverywhere(moduleName) {
  const moduleDef = TRUTHTABLE[moduleName];
  if (!moduleDef || !moduleDef.Subsystem) {
    return false;
  }

  for (const tabData of Object.values(TABS.tabs)) {
    if (!tabData?.SYSTEM) continue;
    if (!tabData.WIRES) tabData.WIRES = {};

    removeModuleInstancesFromSystem(tabData.SYSTEM, tabData.WIRES, moduleName);
    syncWiresToSystem(tabData.SYSTEM, tabData.WIRES);

    if (Array.isArray(tabData.CURRENT_NODES)) {
      tabData.CURRENT_NODES = tabData.CURRENT_NODES.filter(key => !!tabData.SYSTEM[key]);
    }
  }

  for (const [key, value] of Object.entries(TRUTHTABLE)) {
    if (key === moduleName || !value?.Subsystem) continue;

    if (!value.SubsystemWires) {
      value.SubsystemWires = {};
    }

    removeModuleInstancesFromSystem(value.Subsystem, value.SubsystemWires, moduleName);
    syncWiresToSystem(value.Subsystem, value.SubsystemWires);
  }

  delete TRUTHTABLE[moduleName];

  const tabsToDelete = [];
  for (const [tabId, tabData] of Object.entries(TABS.tabs)) {
    if (tabData?.isEditTab && tabData.originalModuleName === moduleName) {
      tabsToDelete.push(tabId);
    }
  }

  for (const tabId of tabsToDelete) {
    delete TABS.tabs[tabId];
  }

  if (!TABS.activeTabId || !TABS.tabs[TABS.activeTabId]) {
    const remainingTabs = Object.keys(TABS.tabs);
    if (remainingTabs.length === 0) {
      createTab();
    } else {
      TABS.activeTabId = remainingTabs[0];
    }
  }

  syncWiresToModules();
  notifyStateChanged();

  return true;
}

export function updateCurrentNodes(key, state) {
  const activeNodes = getActiveCurrentNodes();
  const idx = activeNodes.indexOf(key);
  if (idx === -1) {
    activeNodes.push(key);
  }
}

export function deleteModuleAndConnections(keyToDelete) {
  const activeSystem = getActiveSystem();
  const activeNodes = getActiveCurrentNodes();
  
  if (!activeSystem[keyToDelete]) return;

  activeSystem[keyToDelete].State = null;

  // Find downstream modules before deleting wires
  const downstreamKeys = [];
  for (const output of activeSystem[keyToDelete].Outputs) {
    downstreamKeys.push(output.key);
  }

  // Delete all wires connected to this module
  deleteWiresForModule(keyToDelete);
  
  // Sync module Inputs/Outputs from the updated WIRES store
  syncWiresToModules();
  
  // Re-resolve downstream modules and add to current nodes
  for (const key of downstreamKeys) {
    if (activeSystem[key]) {
      resolve_node(key);
      activeNodes.push(key);
    }
  }

  const idx = activeNodes.indexOf(keyToDelete);
  if (idx !== -1) {
    activeNodes.splice(idx, 1);
  }

  delete activeSystem[keyToDelete];

  markEditTabAsModified();
  notifyStateChanged();
}

//  loop control
let simulationRunning = false;
let simulationTimeout = null;
let currentSimulationSpeed = 2;

const BASE_SPEED = 200;

const SPEED_MULTIPLIERS = [0.25, 0.5, 1, 2, 4];

const SIM_SPEEDS = SPEED_MULTIPLIERS.map(multiplier => BASE_SPEED / multiplier);

export function startSimulationLoop() {
  if (simulationRunning) return;
  simulationRunning = true;
  simulationLoop();
}

export function stopSimulationLoop() {
  simulationRunning = false;
  if (simulationTimeout) clearTimeout(simulationTimeout);
}

export function stepSimulation() {
  try {
    simulate();
  } catch (err) {
    console.error("Simulation step failed:", err);
  }
}

export function setSimulationSpeed(speedIndex) {
  if (speedIndex < 0 || speedIndex >= SIM_SPEEDS.length) {
    console.warn("Invalid simulation speed index:", speedIndex);
    return;
  }
  currentSimulationSpeed = speedIndex;
}

export function getSimulationState() {
  return simulationRunning;
}

function simulationLoop() {
  if (!simulationRunning) return;

  try {
    simulate();
  } catch (err) {
    console.error("Simulation step failed:", err);
  }

  const delay = SIM_SPEEDS[currentSimulationSpeed];
  simulationTimeout = setTimeout(simulationLoop, delay);
}
