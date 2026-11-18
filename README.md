# CircuitSim

A digital logic simulator for teaching, used in CSCI 1050U.

Students build circuits from logic gates on a canvas, watch signals travel
through them, and save a finished circuit as a single component to use inside
a larger one. Working from gates upwards is the point: a latch is something
you build and then reuse, not a black box handed to you.

## Origin and Credit

This tool began as **LogicLab**, the honours thesis project of
[Alan Ward](https://github.com/Alan-Ward/Honours-Thesis-Alan), who designed
and wrote the original simulator, canvas, and module system. That repository
remains the thesis as submitted and is left untouched.

This repository is a separate course version. It carries Alan's full commit
history, and continues from it with the changes needed for classroom use.

## Features

- Interactive drag-and-drop canvas for logic modules
- Built-in gates/components:
	- `IN`, `OUT`, `NOT`, `AND`, `OR`, `NAND`, `NOR`, `XOR`, `XNOR`
	- `CLOCK` (adjustable rate: set how many simulation steps it holds each value)
	- `DLATCH`, `DFF`, `JKFF`, `TFF` (latches and flip-flops, ready made)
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
	sim.js                     # Component registry, evaluation, tabs, wires, I/O
	signal.js                  # Three-valued signal logic, on its own
	primitives.js              # Latches and flip-flops, and how they are drawn
	routing.js                 # Works out the shape of a wire; pure geometry
	wireInteraction.js         # Wire drag/drop/branch/midpoint interaction logic
	wireRenderer.js            # Turns planned routes into drawable paths
	style.css
	components/
		Canvas.vue               # Main canvas, tab bar, import/export, module placement
		CircuitNode.vue          # One placed component: symbol, ports, label
		CircuitWire.vue          # One wire: line, midpoint control, branch dot
scripts/
	visual-check.mjs           # Screenshot the real app with a real circuit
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
	equivalence.test.js        # A module behaves like the circuit it came from
	primitives.test.js         # Latches and flip-flops
	geometry.test.js           # Every component's artwork matches its ports
	routing.test.js            # Wire shapes, including feedback loops
	unknown.test.js            # Unknown signals and how they spread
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

## How the Canvas is Drawn

The circuit is one SVG. Everything in it -- components, wires, labels, ports
-- is positioned in world coordinates, meaning where it sits in the circuit,
not where it lands on screen. A single transform on the group holding them
applies the pan and the zoom, and the browser does the rest.

This matters because the alternative, which this tool used to do, is to work
out each thing's screen position separately. Two such calculations agree
until one of them is updated and the other is not, and the result is a page
that still looks like a circuit while no longer being the circuit it claims
to be. The conversion now happens in one place, to one group.

A few things are deliberately divided by the zoom before being drawn --
wire thickness, the branch dot, the grab area around a wire -- so they stay
the same size on screen however far the canvas is zoomed. Everything else
scales, as it should.

## Moving a Wire

A wire takes one of two shapes, decided by where its ends are and what is
between them:

- **Direct**: out of the output, across, in to the input. Dragging its
  corner moves the run across, sideways.
- **Around**: out of the output, along a clear channel, and in to the input
  from the front. This is the shape a feedback loop makes, and the shape any
  wire takes when something spans the whole gap. Dragging it moves the
  channel, up and down.

Each shape has exactly one thing to move, and the canvas drags it the way
that shape allows. A wire is no harder to place because of the direction it
runs.

An offset belonging to the other shape is ignored. A wire positioned by hand
while it ran forwards says nothing about where it belongs once a component
has moved and it now doubles back, so it is routed automatically again
rather than flung somewhere arbitrary.

Two ports within six units of level are joined by a single straight run
instead. Components snap to a five-unit grid, so lining two gates up by eye
and landing a step off is the common near miss; routed as a corner it
becomes a short vertical with a rounded turn at each end, which reads as a
kink rather than a straight wire. Move either component far enough out of
line and the corner comes back on its own.

To move a wire's end, take hold of it where it meets an input port and drop
it on another one. An output port starts a new wire instead, since one
output can drive several inputs.

A wire has two gestures and they do not overlap.

**Dragging a bend moves the wire.** A route is a vertical run, a run
across, and a second vertical run; when the two verticals are in the same
place the run between them has no length and the wire is a plain Z. A bend
follows the pointer in both directions at once, so dragging one sideways
and down at the same time pulls a jog out of a wire that had none. The
bends where a wire leaves a port move only their own vertical, because
their other side is pinned to the port's row.

Each bend carries a diagonal pointer matching the way it turns, so a bend
at the top right of a turn looks different from one at the top left.

**Dragging anywhere else branches.** Every straight run of a wire,
horizontal or vertical, starts a new wire from that point, with a
crosshair pointer to say so. The dot that follows the pointer shows where
the branch would begin; it is a sign of what will happen, not a target to
hit.

Branching leaves a junction behind, which is a thing on the canvas like any
other: drag it to move it. Holding shift while dragging a junction starts a
new wire from it instead.

The bends are drawn above everything else on the canvas. Above the wires,
because the strip that makes a wire easy to grab is wider than the wire, so
beside its own wire a bend would be covered by whichever neighbour was
drawn later. Above the components too, because a wire turns as soon as it
has left its port and a component's box reaches further than the symbol
drawn in it, so a bend often sits over the very component it is leaving.

A wire the user has bent is measured from where its shape would naturally
sit, not from where the router would have put it. Positioning a wire is
worth nothing if something else then moves it.

Wires that would run along the same channel are nudged apart, settled once
over all of them together rather than each choosing in turn from where the
others have landed. Resolved one at a time, each choice changes the next
wire's options and the whole set re-settles on every pointer move. A wire
that gives way steps aside by a whole gap and stays there until the way is
clear, rather than sliding along a pixel at a time.

A press on a wire that does not move does nothing, so clicking one by
accident will not leave a junction behind.

A wire can be drawn from either end. Starting at an empty input and
dropping on an output makes the same wire as drawing it the other way:
signals still run one way, but when ports are crowded the input is often
the end that is easy to reach. Dropping a wire you have lifted off an input
onto a different output works the same way, which is how a wire gets a new
source without being redrawn.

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

A custom module takes as long to respond as the circuit inside it, because its
contents are stepped one gate delay at a time just like gates on the canvas. A
module is a drawn box around a circuit, not a shortcut past its delay. So a
circuit built from deep modules needs more steps to settle than one built from
bare gates, and a clock driving it may need its step count raised.

## Latches and Flip-flops

Students still build a latch out of gates, because that is the lesson. Once
they have, nothing is gained by rebuilding it from gates every time a register
or a counter needs one, so the palette carries them ready made:

| Component | Inputs | Behaviour |
|---|---|---|
| `DLATCH` | D, E | Transparent while E is high, holds while E is low |
| `DFF` | D, CLK, R | Captures D on the rising clock edge |
| `JKFF` | J, K, CLK, R | Hold, set, clear or toggle on the rising edge |
| `TFF` | T, CLK, R | Toggles on the rising edge while T is high |

Each drives Q and its complement.

The `R` input is an asynchronous reset: it clears the flip-flop straight away,
without waiting for a clock edge. It is there because a flip-flop needs a way
to be given a starting value. One wired to toggle takes its input from its own
output, so nothing in the circuit ever says what it should start as, and
without a reset it stays unknown forever. Real flip-flops have reset lines for
exactly this reason.

Leaving `R` unwired leaves it unknown, which means the flip-flop cannot tell
whether it is being cleared, so what it holds is unknown too. Wire it to a
switch, or to anything that drives it low.

These components are not built from gates internally. They respond in one
step, so they do not need a clock slow enough for a feedback loop to settle,
which makes them the dependable choice once the gate-level lesson is done.

## Unknown Signals

A wire carries one of three things: a low signal, a high signal, or nothing
known at all. A signal is unknown when nothing drives it. Unknown wires are
drawn dashed and amber so they do not look like a deliberate 0.

Two common causes:

- An input port with no wire. A gate missing an input cannot say what its
  output is, so it reports unknown instead of treating the empty port as 0.
- A latch or flip-flop that has not been set or reset since the circuit
  started. It has not been told what to hold, so it holds nothing.

An unknown input does not always make the output unknown. A gate with a
controlling input still gives a definite answer: an AND gate with one input
low is low whatever the other input does. The output is unknown only when the
unknown input genuinely changes it.

This is why a flip-flop wired to toggle on every clock edge stays unknown
until something resets it. Its input is its own output, so nothing in the
circuit ever says what it should start as. Real flip-flops have reset lines
for exactly this reason.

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
## Checking the Canvas

The engine has tests. The canvas does not, and some of what can go wrong
there is invisible to anything but a picture: a component that stops
redrawing still has all its markup, just with stale numbers in it, so the
page stays valid and the tests stay green while the circuit on screen comes
apart.

```bash
npm run build
npm run visual                       # the demo circuit
npm run visual -- --circuit latch    # a feedback loop, for wire routing
npm run visual -- --zoom 4           # zoom in first, then shoot
npm run visual -- --dark             # dark mode
```

It builds a circuit with the real engine, drops it into the real app, drives
the real controls, and writes a PNG. Look at it. Zoom is worth checking
after any change to how components are drawn, because at 100% a stale
transform looks exactly like a fresh one.

For the parts a picture cannot show, the same harness runs the canvas
instead of photographing it:

```bash
npm run check
```

It selects a component, drags it and measures how far it actually moved,
draws a wire from one port to another, hovers a wire to bring up its
controls, branches a junction off it, and deletes something. Each step
passes or fails, and the command exits non-zero if any of them failed.

These are the failures that hide: a component that stops following the
pointer, a port that stops accepting a wire, a control that stops
appearing. None of it shows up in a screenshot, and none of it is
reachable from the engine tests.

`npm run check -- --circuit latch` runs the same checks on a feedback loop,
where the wires double back. `npm run visual -- --circuit levels` draws
pairs of ports at increasing drops, which shows where a wire stops being
drawn straight and starts turning a corner.

Both need a `chromium` on the path.
