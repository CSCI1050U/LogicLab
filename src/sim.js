// Hashmap of all logic gates with their truth tables and SVG graphics
// SVG generated with help from GPT-5
export const TRUTHTABLE = {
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
export const SYSTEM = {};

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
    console.log(1);
    if (SYSTEM[i]["State"] === null) {
      console.log(2);
      inputs.push(0);
    } else {
      console.log(3);
      inputs.push(SYSTEM[i]["State"]);
    }
  
  if (inputs.length === 0) {
    console.log(4);
    inputs.push(SYSTEM[node]["State"]);
  }
  console.log(tuple(inputs));
  let state = TRUTHTABLE[SYSTEM[node]["Truth"]]["Logic"][tuple(inputs)];
  console.log(state);
  SYSTEM[node]["State"] = state;
  }
}


export function simulate(){
  for (const node in SYSTEM) {
    console.log(0);
    resolve_node(node);
    }
}

