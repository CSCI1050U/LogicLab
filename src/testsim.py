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
    "OR1" : {
        "State": None,
        "Truth": "OR",
        "Inputs": ["IN1", "IN2"],
        "Outputs": ["OUT"]
    },
    "OUT1": {
        "State": None,
        "Truth": "OUT",
        "Inputs": ["OR1"],
        "Outputs": []
    }
}

def resolve_node(node, SYSTEM):
    inputs = []
    print(f"Entering: {node}")

    for i in SYSTEM[node]["Inputs"]:
        print(f"input {i}")
        if SYSTEM[i]["State"] == None:
            pass
            #resolve_node(i, SYSTEM)
        else:
            inputs.append(SYSTEM[i]["State"])

    #update state based on truth table
    print(f"truth : {tuple(inputs)}")
    state = TRUTHTABLE[SYSTEM[node]["Truth"]][tuple(inputs)]
    print(state)
    SYSTEM[node]["State"] = state 


def simulate(SYSTEM):
    for node in SYSTEM:
        if SYSTEM[node]["State"] == None:
            resolve_node(node, SYSTEM)


def main():
    simulate(SYSTEM)
    print(SYSTEM)

if __name__ == "__main__":
    main()