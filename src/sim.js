// Hashmap of all logic gates with their truth tables and SVG graphics
// SVG generated with help from GPT-5
export let TRUTHTABLE = {
  "IN": {
    "Logic": {
      "0": 0,
      "1": 1
    },
    "Graphic": `
        <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 10 H58 L78 30 L58 50 H18 Z" fill="#e3e3e3ff" stroke="#686868ff" stroke-width="2"/>
        </svg>
      `,
    "INPUT_PORTS": [],
    "OUTPUT_PORTS": [{
      x: 83,
      y: 33
    }]
  },
  "OUT": {
    "Logic": {
      "0": 0,
      "1": 1
    },
    "Graphic": `
        <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
          <path d="M78 10 H38 L18 30 L38 50 H78 Z" fill="#e3e3e3ff" stroke="#686868ff" stroke-width="2"/>
        </svg>
      `,
    "INPUT_PORTS": [{
      x: 12,
      y: 33
    }],
    "OUTPUT_PORTS": []
  },
  "OR": {
    "Logic": {
      "0,0": 0,
      "0,1": 1,
      "1,0": 1,
      "1,1": 1
    },
    "Graphic": `
      <svg viewBox="-10 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M15,10 Q40,30 15,50 Q100,30 15,10 z" fill="#e3e3e3ff" stroke="#388e3c" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [{
        x: 15,
        y: 14
      },
      {
        x: 15,
        y: 52
      }
    ],
    "OUTPUT_PORTS": [{
      x: 68,
      y: 33
    }]
  },
  "AND": {
    "Logic": {
      "0,0": 0,
      "0,1": 0,
      "1,0": 0,
      "1,1": 1
    },
    "Graphic": `
      <svg viewBox="-5 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M20,10 h30 a20,20 0 0,1 0,40 h-30 z" fill="#e3e3e3ff" stroke="#1e88e5" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [{
        x: 16,
        y: 20
      },
      {
        x: 16,
        y: 46
      }
    ],
    "OUTPUT_PORTS": [{
      x: 74,
      y: 33
    }]
  },
  "NAND": {
    "Logic": {
      "0,0": 1,
      "0,1": 1,
      "1,0": 1,
      "1,1": 0
    },
    "Graphic": `
      <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M20,10 h30 a20,20 0 0,1 0,40 h-30 z" fill="#e3e3e3ff" stroke="#ad1457" stroke-width="2"/>
        <circle cx="75" cy="30" r="5" fill="#e3e3e3ff" stroke="#ad1457" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [{
        x: 11,
        y: 20
      },
      {
        x: 11,
        y: 46
      }
    ],
    "OUTPUT_PORTS": [{
      x: 80,
      y: 33
    }]
  },
  "NOR": {
    "Logic": {
      "0,0": 1,
      "0,1": 0,
      "1,0": 0,
      "1,1": 0
    },
    "Graphic": `
      <svg viewBox="-5 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M15,10 Q40,30 15,50 Q100,30 15,10 z" fill="#e3e3e3ff" stroke="#6a1b9a" stroke-width="2"/>
        <circle cx="62" cy="30" r="5" fill="#e3e3e3ff" stroke="#6a1b9a" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [{
        x: 15,
        y: 14
      },
      {
        x: 15,
        y: 52
      }
    ],
    "OUTPUT_PORTS": [{
      x: 72,
      y: 33
    }]
  },
  "XOR": {
    "Logic": {
      "0,0": 0,
      "0,1": 1,
      "1,0": 1,
      "1,1": 0
    },
    "Graphic": `
      <svg viewBox="-10 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M20,10 Q45,30 20,50 Q100,30 20,10 z" fill="#e3e3e3ff" stroke="#fbc02d" stroke-width="2"/>
        <path d="M14,10 Q39,30 14,50" fill="none" stroke="#fbc02d" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [{
        x: 15,
        y: 14
      },
      {
        x: 15,
        y: 52
      }
    ],
    "OUTPUT_PORTS": [{
      x: 70,
      y: 33
    }]
  },
  "XNOR": {
    "Logic": {
      "0,0": 1,
      "0,1": 0,
      "1,0": 0,
      "1,1": 1
    },
    "Graphic": `
      <svg viewBox="-5 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M20,10 Q45,30 20,50 Q100,30 20,10 z" fill="#e3e3e3ff" stroke="#bf3e3eff" stroke-width="2"/>
        <path d="M14,10 Q39,30 14,50" fill="none" stroke="#bf3e3eff" stroke-width="2"/>
        <circle cx="65" cy="30" r="5" fill="#e3e3e3ff" stroke="#bf3e3eff" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [{
        x: 13,
        y: 14
      },
      {
        x: 13,
        y: 52
      }
    ],
    "OUTPUT_PORTS": [{
      x: 75,
      y: 33
    }]
  },
  "NOT": {
    "Logic": {
      "0": 1,
      "1": 0
    },
    "Graphic": `
      <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <polygon points="25,10 75,30 25,50" fill="#e3e3e3ff" stroke="#f57c00" stroke-width="2"/>
        <circle cx="82" cy="30" r="5" fill="#e3e3e3ff" stroke="#f57c00" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [{
      x: 15,
      y: 33
    }],
    "OUTPUT_PORTS": [{
      x: 87,
      y: 33
    }]
  }
};

// Hashmap to hold all module instances in the current circuit
export let SYSTEM = {};

// Holds reference to all nodes being looked at in the current simulation step
export let CURRENT_NODES = [];

export let STEP_BY_STEP_MODE = 0; // 0 = paused, 1 = normal, 2 = fast

// Adds new module instances to the SYSTEM
// Function generated with help from GPT-5
export function addModuleInstance(name, x = 0, y = 0) {
  const count = Object.keys(SYSTEM).filter(k => k.startsWith(name)).length;
  const id = count + 1;
  const key = `${name}${id}`;

  SYSTEM[key] = {
    State: null,
    Truth: name,
    Inputs: [],
    Outputs: [],
    Position: {
      x,
      y
    }
  };

  if (name == "IN") {
    CURRENT_NODES.push(key);
    console.log("Current nodes updated:", CURRENT_NODES);
  }

  console.log("Module added:", key, SYSTEM);
  return key;
}

export function updateModulePosition(key, x, y) {
  if (SYSTEM[key]) {
    SYSTEM[key].Position = {
      x,
      y
    };
  }
}

export function exportData() {
  const combined = {
    truthTable: TRUTHTABLE,
    system: SYSTEM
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
    const contents = e.target.result;
    const data = JSON.parse(contents);
    Object.assign(SYSTEM, data.system);
  };
  reader.readAsText(file);
  notifyModuleUpdate();
  refreshCanvas();
}

function tuple(arr) {
  return arr.join(",");
}


// function generated with help from Gemini 3
function resolve_local_node(node, localSystem) {
  const inputs = [];

  for (const i of localSystem[node]["Inputs"]) {
    
    if (localSystem[i.key] && localSystem[i.key]["State"] === undefined) {
      inputs.push(0);
    } else if (localSystem[i.key]) {
      inputs.push(localSystem[i.key]["State"]);
    } else {
      inputs.push(0);
    }
  }

  if (inputs.length == 0 && localSystem[node]["Inputs"].length > 0) {
  }

  const moduleName = localSystem[node]["Truth"];
  
  if(TRUTHTABLE[moduleName]["Logic"]) {
      let state = TRUTHTABLE[moduleName]["Logic"][tuple(inputs)];
      localSystem[node]["State"] = state;
  }
}

// function resolves module subsystem
function resolve_subsystem(nodeKey, subsystemDef, inputNodesList, outputNodesList, existingState) {

  let localSystem;
  if (existingState) {
    localSystem = existingState;
  } else {
    localSystem = JSON.parse(JSON.stringify(subsystemDef));
  }

  const globalInputs = SYSTEM[nodeKey]["Inputs"];
  
  for (let i = 0; i < inputNodesList.length; i++) {
    let localInputID = inputNodesList[i];
    let val = 0;

    if (globalInputs[i]) {
      let driverKey = globalInputs[i].key;
      let driverNode = SYSTEM[driverKey];
      
      if (driverNode && driverNode.State !== null) {
        if(Array.isArray(driverNode.State)) {
           let portIdx = globalInputs[i].port || 0;
           val = driverNode.State[portIdx];
        } else {
           val = driverNode.State;
        }
      }
    }

    if (localSystem[localInputID]) {
      localSystem[localInputID]["State"] = val;
    }
  }

  const MAX_SUB_STEPS = 20;
  for (let step = 0; step < MAX_SUB_STEPS; step++) {
    let changed = false;
    for (const localKey in localSystem) {
      const modType = localSystem[localKey]["Truth"];
      if (modType === "IN") continue;

      const oldState = localSystem[localKey]["State"];
      resolve_local_node(localKey, localSystem); 
      
      if (localSystem[localKey]["State"] !== oldState) {
        changed = true;
      }
    }
    if (!changed) break;
  }

  let finalOutputs = [];
  for (const outID of outputNodesList) {
    if (localSystem[outID]) {
      finalOutputs.push(localSystem[outID]["State"]);
    } else {
      finalOutputs.push(0);
    }
  }

  return {
    outputs: finalOutputs,
    newState: localSystem
  };
}


export function resolve_node(node) {
  if (!SYSTEM[node]) return;

  const type = SYSTEM[node]["Truth"];
  const moduleDef = TRUTHTABLE[type];
  if (moduleDef.Subsystem) {
  
    const previousState = SYSTEM[node]["InternalState"] || null;

    const result = resolve_subsystem(
      node,
      moduleDef.Subsystem,
      moduleDef.InputNodes,
      moduleDef.OutputNodes,
      previousState
    );

    SYSTEM[node]["InternalState"] = result.newState;
    SYSTEM[node]["State"] = result.outputs;

  } 
  else {
    const inputs = [];

    for (const conn of SYSTEM[node]["Inputs"]) {
      const sourceNode = SYSTEM[conn.key];

      if (!sourceNode || sourceNode["State"] === undefined) {
        inputs.push(0);
        continue;
      }

      if (Array.isArray(sourceNode["State"])) {
        const portIndex = conn.port || 0; 
        inputs.push(sourceNode["State"][portIndex]); 
      } else {
        inputs.push(sourceNode["State"]);
      }
    }

    if (inputs.length == 0) {
      inputs.push(SYSTEM[node]["State"]);
    }

    if (moduleDef["Logic"]) {
      let state = moduleDef["Logic"][tuple(inputs)];
      SYSTEM[node]["State"] = state;
    }
  }
}


export function simulate() {
  let temp_nodes = [];
  for (const node of CURRENT_NODES) {
    if (node != undefined && SYSTEM[node]) {
      resolve_node(node);

      if (SYSTEM[node]) { 
        for (const output of SYSTEM[node]["Outputs"]) {
          if (!temp_nodes.includes(output.key)) {
            if (output !== "OUT") {
              temp_nodes.push(output.key);
            }
          }
        }
      }
    }
  }
  CURRENT_NODES = [];
  CURRENT_NODES = temp_nodes;
}

let canvasRefreshFn = null;

export function registerCanvasRefresh(fn) {
  canvasRefreshFn = fn;
}

export function refreshCanvas() {
  if (canvasRefreshFn) canvasRefreshFn();
}

let moduleUpdateCallbacks = [];

export function registerModuleUpdateCallback(fn) {
  moduleUpdateCallbacks.push(fn);
}

function notifyModuleUpdate() {
  moduleUpdateCallbacks.forEach(fn => fn());
}

export function createModule(moduleName) {
  if (!moduleName || moduleName.trim() === '') return null;

  let inputGates = [];
  let outputGates = [];

  for (const node in SYSTEM) {
    const truthType = SYSTEM[node]["Truth"];
    if (truthType === "IN") inputGates.push(node);
    else if (truthType === "OUT") outputGates.push(node);
  }

  if (inputGates.length === 0 && outputGates.length === 0) return null;

  // sort inputs and outputs by their y position for consistent port ordering
  inputGates.sort((a, b) => SYSTEM[a].Position.y - SYSTEM[b].Position.y);
  outputGates.sort((a, b) => SYSTEM[a].Position.y - SYSTEM[b].Position.y);

  const subsystemStructure = JSON.parse(JSON.stringify(SYSTEM));
  const numInputs = inputGates.length;
  const numOutputs = outputGates.length;
  
  const logic = {}; 
  
  const inputPorts = [];
  const outputPorts = [];

  const makePorts = (count, xPos, arr) => {
      if(count === 1) arr.push({x: xPos, y: 33});
      else {
          let step = 40 / (count + 1); 
          for(let i=0; i<count; i++) arr.push({x: xPos, y: 10 + (step * (i+1)) * 1.5 });
      }
  }

  if (numInputs === 1) inputPorts.push({ x: 11, y: 33 });
  else for(let i=0; i<numInputs; i++) inputPorts.push({ x: 11, y: 20 + (i * 26) }); // Spread out

  if (numOutputs === 1) outputPorts.push({ x: 70, y: 33 });
  else for(let i=0; i<numOutputs; i++) outputPorts.push({ x: 70, y: 20 + (i * 26) });


  const graphic = `
  <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
    <rect x="20" y="10" width="50" height="40" fill="#e3e3e3ff" stroke="#455a64" stroke-width="2" rx="3"/>
    <text x="45" y="33" text-anchor="middle" font-size="9" fill="#263238" font-family="Arial, sans-serif">${moduleName}</text>
  </svg>
  `;

  TRUTHTABLE[moduleName] = {
    "Logic": logic,
    "Subsystem": subsystemStructure,
    "InputNodes": inputGates,
    "OutputNodes": outputGates,
    "Graphic": graphic,
    "INPUT_PORTS": inputPorts,
    "OUTPUT_PORTS": outputPorts
  };

  notifyModuleUpdate();
  SYSTEM = {};
  CURRENT_NODES = [];
  refreshCanvas();
  return moduleName;
}

export function updateCurrentNodes(key, state) {
  const idx = CURRENT_NODES.indexOf(key);
  if (idx === -1) {
    CURRENT_NODES.push(key);
  }
}

export function deleteModuleAndConnections(keyToDelete) {
  if (!SYSTEM[keyToDelete]) return;

  SYSTEM[keyToDelete].State = null;

  for (const output of SYSTEM[keyToDelete].Outputs) {
    resolve_node(output.key);
    CURRENT_NODES.push(output.key);
    console.log("Added to current nodes after deletion:", CURRENT_NODES);

  }

  for (const [otherKey, gate] of Object.entries(SYSTEM)) {
    if (otherKey === keyToDelete) continue;

    if (Array.isArray(gate.Inputs)) {
      gate.Inputs = gate.Inputs.filter(conn => conn.key !== keyToDelete);
    }

    if (Array.isArray(gate.Outputs)) {
      gate.Outputs = gate.Outputs.filter(conn => conn.key !== keyToDelete);
    }
  }

  const idx = CURRENT_NODES.indexOf(keyToDelete);
  if (idx !== -1) {
    CURRENT_NODES.splice(idx, 1);
  }

  delete SYSTEM[keyToDelete];

  refreshCanvas();
}


// --- Simulation loop control ---
let simulationRunning = false;
let simulationTimeout = null;

// Speeds (in milliseconds)
const SIM_SPEEDS = {
  0: null,
  1: 500,
  2: 100
};


export function startSimulationLoop() {
  if (simulationRunning) return;
  simulationRunning = true;
  simulationLoop();
}


export function stopSimulationLoop() {
  simulationRunning = false;
  if (simulationTimeout) clearTimeout(simulationTimeout);
}


function simulationLoop() {
  if (!simulationRunning) return;

  if (STEP_BY_STEP_MODE === 0) {
    simulationTimeout = setTimeout(simulationLoop, 200);
    return;
  }

  try {
    simulate();
    refreshCanvas();
  } catch (err) {
    console.error("Simulation step failed:", err);
  }

  const delay = SIM_SPEEDS[STEP_BY_STEP_MODE] ?? 500;
  simulationTimeout = setTimeout(simulationLoop, delay);
}

export function setSimulationMode(mode) {
  if (![0, 1, 2].includes(mode)) {
    console.warn("Invalid simulation mode:", mode);
    return;
  }
  STEP_BY_STEP_MODE = mode;
}