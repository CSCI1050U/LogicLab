# LogicLab

For my honours thesis, I have made an educational website that simulates the behaviour of logic gates and digital logic systems. The tool allows for the simulation of complex digital logic systems, using a ground up approach where the fundamental logic gates can be connected and saved as a singular structure. This modular approach  allows users to use those structures as a building block for more sophisticated structures. The purpose of this website is to improve on the design and function of existing simulation tools, such as Logisim, particularly for the benefit of students learning digital logic and computer architecture. The design of the website was engineered to be as intuitive and user friendly as possible, redirecting  focus to learning about logic systems and architecture, rather than tool use. 

## Features

- Interactive drag-and-drop canvas for logic modules
- Built-in gates/components:
	- `IN`, `OUT`, `NOT`, `AND`, `OR`, `NAND`, `NOR`, `XOR`, `XNOR`
	- `CLOCK` (adjustable rate: set how many simulation steps it holds each value)
	- `7SEG` (4-bit to 7-segment decoder visualization)
- Wire system with port-based connections and movible midpoint
- Multi-tab workspace with tab rename/create/delete
- Create custom modules from the current circuit and reuse them as components
- Module labels
- Simulation controls:
	- start/pause loop
	- single-step simulation
	- speed control (`0.25x`, `0.5x`, `1x`, `2x`, `4x`)
- Canvas pan/zoom with world bounds and grid snapping
- Import/export circuit data as JSON
- Local persistence via `localStorage`
- Dark mode toggle

## Tech Stack

- Vue 3
- Vite
- Plain JavaScript
- SVG-based module rendering

## Project Structure

```text
src/
	App.vue                    # Main vue file
	main.js                    # App entry + localStorage load
	sim.js                     # Core simulation/state engine (tabs, wires, modules, I/O)
	wireInteraction.js         # Wire drag/drop/branch/midpoint interaction logic
	wireRenderer.js            # Wire geometry + rendering helpers
	style.css
	components/
		Canvas.vue               # Main canvas, tab bar, import/export, module placement
		Control.vue              # Play/pause/step/speed/zoom/create-module controls
		Modules.vue              # Module picker/palette
		Sidebar.vue              # Selected module details/actions/label editor
		Create.vue               # Create/edit module modal
		ToastNotification.vue    # Toast messages
	testsim.py                 # Legacy Python simulation prototype/reference
tests/
	setup.js                   # Browser globals, so the engine can run under Node
	helpers.js                 # Circuit-building helpers for tests
	gates.test.js              # Truth tables for every built-in gate
	sequential.test.js         # Latches, feedback timing, the clock
	flipflop.test.js           # Master-slave D flip-flop, clock divider
	modules.test.js            # Custom modules, nesting, per-instance state
	persistence.test.js        # Settings survive save and reload
```

## Getting Started

### Prerequisites

- Node.js 18+ (Node 20+ recommended)
- npm (bundled with Node)

### Install Dependencies

```bash
npm install
```

### Run in Development

```bash
npm run dev
```

Vite will print a local URL (typically `http://localhost:5173`).

### Build for Production

```bash
npm run build
```

Build output goes to `dist/`.

### Preview Production Build

```bash
npm run preview
```

## Running the Tests

```bash
npm test
```

The tests drive `src/sim.js` directly under Node's built-in test runner, so
there is nothing extra to install. `tests/setup.js` supplies the few browser
globals the engine touches at import time.

Tests describe circuits by naming each node and saying what feeds each of its
input ports:

```js
const c = circuit({
  A:   ['IN'],
  B:   ['IN'],
  SUM: ['XOR', { 0: 'A', 1: 'B' }],
  O:   ['OUT', { 0: 'SUM' }],
});

c.set({ A: 1, B: 0 }).settle();
c.state('O');   // => 1
```

`settle()` runs until nothing changes and reports whether the circuit reached a
stable state, which is how a working latch is told apart from an oscillator.

## Simulation Timing

One simulation step is one gate delay. A gate reads its inputs and updates its
output once per step, so a signal takes one step to cross each gate it passes
through.

This matters for circuits that feed their own output back to their input, such
as latches and flip-flops. The clock must stay at each value long enough for
the feedback loop to settle, or the circuit never reaches a stable state. Each
`CLOCK` therefore holds its value for a set number of steps, eight by default,
which is enough for a master-slave D flip-flop built from NAND gates. Select a
clock on the canvas to change its rate.

## How to Use

1. Drag a module from the bottom module panel onto the canvas.
2. Connect output ports to input ports by dragging from an output node.
3. Use the top control panel to:
	 - start/pause simulation
	 - single-step
	 - adjust speed
	 - zoom in/out
4. Click a module to open details in the right sidebar.
	 - toggle input (for input node)
     - edit module (for custom modules)
 	 - delete module
	 - add/edit labels
5. Create or edit custom modules:
	 - `Create Module` builds a reusable module from the current circuit
	 - In edit tabs, use save controls to persist changes back to the module
6. Use tab controls for multi-circuit workflows.
7. Use import/export buttons in the canvas top bar for JSON data portability.