let TRUTHTABLE = {
  "IN": {
    "0": 0,
    "1": 1
  },
  "OUT": {
    "0": 0,
    "1": 1
  },
  "OR": {
    "0,0": 0,
    "0,1": 1,
    "1,0": 1,
    "1,1": 1
  },
  "AND": {
    "0,0": 0,
    "0,1": 0,
    "1,0": 0,
    "1,1": 1
  },
  "NAND": {
    "0,0": 1,
    "0,1": 1,
    "1,0": 1,
    "1,1": 0
  },
  "NOR": {
    "0,0": 1,
    "0,1": 0,
    "1,0": 0,
    "1,1": 0
  },
  "XOR": {
    "0,0": 0,
    "0,1": 1,
    "1,0": 1,
    "1,1": 0
  },
  "XNOR": {
    "0,0": 1,
    "0,1": 0,
    "1,0": 0,
    "1,1": 1
  },
  "NOT": {
    "0": 1,
    "1": 0
  }
};

let SYSTEM = {};
    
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