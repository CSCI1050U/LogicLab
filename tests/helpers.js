// A small circuit-building DSL for engine tests.
//
// Build a circuit by naming each node and saying what feeds each of its
// input ports:
//
//   const c = circuit({
//     A: ['IN'],
//     B: ['IN'],
//     G: ['AND', { 0: 'A', 1: 'B' }],   // port 0 <- A, port 1 <- B
//     O: ['OUT', { 0: 'G' }],
//   });
//
// A gate can be given more than two inputs with a third entry:
//
//     G: ['AND', { 0: 'A', 1: 'B', 2: 'C' }, { inputs: 3 }],
//
//   c.set({ A: 1, B: 1 });
//   c.settle();
//   c.state('O');   // => 1
//
// A source may be a bare key ('A'), or ['A', 2] to take output port 2 of a
// multi-output node such as a custom module.

import {
  TABS,
  TRUTHTABLE,
  simulate,
  getActiveSystem,
  updateCurrentNodes,
} from '../src/sim.js';

function emptyNode(truth) {
  return {
    Truth: truth,
    Inputs: [],
    Outputs: [],
    // Matches addModuleInstance(): switches and clocks start at a definite
    // value, everything else starts unknown until something drives it.
    State: truth === 'IN' || truth === 'CLOCK' ? 0 : null,
    Position: { x: 0, y: 0 },
  };
}

/** Build a SYSTEM-shaped object from a spec, without installing it. */
export function buildSystem(spec) {
  const system = {};
  const order = Object.keys(spec);

  for (const key of order) {
    const [truth, , options] = spec[key];
    system[key] = emptyNode(truth);
    if (options && options.inputs !== undefined) {
      system[key].InputCount = options.inputs;
    }
  }

  for (const key of order) {
    const [, sources = {}] = spec[key];

    // resolve_node() reads a gate's inputs in Inputs-array order, not by
    // toPort, so the array must be built in ascending port order.
    const ports = Object.keys(sources)
      .map(Number)
      .sort((a, b) => a - b);

    for (const toPort of ports) {
      const src = sources[toPort];
      const [srcKey, srcPort = 0] = Array.isArray(src) ? src : [src, 0];

      if (!system[srcKey]) {
        throw new Error(`${key} port ${toPort} is fed by unknown node "${srcKey}"`);
      }

      system[key].Inputs.push({ key: srcKey, port: srcPort, toPort });
      system[srcKey].Outputs.push({ key, port: srcPort, toPort });
    }
  }

  return system;
}

export function circuit(spec) {
  const system = buildSystem(spec);

  TABS.tabs = {
    1: {
      id: 1,
      name: 'test',
      SYSTEM: system,
      CURRENT_NODES: Object.keys(system),
      WIRES: {},
      nextWireId: 1,
    },
  };
  TABS.activeTabId = 1;

  return makeHandle(getActiveSystem());
}

/**
 * Register a custom module built from a sub-circuit, the way the Create
 * Module flow does. `inputs` and `outputs` name the IN and OUT nodes inside
 * the sub-circuit, in port order.
 */
export function defineModule(name, spec, { inputs, outputs }) {
  const subsystem = buildSystem(spec);

  for (const key of [...inputs, ...outputs]) {
    if (!subsystem[key]) throw new Error(`module "${name}" names missing boundary node "${key}"`);
  }

  TRUTHTABLE[name] = {
    Logic: {},
    Subsystem: subsystem,
    SubsystemWires: {},
    SubsystemNextWireId: 1,
    InputNodes: [...inputs],
    OutputNodes: [...outputs],
    Graphic: '<svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg"></svg>',
    Size: { width: 100, height: 60 },
    INPUT_PORTS: inputs.map((_, i) => ({ x: 0, y: 10 + i * 20 })),
    OUTPUT_PORTS: outputs.map((_, i) => ({ x: 90, y: 10 + i * 20 })),
    ModuleColor: '#455a64',
    Categories: ['Custom Modules'],
  };

  return name;
}

/** Remove a module registered by defineModule, so tests stay independent. */
export function undefineModule(name) {
  delete TRUTHTABLE[name];
}

function snapshot(system) {
  // Includes each node's InternalState, because a custom module takes
  // several steps to settle inside and none of that shows up in its own
  // output until it finishes. Watching only the outputs would call a
  // circuit settled while a module in it was still propagating.
  return JSON.stringify(
    Object.keys(system).map((k) => [system[k].State, system[k].InternalState ?? null])
  );
}

function makeHandle(system) {
  const handle = {
    system,

    /** Drive IN / CLOCK nodes and re-seed the event frontier, as the UI does. */
    set(values) {
      for (const [key, value] of Object.entries(values)) {
        if (!system[key]) throw new Error(`no such node "${key}"`);
        system[key].State = value;
        updateCurrentNodes(key, value);
      }
      return handle;
    },

    /** Advance exactly n ticks. One tick is one gate delay. */
    run(ticks = 1) {
      for (let i = 0; i < ticks; i++) simulate();
      return handle;
    },

    /**
     * Run until no node's state changes for two consecutive ticks.
     * Returns { settled, ticks }. settled === false means the circuit is
     * still changing after maxTicks — oscillating, or converging too slowly.
     */
    settle(maxTicks = 50) {
      let previous = snapshot(system);
      for (let i = 1; i <= maxTicks; i++) {
        simulate();
        const current = snapshot(system);
        if (current === previous) return { settled: true, ticks: i };
        previous = current;
      }
      return { settled: false, ticks: maxTicks };
    },

    /** Current state of a node: a number, or an array for multi-output nodes. */
    state(key) {
      if (!system[key]) throw new Error(`no such node "${key}"`);
      return system[key].State;
    },

    /** States of several nodes at once, as an array. */
    states(...keys) {
      return keys.map((k) => handle.state(k));
    },

    /** Record a node's state once per tick, for inspecting timing. */
    trace(keys, ticks) {
      const rows = [];
      for (let i = 0; i < ticks; i++) {
        simulate();
        rows.push(keys.map((k) => handle.state(k)));
      }
      return rows;
    },
  };

  return handle;
}
