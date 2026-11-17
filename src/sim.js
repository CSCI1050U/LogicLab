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
export const MODULE_DEFAULT_SIZE = { width: 100, height: 60 };

// Half of a rendered port dot: .port is 10px wide with a 2px border.
export const PORT_CENTER_OFFSET = 7;
// Wire ports render as a smaller .wire-port-dot.
export const WIRE_PORT_CENTER_OFFSET = 5;

// Built-in module art carries no literal colours: it paints with the
// --gate-* custom properties defined in App.vue, so themes (and the
// light/dark toggle) restyle every gate without touching these strings.
// Custom user modules are the exception -- their colour is per-module data,
// held in ModuleColor and baked in by buildCustomModuleVisuals().
export function getModuleSize(moduleDef) {
  return moduleDef?.Size || MODULE_DEFAULT_SIZE;
}

// Hashmap of all logic gates with their truth tables and SVG graphics
// SVG generated with help from GPT-5
// this file is tha backbone of the website. most functions are contained here (expect for wiring)
export let TRUTHTABLE = {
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
  "OR": {
    "Logic": {
      "0,0": 0,
      "0,1": 1,
      "1,0": 1,
      "1,1": 1
    },
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <path class="gate-body" d="M15,10 C42,11 64,19 72,30 C64,41 42,49 15,50 Q31,30 15,10 Z"/>
      </svg>
    `,
    "INPUT_PORTS": [
      { x: 14, y: 13 },
      { x: 14, y: 33 }
    ],
    "OUTPUT_PORTS": [
      { x: 65, y: 23 }
    ],
    "Categories": ["Basic Gates"]
  },
  "AND": {
    "Logic": {
      "0,0": 0,
      "0,1": 0,
      "1,0": 0,
      "1,1": 1
    },
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <path class="gate-body" d="M20,10 H50 A20,20 0 0 1 50,50 H20 Z"/>
      </svg>
    `,
    "INPUT_PORTS": [
      { x: 13, y: 13 },
      { x: 13, y: 33 }
    ],
    "OUTPUT_PORTS": [
      { x: 63, y: 23 }
    ],
    "Categories": ["Basic Gates"]
  },
  "NAND": {
    "Logic": {
      "0,0": 1,
      "0,1": 1,
      "1,0": 1,
      "1,1": 0
    },
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <path class="gate-body" d="M20,10 H50 A20,20 0 0 1 50,50 H20 Z"/>
        <circle class="gate-body" cx="75" cy="30" r="5"/>
      </svg>
    `,
    "INPUT_PORTS": [
      { x: 13, y: 13 },
      { x: 13, y: 33 }
    ],
    "OUTPUT_PORTS": [
      { x: 78, y: 23 }
    ],
    "Categories": ["Basic Gates"]
  },
  "NOR": {
    "Logic": {
      "0,0": 1,
      "0,1": 0,
      "1,0": 0,
      "1,1": 0
    },
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <path class="gate-body" d="M15,10 C42,11 64,19 72,30 C64,41 42,49 15,50 Q31,30 15,10 Z"/>
        <circle class="gate-body" cx="77" cy="30" r="5"/>
      </svg>
    `,
    "INPUT_PORTS": [
      { x: 14, y: 13 },
      { x: 14, y: 33 }
    ],
    "OUTPUT_PORTS": [
      { x: 80, y: 23 }
    ],
    "Categories": ["Basic Gates"]
  },
  "XOR": {
    "Logic": {
      "0,0": 0,
      "0,1": 1,
      "1,0": 1,
      "1,1": 0
    },
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <path class="gate-body" d="M15,10 C42,11 64,19 72,30 C64,41 42,49 15,50 Q31,30 15,10 Z"/>
        <path class="gate-body" d="M5,10 Q21,30 5,50 L10,50 Q26,30 10,10 Z"/>
      </svg>
    `,
    "INPUT_PORTS": [
      { x: 4, y: 13 },
      { x: 4, y: 33 }
    ],
    "OUTPUT_PORTS": [
      { x: 65, y: 23 }
    ],
    "Categories": ["Basic Gates"]
  },
  "XNOR": {
    "Logic": {
      "0,0": 1,
      "0,1": 0,
      "1,0": 0,
      "1,1": 1
    },
    "Graphic": `
      <svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">
        <path class="gate-body" d="M15,10 C42,11 64,19 72,30 C64,41 42,49 15,50 Q31,30 15,10 Z"/>
        <path class="gate-body" d="M5,10 Q21,30 5,50 L10,50 Q26,30 10,10 Z"/>
        <circle class="gate-body" cx="77" cy="30" r="5"/>
      </svg>
    `,
    "INPUT_PORTS": [
      { x: 4, y: 13 },
      { x: 4, y: 33 }
    ],
    "OUTPUT_PORTS": [
      { x: 80, y: 23 }
    ],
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
  "CLOCK": {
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
  "7SEG": {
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
};

export let TABS = {
  tabs: {},
  activeTabId: null,
  nextTabId: 1
};

export let STEP_BY_STEP_MODE = 0; 
let moduleUpdateCallbacks = [];
let tabUpdateCallbacks = [];
let viewUpdateCallbacks = [];
let canvasRefreshFn = null;

let selectedModuleKey = null;
let sidebarUpdateFn = null;

// Initialization flag to prevent saving blank state during startup
let isAppInitialized = false;

// World boundary: modules and panning are clamped to this rectangle
export const WORLD_BOUNDS = {
  minX: -3500,
  minY: -2500,
  maxX: 3500,
  maxY: 2500
};

export let CANVAS_VIEW = {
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
};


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


export function saveToLocalStorage() {
  try {
    const customModules = {};
    for (const [key, value] of Object.entries(TRUTHTABLE)) {
      if (value.Subsystem) {
        customModules[key] = value;
      }
    }
    
    const dataToSave = {
      version: "1.0",
      customModules: customModules,
      tabs: TABS
    };
    
    localStorage.setItem('circuit-data', JSON.stringify(dataToSave));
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
    
    notifyTabUpdate();
    notifyModuleUpdate();
    notifyViewUpdate();
    syncWiresToModules();
    refreshCanvas();
    
    saveToLocalStorage();
    
    isAppInitialized = true;
    
    return true;
  } catch (error) {
    console.error('Error loading from localStorage:', error);
    isAppInitialized = true;
    return false;
  }
}

function notifyStateChanged() {
  if (isAppInitialized) {
    saveToLocalStorage();
  }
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

  const ports = TRUTHTABLE[module.Truth]?.[portType] || [];
  const port = ports[portIndex];
  if (!port) return null;

  const anchorOffset = TRUTHTABLE[module.Truth]?.isWirePort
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
  let midXOffset = 0;

  const sourceModule = getActiveSystem()[sourceKey];
  if (sourceModule?.Truth === 'WIRE_PORT') {
    const sourcePos = getPortScreenPos(sourceKey, sourcePort, 'OUTPUT_PORTS');
    const targetPos = getPortScreenPos(targetKey, targetPort, 'INPUT_PORTS');
    if (sourcePos && targetPos) {
      const sourceWorldX = sourcePos.x / CANVAS_VIEW.zoom - CANVAS_VIEW.panX;
      const targetWorldX = targetPos.x / CANVAS_VIEW.zoom - CANVAS_VIEW.panX;
      const desiredMidXWorld = sourceWorldX + (targetWorldX >= sourceWorldX ? 30 : -30);
      midXOffset = desiredMidXWorld - ((sourceWorldX + targetWorldX) / 2);
    }
  }

  wires[wireId] = {
    id: wireId,
    source: { moduleKey: sourceKey, portIndex: sourcePort },
    target: { moduleKey: targetKey, portIndex: targetPort },
    midXOffset: midXOffset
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

export function updateWireMidXOffset(wireId, offset) {
  const wires = getActiveWires();
  if (wires[wireId]) {
    wires[wireId].midXOffset = offset;
  }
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
      midXOffset: wire.midXOffset || 0,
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
      const midXOffset = conn.midXOffset || 0;
      
      const sig = `${key}:${sourcePort}->${targetKey}:${targetPort}`;
      if (created.has(sig)) continue;
      created.add(sig);
      
      const wireId = `w_${tabData.nextWireId++}`;
      tabData.WIRES[wireId] = {
        id: wireId,
        source: { moduleKey: key, portIndex: sourcePort },
        target: { moduleKey: targetKey, portIndex: targetPort },
        midXOffset: midXOffset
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
  
  refreshCanvas();
  notifyTabUpdate();
  notifyViewUpdate();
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
  
  refreshCanvas();
  notifyTabUpdate();
  notifyViewUpdate();
  notifyStateChanged();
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
  
  refreshCanvas();
  notifyTabUpdate();
  notifyStateChanged();
  return true;
}

export function renameTab(tabId, newName) {
  if (!TABS.tabs[tabId]) return false;
  if (TABS.tabs[tabId].isEditTab) return false;
  
  TABS.tabs[tabId].name = newName;
  notifyTabUpdate();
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

function buildCustomModuleVisuals(moduleName, numInputs, numOutputs, moduleColor = '#455a64') {
  const baseHeight = 30;
  const portSpacing = 20;
  const maxPorts = Math.max(numInputs, numOutputs);
  const moduleHeight = baseHeight + (maxPorts > 1 ? (maxPorts - 1) * portSpacing : 0);

  const startY = 10;
  const centerY = startY + (moduleHeight / 2);

  const sideBase = 26;
  const leftSideHeight = sideBase + (numInputs * portSpacing);
  const rightSideHeight = sideBase + (numOutputs * portSpacing);

  const leftTopY = centerY - (leftSideHeight / 2);
  const leftBottomY = centerY + (leftSideHeight / 2);
  const rightTopY = centerY - (rightSideHeight / 2);
  const rightBottomY = centerY + (rightSideHeight / 2);

  const minModuleWidth = 50;
  const estimatedLabelWidth = (moduleName || '').length * 4.2;
  const moduleWidth = Math.max(minModuleWidth, estimatedLabelWidth + 14);
  const leftX = 10;
  const rightX = leftX + moduleWidth;

  const inputPorts = [];
  const outputPorts = [];

  const getPortCenterY = (index, totalPorts) => {
    if (totalPorts <= 1) return centerY;
    const firstPortY = centerY - ((totalPorts - 1) * portSpacing) / 2;
    return firstPortY + index * portSpacing;
  };

  for (let i = 0; i < numInputs; i++) {
    const portY = getPortCenterY(i, numInputs);
    inputPorts.push({ x: 6, y: portY });
  }

  for (let i = 0; i < numOutputs; i++) {
    const portY = getPortCenterY(i, numOutputs);
    outputPorts.push({ x: rightX - 2, y: portY });
  }

  const fillColor = lightenColor(moduleColor, 0.7);
  const shapePath = `M${leftX},${leftTopY} L${rightX},${rightTopY} L${rightX},${rightBottomY} L${leftX},${leftBottomY} Z`;

  const maxHeight = Math.max(leftSideHeight, rightSideHeight);
  const svgTopY = centerY - (maxHeight / 2) - 8;
  const svgHeight = maxHeight + 16;
  const svgPaddingX = 8;
  const contentMinX = Math.min(leftX, 4);
  const contentMaxX = Math.max(rightX, rightX - 4);
  const svgMinX = contentMinX - svgPaddingX;
  const svgWidth = (contentMaxX - contentMinX) + (svgPaddingX * 2);
  const textCenterX = leftX + moduleWidth / 2;

  const graphic = `
  <svg viewBox="${svgMinX} ${svgTopY} ${svgWidth} ${svgHeight}" xmlns="http://www.w3.org/2000/svg">
    <path class="gate-body" style="fill:${fillColor};stroke:${moduleColor}" d="${shapePath}"/>
    <text x="${textCenterX}" y="${centerY + 3}" text-anchor="middle" font-size="9" fill="#263238" font-family="Arial, sans-serif" font-weight="500">${moduleName}</text>
  </svg>
  `;

  return {
    graphic,
    inputPorts,
    outputPorts,
    // Must match the viewBox above exactly, or the art letterboxes away from
    // its ports -- see the module geometry contract at the top of this file.
    size: {
      width: svgWidth,
      height: svgHeight
    }
  };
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
  const visuals = buildCustomModuleVisuals(moduleName, inputNodes.length, outputNodes.length, moduleColor);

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
  
  notifyModuleUpdate();
  notifyTabUpdate();
  notifyViewUpdate();
  refreshCanvas();
  notifyStateChanged();
  
  console.log(`Module ${moduleName} has been updated`);
  return true;
}

export function markEditTabAsModified() {
  const activeTab = TABS.tabs[TABS.activeTabId];
  if (activeTab && activeTab.isEditTab) {
    activeTab.hasUnsavedChanges = true;
    notifyTabUpdate();
    notifyStateChanged();
  }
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
    Label: "",
    LabelSide: "top"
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
    refreshCanvas();
  }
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
    
    refreshCanvas();
    notifyViewUpdate();
    notifyStateChanged();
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
    
    refreshCanvas();
    notifyViewUpdate();
    notifyStateChanged();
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
    
    refreshCanvas();
    notifyViewUpdate();
    notifyStateChanged();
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
  
  refreshCanvas();
  notifyViewUpdate();
  notifyStateChanged();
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
  
  refreshCanvas();
  notifyStateChanged();
}

export function addToPan(deltaX, deltaY) {
  CANVAS_VIEW.panX += deltaX;
  CANVAS_VIEW.panY += deltaY;
  clampPan();

  if (TABS.activeTabId && TABS.tabs[TABS.activeTabId]) {
    TABS.tabs[TABS.activeTabId].viewState.panX = CANVAS_VIEW.panX;
    TABS.tabs[TABS.activeTabId].viewState.panY = CANVAS_VIEW.panY;
  }
  
  refreshCanvas();
  notifyStateChanged();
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
  
  refreshCanvas();
  notifyViewUpdate();
  notifyStateChanged();
}

export function exportData() {
  // Only export custom modules from TRUTHTABLE (those with Subsystem property)
  const customModules = {};
  for (const [key, value] of Object.entries(TRUTHTABLE)) {
    if (value.Subsystem) {
      customModules[key] = value;
    }
  }
  
  const combined = {
    version: "1.0",
    customModules: customModules,
    tabs: TABS
  };
  
  const blob = new Blob([JSON.stringify(combined, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'circuit_data.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function importData(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const contents = e.target.result;
      const data = JSON.parse(contents);

      const modulesAreExactlyEqual = (a, b) => {
        return JSON.stringify(a) === JSON.stringify(b);
      };
      
      // Validate imported data
      if (!data || typeof data !== 'object') {
        console.error('Invalid data format');
        return;
      }
      
      // Import custom modules (avoid overwriting existing ones)
      if (data.customModules) {
        const importedModules = [];
        const skippedModules = [];
        
        for (const [key, value] of Object.entries(data.customModules)) {
          // Skip if an identical module already exists under the same name
          if (TRUTHTABLE[key] && modulesAreExactlyEqual(TRUTHTABLE[key], value)) {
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
      notifyTabUpdate();
      notifyModuleUpdate();
      notifyViewUpdate();
      syncWiresToModules();
      refreshCanvas();
      
      console.log('Import completed successfully');
    } catch (error) {
      console.error('Error importing data:', error);
      alert('Failed to import data. The file may be corrupted or in an invalid format.');
    }
  };
  reader.readAsText(file);
}

function tuple(arr) {
  return arr.join(",");
}

// A wire can carry three things: a low signal, a high signal, or nothing
// known at all. A signal is unknown when nothing drives it -- an input port
// with no wire, or a latch that has not been set or reset since the circuit
// powered up. Collapsing that case to 0, as a two-value simulator must,
// reports a confident answer where the hardware has none.
export const UNKNOWN = 'x';

export function isUnknown(value) {
  return value === UNKNOWN;
}

function normalizeSignal(value) {
  if (value === 1 || value === '1') return 1;
  if (value === 0 || value === '0') return 0;
  return UNKNOWN;
}

/**
 * Read a gate's output from its truth table, allowing unknown inputs.
 *
 * Each unknown input is tried as both 0 and 1. If every combination gives
 * the same output then that output is certain in spite of the unknown: an
 * AND gate with one input low is low whatever the other input does. If the
 * combinations disagree, the output is genuinely unknown.
 *
 * A combination with no table entry means the gate was asked for something
 * its truth table does not define, which is also unknown rather than 0.
 */
function lookupLogic(logic, inputs) {
  const unknownPositions = [];
  inputs.forEach((value, index) => {
    if (value === UNKNOWN) unknownPositions.push(index);
  });

  if (unknownPositions.length === 0) {
    const output = logic[tuple(inputs)];
    return output === undefined ? UNKNOWN : output;
  }

  // 2^n combinations, so stop enumerating long before that gets expensive.
  if (unknownPositions.length > 8) return UNKNOWN;

  let agreed;
  const combinations = 1 << unknownPositions.length;

  for (let mask = 0; mask < combinations; mask++) {
    const trial = inputs.slice();
    unknownPositions.forEach((position, bit) => {
      trial[position] = (mask >> bit) & 1;
    });

    const output = logic[tuple(trial)];
    if (output === undefined) return UNKNOWN;

    if (agreed === undefined) agreed = output;
    else if (agreed !== output) return UNKNOWN;
  }

  return agreed === undefined ? UNKNOWN : agreed;
}

/**
 * Collect a node's input signals, one per input port.
 *
 * Ports are filled by position, so port 2 lands at index 2 whatever order
 * the wires were drawn in, and any port left without a wire stays unknown.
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

/** Compare two signal values, either of which may be a multi-output array. */
function statesEqual(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  return a === b;
}

/**
 * Work out one node inside a module's sub-circuit, without writing anything.
 *
 * The mirror of computeNodeState() for nodes one level down. Returns null
 * when there is nothing to work out.
 */
function computeLocalNodeState(node, localSystem) {
  const moduleName = localSystem[node]["Truth"];
  const moduleDef = TRUTHTABLE[moduleName];

  if (moduleName === "CLOCK") {
    // A clock inside a module runs on its own timer, exactly as one on the
    // top-level canvas does.
    return nextClockState(localSystem[node]);
  }

  // 7-segment display: decode 4-bit BCD to 7 segment pattern
  if (moduleName === "7SEG") {
    const inputs = [UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN];
    for (const i of localSystem[node]["Inputs"]) {
      const portIdx = i.toPort !== undefined ? i.toPort : 0;
      if (portIdx >= 0 && portIdx < 4) {
        if (localSystem[i.key]) {
          inputs[portIdx] = normalizeSignal(localSystem[i.key]["State"]);
        }
      }
    }
    return { State: decode7Segment(inputs) };
  }

  // Handle custom modules with subsystems (nested modules)
  if (moduleDef && moduleDef.Subsystem) {
    const previousState = localSystem[node]["InternalState"] || null;
    const result = resolve_subsystem(
      node,
      moduleDef.Subsystem,
      moduleDef.InputNodes,
      moduleDef.OutputNodes,
      previousState,
      localSystem
    );
    return { State: result.outputs, InternalState: result.newState, busy: result.busy };
  }

  // Handle basic logic gates
  if (moduleDef && moduleDef["Logic"]) {
    const hasInputPorts = (moduleDef["INPUT_PORTS"] || []).length > 0;

    if (!hasInputPorts) {
      return { State: normalizeSignal(localSystem[node]["State"]) };
    }

    const inputs = gatherInputs(localSystem[node], localSystem, moduleDef);
    return { State: lookupLogic(moduleDef["Logic"], inputs) };
  }

  return null;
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
    nextStates.push([localKey, computeLocalNodeState(localKey, localSystem)]);
  }

  // Still busy if anything inside changed, or if anything inside is itself
  // still busy. The caller keeps stepping a busy module even while its own
  // inputs sit still, so propagation within it can finish.
  let busy = false;

  for (const [localKey, next] of nextStates) {
    if (!next) continue;

    if (!statesEqual(localSystem[localKey]["State"], next.State)) busy = true;
    if (next.busy) busy = true;

    if (Object.prototype.hasOwnProperty.call(next, "InternalState")) {
      localSystem[localKey]["InternalState"] = next.InternalState;
    }
    if (Object.prototype.hasOwnProperty.call(next, "Phase")) {
      localSystem[localKey]["Phase"] = next.Phase;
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

// Work out the 7-segment display's lit segments from its four inputs.
function compute_7seg(node) {
  const activeSystem = getActiveSystem();
  if (!activeSystem[node]) return null;

  // Create array with 4 slots, fill by port position
  const inputs = [UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN];
  for (const conn of activeSystem[node]["Inputs"]) {
    const portIdx = conn.toPort !== undefined ? conn.toPort : 0;
    if (portIdx >= 0 && portIdx < 4) {
      const sourceNode = activeSystem[conn.key];
      if (!sourceNode || sourceNode["State"] == null) {
        inputs[portIdx] = UNKNOWN;
        continue;
      }
      if (Array.isArray(sourceNode["State"])) {
        const sourcePortIndex = conn.port || 0;
        inputs[portIdx] = normalizeSignal(sourceNode["State"][sourcePortIndex]);
      } else {
        inputs[portIdx] = normalizeSignal(sourceNode["State"]);
      }
    }
  }

  return decode7Segment(inputs);
}

/**
 * Work out what a node's outputs will become, without writing anything.
 *
 * Returning the result instead of assigning it is what lets simulate()
 * update every node from the same snapshot of the circuit. Writing straight
 * back into the system would let a signal cross several gates within one
 * step, and would make the result depend on the order the nodes happen to
 * sit in.
 *
 * Returns null when there is nothing to compute, such as an input switch
 * whose value the student sets by hand.
 */
export function computeNodeState(node) {
  const activeSystem = getActiveSystem();
  if (!activeSystem[node]) return;

  const type = activeSystem[node]["Truth"];
  const moduleDef = TRUTHTABLE[type];
  if (!moduleDef) return null;

  if (type === "7SEG") {
    return { State: compute_7seg(node) };
  }

  if (moduleDef.Subsystem) {
  
    const previousState = activeSystem[node]["InternalState"] || null;

    const result = resolve_subsystem(
      node,
      moduleDef.Subsystem,
      moduleDef.InputNodes,
      moduleDef.OutputNodes,
      previousState
    );

    return { State: result.outputs, InternalState: result.newState, busy: result.busy };

  } 
  else {
    const hasInputPorts = (moduleDef?.INPUT_PORTS || []).length > 0;

    // A node with no input ports is a source: an input switch the student
    // sets by hand, or a clock. Nothing to work out, so it keeps its value.
    if (!hasInputPorts) {
      return { State: normalizeSignal(activeSystem[node]["State"]) };
    }

    if (moduleDef["Logic"]) {
      const inputs = gatherInputs(activeSystem[node], activeSystem, moduleDef);
      return { State: lookupLogic(moduleDef["Logic"], inputs) };
    }
  }

  return null;
}

/** Write a computed result back into the live system. */
function commitNodeState(node, next) {
  if (!next) return;

  const activeSystem = getActiveSystem();
  if (!activeSystem[node]) return;

  if (Object.prototype.hasOwnProperty.call(next, "InternalState")) {
    activeSystem[node]["InternalState"] = next.InternalState;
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
function nextClockState(clockNode) {
  const halfPeriod = Math.max(1, Math.round(Number(clockNode["HalfPeriod"]) || CLOCK_DEFAULT_HALF_PERIOD));
  const phase = (Number(clockNode["Phase"]) || 0) + 1;

  if (phase >= halfPeriod) {
    return { Phase: 0, State: clockNode["State"] === 1 ? 0 : 1 };
  }
  return { Phase: phase, State: clockNode["State"] };
}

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

  // Read phase. Clocks are driven by their own timer rather than by inputs,
  // so they are stepped here instead of being computed from the frontier.
  for (const node in activeSystem) {
    if (activeSystem[node]["Truth"] === "CLOCK") {
      pending.push([node, nextClockState(activeSystem[node])]);
    }
  }

  for (const node of activeNodes) {
    if (node == undefined || !activeSystem[node]) continue;
    if (activeSystem[node]["Truth"] === "CLOCK") continue;
    pending.push([node, computeNodeState(node)]);
  }

  // Write phase.
  for (const [node, next] of pending) {
    if (!next) continue;
    if (Object.prototype.hasOwnProperty.call(next, "Phase")) {
      activeSystem[node]["Phase"] = next.Phase;
    }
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

export function registerCanvasRefresh(fn) {
  canvasRefreshFn = fn;
}

export function refreshCanvas() {
  if (canvasRefreshFn) canvasRefreshFn();
}

export function registerModuleUpdateCallback(fn) {
  moduleUpdateCallbacks.push(fn);
}

function notifyModuleUpdate() {
  moduleUpdateCallbacks.forEach(fn => fn());
}

export function registerTabUpdateCallback(fn) {
  tabUpdateCallbacks.push(fn);
}

function notifyTabUpdate() {
  tabUpdateCallbacks.forEach(fn => fn());
}

export function registerViewUpdateCallback(fn) {
  viewUpdateCallbacks.push(fn);
}

function notifyViewUpdate() {
  viewUpdateCallbacks.forEach(fn => fn());
}

export function setSelectedModule(key, updateFn) {
  selectedModuleKey = key;
  sidebarUpdateFn = updateFn;
}

function updateSelectedModuleInfo() {
  if (selectedModuleKey && sidebarUpdateFn) {
    sidebarUpdateFn();
  }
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
  const numInputs = inputGates.length;
  const numOutputs = outputGates.length;
  
  const logic = {}; 
  const visuals = buildCustomModuleVisuals(normalizedName, numInputs, numOutputs, moduleColor);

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

  notifyModuleUpdate();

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
  refreshCanvas();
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
      midXOffset: wire.midXOffset || 0,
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

  const visuals = buildCustomModuleVisuals(requestedName, inputNodes.length, outputNodes.length, normalizedColor);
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

  notifyModuleUpdate();
  notifyTabUpdate();
  notifyViewUpdate();
  refreshCanvas();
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
  notifyModuleUpdate();
  notifyTabUpdate();
  notifyViewUpdate();
  refreshCanvas();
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

  refreshCanvas();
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
    updateSelectedModuleInfo();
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
    refreshCanvas();
    updateSelectedModuleInfo();
  } catch (err) {
    console.error("Simulation step failed:", err);
  }

  const delay = SIM_SPEEDS[currentSimulationSpeed];
  simulationTimeout = setTimeout(simulationLoop, delay);
}
