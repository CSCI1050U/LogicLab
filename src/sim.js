// Hashmap of all logic gates with their truth tables and SVG graphics
// SVG generated with help from GPT-5
export let TRUTHTABLE = {
  "IN": {
    "Logic":{
      "0": 0,
      "1": 1
    },
    "Graphic": `
        <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 10 H58 L78 30 L58 50 H18 Z" fill="#9e9e9eff" stroke="#686868ff" stroke-width="2"/>
        </svg>
      `,
    "INPUT_PORTS": [
      ],
    "OUTPUT_PORTS": [
        { x: 83, y: 33 }   
      ]
  },
  "OUT": {
    "Logic": {
      "0": 0,
      "1": 1
    },
    "Graphic":`
        <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
          <path d="M78 10 H38 L18 30 L38 50 H78 Z" fill="#9e9e9eff" stroke="#686868ff" stroke-width="2"/>
        </svg>
      `,
    "INPUT_PORTS": [
        { x: 12, y: 33 }       
      ],
    "OUTPUT_PORTS": [  
      ]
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
        <path d="M15,10 Q40,30 15,50 Q100,30 15,10 z" fill="#a5d6a7" stroke="#388e3c" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [
        { x: 15, y: 14 },   
        { x: 15, y: 52 }    
      ],
    "OUTPUT_PORTS": [
        { x: 68, y: 33 }   
      ]
  },
  "AND": {
    "Logic": {
      "0,0": 0,
      "0,1": 0,
      "1,0": 0,
      "1,1": 1
    },
    "Graphic":  `
      <svg viewBox="-5 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M20,10 h30 a20,20 0 0,1 0,40 h-30 z" fill="#90caf9" stroke="#1e88e5" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [
        { x: 16, y: 20 },   
        { x: 16, y: 46 }    
      ],
    "OUTPUT_PORTS": [
        { x: 74, y: 33 }   
      ]
  },
  "NAND": {
    "Logic": {
      "0,0": 1,
      "0,1": 1,
      "1,0": 1,
      "1,1": 0
    },
    "Graphic":  `
      <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M20,10 h30 a20,20 0 0,1 0,40 h-30 z" fill="#f48fb1" stroke="#ad1457" stroke-width="2"/>
        <circle cx="75" cy="30" r="5" fill="#f48fb1" stroke="#ad1457" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [
        { x: 11, y: 20 },   
        { x: 11, y: 46 }   
      ],
    "OUTPUT_PORTS": [
        { x: 80, y: 33 }   
      ]
  },
  "NOR": {
    "Logic": {
      "0,0": 1,
      "0,1": 0,
      "1,0": 0,
      "1,1": 0
    },
    "Graphic":  `
      <svg viewBox="-5 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M15,10 Q40,30 15,50 Q100,30 15,10 z" fill="#ce93d8" stroke="#6a1b9a" stroke-width="2"/>
        <circle cx="62" cy="30" r="5" fill="#ce93d8" stroke="#6a1b9a" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [
        { x: 15, y: 14 },   
        { x: 15, y: 52 }    
      ],
    "OUTPUT_PORTS": [
        { x: 72, y: 33 }   
      ]
  },
  "XOR": {
    "Logic": {
      "0,0": 0,
      "0,1": 1,
      "1,0": 1,
      "1,1": 0
    },
    "Graphic":  `
      <svg viewBox="-10 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M20,10 Q45,30 20,50 Q100,30 20,10 z" fill="#fff59d" stroke="#fbc02d" stroke-width="2"/>
        <path d="M14,10 Q39,30 14,50" fill="none" stroke="#fbc02d" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [
        { x: 15, y: 14 },   
        { x: 15, y: 52 }    
      ],
    "OUTPUT_PORTS": [
        { x: 70, y: 33 }   
      ]
  },
  "XNOR": {
    "Logic": {
      "0,0": 1,
      "0,1": 0,
      "1,0": 0,
      "1,1": 1
    },
    "Graphic":  `
      <svg viewBox="-5 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M20,10 Q45,30 20,50 Q100,30 20,10 z" fill="#f39898ff" stroke="#bf3e3eff" stroke-width="2"/>
        <path d="M14,10 Q39,30 14,50" fill="none" stroke="#bf3e3eff" stroke-width="2"/>
        <circle cx="65" cy="30" r="5" fill="#f39898ff" stroke="#bf3e3eff" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [
        { x: 13, y: 14 },   
        { x: 13, y: 52 }    
      ],
    "OUTPUT_PORTS": [
        { x: 75, y: 33 }   
      ]
  },
  "NOT": {
    "Logic": {
      "0": 1,
      "1": 0
    },
    "Graphic":  `
      <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
        <polygon points="25,10 75,30 25,50" fill="#ffcc80" stroke="#f57c00" stroke-width="2"/>
        <circle cx="82" cy="30" r="5" fill="#ffcc80" stroke="#f57c00" stroke-width="2"/>
      </svg>
    `,
    "INPUT_PORTS": [
        { x: 15, y: 33 }      
      ],
    "OUTPUT_PORTS": [
        { x: 87, y: 33 }   
      ]
  }
};

// Hashmap to hold all module instances in the current circuit
export let SYSTEM = {};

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
    Position: { x, y }
  };

  console.log("Module added:", key, SYSTEM);
  return key;
}

export function updateModulePosition(key, x, y) {
  if (SYSTEM[key]) {
    SYSTEM[key].Position = { x, y };
  }
}

export function exportData() {
  const combined = {
    truthTable: TRUTHTABLE,
    system: SYSTEM
  };
  const blob = new Blob([JSON.stringify(combined, null, 2)], { type: 'application/json' });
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
    }

function tuple(arr) {
  return arr.join(",");
}

export function resolve_node(node) {
  const inputs = [];

  for (const i of SYSTEM[node]["Inputs"]) {

    if (SYSTEM[i.key]["State"] === undefined) {
      inputs.push(0);
    } else {
      inputs.push(SYSTEM[i.key]["State"]);
    }
  }
  if (inputs.length == 0) {
    inputs.push(SYSTEM[node]["State"]);
  }
  let state = TRUTHTABLE[SYSTEM[node]["Truth"]]["Logic"][tuple(inputs)];
  SYSTEM[node]["State"] = state;
}


export function simulate(){
  for (const node in SYSTEM) {
    console.log(0);
    resolve_node(node);
    }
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
  if (!moduleName || moduleName.trim() === '') {
    console.error("Module name is required");
    return null;
  }

  const inputGates = [];
  const outputGates = [];
  
  for (const node in SYSTEM) {
    const truthType = SYSTEM[node]["Truth"];
    if (truthType === "IN") {
      inputGates.push(node);
    } else if (truthType === "OUT") {
      outputGates.push(node);
    }
  }

  if (inputGates.length === 0 && outputGates.length === 0) {
    console.error("Cannot create module: no INPUT or OUTPUT gates found");
    return null;
  }

  const numInputs = inputGates.length;
  const numOutputs = outputGates.length;
  const logic = {};

  const numCombinations = Math.pow(2, numInputs);
  
  for (let i = 0; i < numCombinations; i++) {
    const inputStates = [];
    for (let j = 0; j < numInputs; j++) {
      const state = (i >> (numInputs - 1 - j)) & 1;
      SYSTEM[inputGates[j]]["State"] = state;
      inputStates.push(state);
    }

    simulate();

    const outputStates = outputGates.map(gate => SYSTEM[gate]["State"]);

    const key = inputStates.join(",");
    logic[key] = outputStates.length === 1 ? outputStates[0] : outputStates;
  }

  const inputPorts = [];
  const outputPorts = [];

  if (numInputs === 1) {
    inputPorts.push({ x: 11, y: 33 });
  } else if (numInputs === 2) {
    inputPorts.push({ x: 11, y: 20 });
    inputPorts.push({ x: 11, y: 46 });
  } else {
    const spacing = 36 / (numInputs - 1);
    for (let i = 0; i < numInputs; i++) {
      inputPorts.push({ x: 11, y: 20 + i * spacing });
    }
  }

  if (numOutputs === 1) {
    outputPorts.push({ x: 70, y: 33 });
  } else if (numOutputs === 2) {
    outputPorts.push({ x: 70, y: 20 });
    outputPorts.push({ x: 70  , y: 46 });
  } else {
    const spacing = 36 / (numOutputs - 1);
    for (let i = 0; i < numOutputs; i++) {
      outputPorts.push({ x: 70, y: 20 + i * spacing });
    }
  }

  const numPorts = Math.max(numInputs, numOutputs);
  const spacing = numPorts > 1 ? 38 : 0;
  const graphic = `
  <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
    <rect x="20" y="10" width="50" height="40" fill="#b0bec5" stroke="#455a64" stroke-width="2" rx="3"/>
    <text x="45" y="33" text-anchor="middle" font-size="9" fill="#263238" font-family="Arial, sans-serif">${moduleName}</text>
  </svg>
`;

  TRUTHTABLE[moduleName] = {
    "Logic": logic,
    "Graphic": graphic,
    "INPUT_PORTS": inputPorts,
    "OUTPUT_PORTS": outputPorts
  };

  console.log(`Module '${moduleName}' created with ${numInputs} inputs and ${numOutputs} outputs`);
  
  notifyModuleUpdate();
  
  SYSTEM = {};
  if (canvasRefreshFn) canvasRefreshFn();
  
  return moduleName;
}