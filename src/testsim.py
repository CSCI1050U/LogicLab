TRUTHTABLE = {
    "IN": {
        (0,): 0,
        (1,): 1
    },
    "OUT": {
        (0,): 0,
        (1,): 1
    },
    "OR": {
        (0, 0): 0,
        (0, 1): 1,
        (1, 0): 1,
        (1, 1): 1
    },
    "AND": {
        (0, 0): 0,
        (0, 1): 0,
        (1, 0): 0,
        (1, 1): 1
    },
    "NAND": {
        (0, 0): 1,
        (0, 1): 1,
        (1, 0): 1,
        (1, 1): 0
    },
    "NOR": {
        (0, 0): 1,
        (0, 1): 0,
        (1, 0): 0,
        (1, 1): 0
    },
    "XOR": {
        (0, 0): 0,
        (0, 1): 1,
        (1, 0): 1,
        (1, 1): 0
    },
    "XNOR": {
        (0, 0): 1,
        (0, 1): 0,
        (1, 0): 0,
        (1, 1): 1
    },
    "NOT": {
        (0,): 1,
        (1,): 0
    }
}


SYSTEM = {
    "IN1" : {
        "State": 0,
        "Truth": "IN",
        "Inputs": [],
        "Outputs": ["OR1"]
    },
    "IN2" : {
        "State": 1,
        "Truth": "IN",
        "Inputs": [],
        "Outputs": ["OR1"]
    },
    "NAND1" : {
        "State": None,
        "Truth": "NAND",
        "Inputs": ["IN1", "NAND2"],
        "Outputs": ["OUT1"]
    },
    "NAND2" : {
        "State": None,
        "Truth": "NAND",
        "Inputs": ["IN2", "NAND1"],
        "Outputs": ["OUT2"]
    },
    "OUT1": {
        "State": None,
        "Truth": "OUT",
        "Inputs": ["NAND1"],
        "Outputs": []
    },
    "OUT2": {
        "State": None,
        "Truth": "OUT",
        "Inputs": ["NAND2"],
        "Outputs": []
    }
}

def resolve_node(node, SYSTEM):
    inputs = []

    for i in SYSTEM[node]["Inputs"]:
        if SYSTEM[i]["State"] == None:
            inputs.append(0)
        else:
            inputs.append(SYSTEM[i]["State"])

    if not inputs:
        inputs.append(SYSTEM[node]["State"])
    #update state based on truth table
    state = TRUTHTABLE[SYSTEM[node]["Truth"]][tuple(inputs)]
    SYSTEM[node]["State"] = state 


def simulate(SYSTEM):
    for node in SYSTEM:
        resolve_node(node, SYSTEM)

def print_sys():
    print("#############")
    for node in SYSTEM:
        print(f"{node}: {SYSTEM[node]['State']}")

def main():
    print_sys()
    simulate(SYSTEM)
    print_sys()
    SYSTEM['IN2']['State'] = 0
    simulate(SYSTEM)
    print_sys()
    SYSTEM['IN1']['State'] = 1
    simulate(SYSTEM)
    print_sys()
    SYSTEM['IN2']['State'] = 1
    simulate(SYSTEM)
    print_sys()
    SYSTEM['IN1']['State'] = 0
    simulate(SYSTEM)
    print_sys()

if __name__ == "__main__":
    main()