# LogicLab

A digital logic simulator for teaching, used in CSCI 1050U.

Students build circuits from logic gates on a canvas, watch signals travel
through them, and save a finished circuit as a single component to use inside
a larger one. Working from gates upwards is the point: a latch is something
you build and then reuse, not a black box handed to you.

## Origin and Credit

LogicLab is the honours thesis project of
[Alan Ward](https://github.com/Alan-Ward/Honours-Thesis-Alan), who designed
and wrote the original simulator, canvas, and module system, and gave the tool
its name. That repository remains the thesis as submitted and is left
untouched.

This repository is a separate course version. It carries Alan's full commit
history, and continues from it with the changes needed for classroom use.

## Features

- Interactive drag-and-drop canvas for logic modules
- Built-in gates/components:
	- `IN`, `OUT`, `NOT`
	- `AND`, `OR`, `XOR`, then `NAND`, `NOR`, `XNOR` -- the plain ones and
	  then the same three negated (1 to 12 inputs, set per gate in the
	  details panel; two by default)
	- `CLOCK` (adjustable rate: set how many simulation steps it holds each value)
	- `JKLATCH`, `SRLATCH`, `JKFF`, `DLATCH`, `DFF`, `TFF` (latches and
	  flip-flops, ready made)
	- `TRISTATE` (a buffer that can be switched out of the circuit)
	- `7SEG` (4-bit to 7-segment decoder visualization)
- Wire system with port-based connections and movible midpoint
- Multi-tab workspace with tab rename/create/delete
- Create custom modules from the current circuit and reuse them as
  components, drawn as a labelled box with each pin named after the switch
  or lamp it came from
- Undo and redo (`Ctrl+Z` / `Ctrl+Shift+Z`, or the buttons in the control bar)
- The component palette docks against any of the four edges, starting on the left
- The top bar wraps onto more rows on a narrow window
- Components can face north, east, south or west
- Module labels
- Simulation controls:
	- start/pause loop
	- single-step simulation
	- speed control (`0.25x`, `0.5x`, `1x`, `2x`, `4x`)
- Canvas pan/zoom with world bounds and grid snapping
- Import/export circuit data as JSON: the tab being looked at, saved under
  its own name
- Export the circuit as an SVG picture, for a slide or a handout
- An About dialog, behind the ⓘ button in the top bar, naming the tool
  and linking to Alan Ward's original repository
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
	gates.js                   # The plain gates, drawn for however many inputs they have
	orientation.js             # Which way a component faces, and where that puts its ports
	svgExport.js               # The circuit as a standalone picture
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
		About.vue                # Name, credit, and link to the original repository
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
	gatescaling.test.js        # Gates with more than two inputs, and what resizing costs
	orientation.test.js        # Turning a component, and where its label lands
	routing.test.js            # Wire shapes, including feedback loops
	branching.test.js          # Taking a branch off a wire without moving it
	preview.test.js            # The wire shown while drawing is the wire that lands
	undo.test.js               # Taking a change back, and what counts as one change
	exportname.test.js         # The file name a circuit is saved under
	svgexport.test.js          # The circuit as a picture that stands on its own
	custommodule.test.js       # How a component someone built is drawn
	exchange.test.js           # Saving a circuit out and taking it back in
	unknown.test.js            # Unknown signals and how they spread
	persistence.test.js        # Settings survive save and reload
.github/workflows/
	deploy.yml                 # Build and publish to GitHub Pages on a push to main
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

The build is served from the path in `base` in `vite.config.js`, currently
`/LogicLab/`, which has to match the repository name for GitHub Pages to find
the assets.

Nothing under `dist/` is committed. Pushing a build by hand is what used to
break the deployed site: the page asks for `/LogicLab/assets/index-<hash>.js`,
the assets were never in the repository, and GitHub answered with its HTML
404 page, which the browser rejected as the wrong MIME type for a module.

### Deployment

Pushing to `main` publishes the site. `.github/workflows/deploy.yml` installs,
runs the tests, builds, and hands `dist/` to GitHub Pages, which is set to
build from the workflow rather than from a branch. A failing test stops the
deploy. The workflow can also be run by hand from the Actions tab to
republish without a code change.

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

A gate can be given more than two inputs with a third entry:

```js
TERM: ['AND', { 0: 'A', 1: 'B', 2: 'C' }, { inputs: 3 }],
```

`settle()` runs until nothing changes and reports whether the circuit reached a
stable state, which is how a working latch is told apart from an oscillator.

## Gates with More Than Two Inputs

A product term in a sum-of-products circuit needs one AND input per literal,
and the sum needs one OR input per term. Building those out of two-input
gates turns a readable circuit into a tree, so the six plain gates take
between 1 and 12 inputs instead, chosen in the details panel.

How many inputs a gate has belongs to the gate, not to the type. Two AND
gates on the same canvas can have different counts, and the palette always
offers the two-input gate. That means the artwork, the ports and the box
size cannot be read off the registry, because they differ between gates of
the same type: `gates.js` generates them from the count, and everything that
needs a component's geometry goes through `getNodeDefinition()` rather than
reading `TRUTHTABLE` directly.

A gate grows downward from the top of its box. Input 0 stays exactly where
it was and the new inputs appear below it, so the gate does not appear to
jump on the canvas and only its output wire has to follow the change. Wires
are held by port index and their ends are worked out afresh on every redraw,
so the wires already on a gate simply follow its ports wherever they move.

Lowering the count is the one case that loses something. The ports above the
new count stop existing, so the wires into them are cut and a toast says how
many went. Drawing a wire costs a few seconds, and a wire that quietly
survived on a port that no longer exists would be worse.

The gates are drawn rather than stored as fixed artwork, and at two inputs
the generated symbols reproduce the hand-drawn originals exactly. An AND
keeps its nose radius as it grows, gaining a straight right edge rather than
ballooning sideways. An OR's sides are shaped relative to the line between
the back corner and the nose, which is what keeps the silhouette an OR gate
at any height.

## Which Way a Component Faces

Every component is drawn as though it faced east: signals arrive on its left
and leave on its right. A component can be turned to face north, south or
west instead, which is a rotation of that one drawing -- so there is still
one piece of artwork per component, and one set of port positions to keep
right.

A facing changes geometry, never behaviour. Port order is untouched, so
input 0 is still input 0 wherever it has moved to, and because a wire is
held by port index rather than by position, the wires on a component simply
follow its ports round. A quarter turn swaps the box's width and height, and
the component is turned about the middle of that box rather than its corner,
so it spins where it stands instead of swinging a tall gate across the
canvas.

Only the numbers are rotated in `orientation.js` -- the box and the ports,
which the router and the canvas both read and which have to agree. The
artwork itself is left alone and turned by a transform when it is drawn.
The router reads the facing too, so a wire leaves a turned port going the
way that port faces: see **Moving a Wire**.
Text inside a symbol turns with it, so a flip-flop's pin names read sideways
when it faces north or south, and upside down when it faces west.

A label goes on a side with no port on it, out of the way of the wires. The
sides along the way the component faces are tried first, because that is
where a component with one port has its free side: an input facing east has
its port to the east, so its label goes west; an output facing east has its
port to the west, so its label goes east. Behind comes before in front, so
an input is labelled behind itself rather than across the wire leaving it. A
gate has ports both ahead and behind, so for one the choice falls through to
the sides across from the way it faces. A side picked by hand is kept,
unless turning the component has since put a port there.

The label sits against the drawing rather than against the box the drawing
is in. The room either side of a symbol is for its leads, and a label set
against the box ends up a long way from the thing it names -- a lamp's
symbol ends a quarter of the way in from the edge of its box. The drawing
is measured once it has been drawn, and measured again only when it changes
shape.

## Where the Palette Sits

The component palette docks against any of the four edges, and remembers
which one. Along the top or the bottom it is a row; down either side it is a
column, with the categories stacked and the strip of components running
down instead of across.

It starts down the left: beside the work rather than under it, and costing
width, which a window has more of than height. The left rather than the
right, because the right is where the properties panel opens and the two
cannot share it.

Down the left it also stops short of the bottom. The delete corner is
there, and a corner you drop things onto is no use with a palette drawn
over it.

A component's tile is kept as short as its drawing and its name allow,
because every tile's worth of height is a row the strip can show when the
palette stands on a side. A gate is drawn wider than it is tall, so within
a tile it is the width that limits how big the symbol comes out: height
comes off without the symbols getting any smaller. The name below it sits
in a box taller than the letters, because that box is clipped and a name
with a g or a p in it otherwise loses its tail to the edge.

Down a side the components go two abreast. A window is far taller than a
component, so a single file would waste half the width the panel takes up
anyway.

The palette shows as many components as fit and pages through the rest,
which is what makes the four edges cheap: the number that fit is measured
from the space there is, so what changes between a row and a column is
which way it is measured and how many go across. Everything inside -- the
components, their menus, the categories -- is the same either way.

The space is watched rather than measured once. Measured once, it is
measured before the palette has settled into its final size, and the
palette then shows four components in room for eight however large the
window is.

The edge is chosen from a list. It was four arrows laid out as a plus,
which read well -- each arrow sat where the edge it chose was -- but a plus
is three rows tall, and those three rows came out of the strip of
components below it.

Moving it is deliberately not animated. Collapsing shifts it by twenty
pixels, which is not worth a transition, and moving it to another edge is a
jump across the whole window: slid, that is slow to watch and slow to wait
for.

The palette is positioned against the canvas rather than against the whole
window, so docking it to the top puts it below the bar without anything
needing to know how tall the bar is. That matters because the bar is not a
fixed height: on a narrow window it takes a second row, and a third, rather
than squeezing its controls out of reach. The height was briefly a number
written down in one place and tracked from the other, which was one place
too many.

Being inside the canvas, the palette has to be kept out of the way of what
the canvas does with a pointer: dragging it about, and the wheel that
zooms it. Scrolling a palette is not zooming a circuit, and left alone a
wheel turned over the palette did both at once.

## Taking a Change Back

Undo keeps a snapshot of the whole circuit per step rather than an opposite
for every kind of edit. The state is already written out in full on every
change, for `localStorage`, so a snapshot costs nothing that was not being
paid anyway -- and there is no edit it can fail to reverse, which is the way
undo usually goes wrong. Sixty steps are kept.

What a snapshot cannot decide on its own is what counts as one step, and
that is the whole of the design:

- **One operation, one step.** Each function that changes the circuit
  records once, at the end. `markEditTabAsModified` only sets its flag;
  recording is the caller's to do, because two records of one change would
  be two presses to take it back.
- **A gesture is one step.** Dragging a component reports a new position on
  every pointer move, and a hundred of those are one change to the person
  who made them. The canvas says when a gesture begins and ends, and
  everything between is recorded once. Branching a wire is a gesture too:
  the junction, the two halves the wire is cut into, and the branch drawn
  from it are made together and taken back together.
- **Moving the canvas is not a step.** Zooming, panning and switching tabs
  are saved, so the view is where it was left next time, but they are not
  changes to the circuit. Undo would be a poor tool for putting a circuit
  back if half the presses only scrolled the view. For the same reason undo
  leaves the canvas where it is rather than restoring where it was.

A gesture that ends without saying so costs at most one merged step: opening
a gesture closes any that was left open, and so does undo.

## The Circuit as a Picture

A circuit can be saved as an SVG, for a slide, a handout or a worksheet.

The picture is built from the circuit rather than scraped off the canvas,
which is what lets it be made and checked without a browser. It draws the
same things in the same places: the same artwork, the same routes, the same
labels, and the same signals, so a wire carrying nothing is dashed in the
picture as it is on screen. It is trimmed to what is in the circuit rather
than to what the window happened to be showing, so moving the canvas does
not change the file.

What it does not carry is a stylesheet. The art on screen paints itself from
CSS custom properties, which exist only inside the app; a file handed to a
slide or a printer has to stand alone. So every class in the artwork is
swapped for the attributes it stood for, and the result needs nothing but an
SVG reader. The colours are written out in `svgExport.js`; if the ones in
`App.vue` change, that is the other place to change.

It is always drawn light, on white. A picture of a circuit goes somewhere
that is read or printed, where a dark background is wrong and expensive.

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

A wire takes one of three shapes, decided by where its ends are, which way
they face, and what is between them:

- **Direct**: out of the output, across, in to the input. Dragging its
  corner moves the run across, sideways.
- **Around**: out of the output, along a clear channel, and in to the input
  from the front. This is the shape a feedback loop makes, and the shape any
  wire takes when something spans the whole gap. Dragging it moves the
  channel, up and down.
- **Turned**: straight out of a port that faces north or south, which means
  going up or down rather than across. A component turned to face south has
  its front below it, so a wire leaving it runs down the port's own column,
  turns once, and runs across to where it is going -- one vertical, one
  corner, one horizontal. Turned at both ends, it runs down one column,
  steps across, and runs down the other.

That last shape is what makes a column of gates fed from one input tidy: the
wire runs straight down and the branches come off it horizontally. Without
it a wire out of a south facing port set off sideways first, and its
vertical sat a lead away from the port rather than below it.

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

The wire shown under the pointer while one is being drawn is planned the
same way as the wire it becomes, from the same description of the port it
started at. Planned any differently it jumps into a new shape on release,
which reads as the tool changing its mind and makes a wire hard to aim.

Two things it cannot know. What the wire will be dropped on is not settled
until it is, so a gate turned to face south -- whose input is met from above
-- takes that shape on release rather than while the pointer is still
moving. And it routes around the component it was started from but not the
one it is heading for, since that one is not known either. What it does
promise is the part that matters: the wire sets off from its port the way
that port faces.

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

A turn with no length on either side of it is not offered. A wire out of a
turned port begins in that port's own column, so the turn at the end of its
first run sits on top of the port, where a handle would take the press meant
for the port itself.

**Dragging anywhere else branches.** Every straight run of a wire,
horizontal or vertical, starts a new wire from that point, with a
crosshair pointer to say so. The dot that follows the pointer shows where
the branch would begin; it is a sign of what will happen, not a target to
hit.

Branching leaves a junction behind, which is a thing on the canvas like any
other: drag it to move it. Holding shift while dragging a junction starts a
new wire from it instead.

The wire a branch was taken off does not move: both halves are put back on
the shape they were cut from, each taking the part of it that falls inside
its own span. A half that does not reach one of the three runs keeps that
run at its own edge, where it has no length and changes nothing.

Holding the shape takes two more things, because a junction is not a port:

- A junction sits on the wire, not on the grid. Components snap to a
  five-unit grid; snapping a junction too would put it up to half a step
  off the line it was pulled from.
- A wire needs no lead at a junction. A port facing east or west has a
  front to the side -- a wire leaves an output forwards and comes into an
  input from the front -- and a junction has neither, so a wire may leave
  one or meet one at any angle, including straight up or down. Holding one
  back by a lead is what used to leave a step at the branch, and what made
  a half with a junction at one end look as though it had no room and
  double back on itself.

A port on a component turned to face north or south needs no sideways lead
either: its front is above or below it, so its lead is in y.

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

## Saving a Circuit Out and Back In

A saved file holds the tab that was being looked at, and the custom
components that tab actually uses -- including the ones inside those, since
a component built from other components cannot be drawn without them.

It used to hold every tab and every custom component. Loading one circuit
back then brought all of them with it, each as another tab, so a file saved
and reloaded twice left three copies of everything.

Coming back in, a component already present under the same name is
recognised by the circuit inside it, its boundary and its colour -- not by
its artwork, which is drawn from those and redrawn whenever the drawing
changes, and not by the values its gates happened to be holding. Compared
on the whole saved entry, a component imported back after any change to how
components are drawn no longer matched the one already there, and came in
beside it as a second copy.

## The Third State

A tristate buffer passes its input through while it is enabled and drives
nothing at all while it is not. Driving nothing is not driving a zero, and
this simulator already has a word for it: a wire nothing drives carries
nothing known. So the third state needs no fourth value -- it is the
absence of one, which is what unknown already means here.

What that does not model is a bus: two buffers onto one wire, one enabled
and one not. Only one wire may drive an input in this simulator, so there
was never a bus to model.

## A Component You Built

A custom component is drawn the same way as the ready-made ones: a
rectangle with its name across the top and every pin named. That is what a
schematic uses for a component, and a component someone built is a
component. Its own colour is the only thing that sets it apart.

The pin names are the labels on the switches and lamps inside it, so the
box says what its pins are for rather than leaving them to be counted
against the circuit it came from. A pin whose switch was never labelled
falls back to that switch's own name, which is at least what is written
inside the module when it is opened.

The box is as wide as what is written in it and never narrower than a
flip-flop, because a box that cannot hold its own pin names is worse than
a wide one -- and the names are whatever the person who built it chose.

Artwork is saved along with a component, so one built before any of this
would keep its old shape for ever. They are all redrawn from the circuits
inside them when a session loads. Wires are held by port index, so they
follow the pins to wherever the new drawing puts them.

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

1. Drag a module from the component palette onto the canvas. What follows
	 the pointer is the component itself, at the size and in the place it
	 will land, ghosted until it does. The four
	 arrows in the palette put it against whichever edge suits the circuit;
	 where it was left is where it comes back.
2. Connect output ports to input ports by dragging from an output node.
3. Use the controls in the bar along the top to:
	 - start/pause simulation
	 - single-step
	 - adjust speed
	 - zoom in/out
	 - undo and redo
4. Click a module to open details in the right sidebar.
	 - toggle input (for input node)
	 - turn the component to face north, east, south or west
	 - set how many inputs a gate has (for `AND`, `OR`, `NAND`, `NOR`, `XOR`, `XNOR`)
     - edit module (for custom modules)
 	 - delete module
	 - add/edit labels
5. Create or edit custom modules:
	 - `Create Module` builds a reusable module from the current circuit
	 - In edit tabs, use save controls to persist changes back to the module
6. `Ctrl+Z` takes back the last change and `Ctrl+Shift+Z` puts it forward
	 again; the two buttons beside the zoom controls in the top bar do the
	 same.
7. Use tab controls for multi-circuit workflows.
8. The three buttons at the right of the top bar handle files. The first opens a
	 circuit from one, the second saves the circuit as one, and the third
	 saves a picture of it. All are named after the tab, so rename the tab
	 first and the file says what it holds.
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
npm run visual -- --circuit wide     # a sum of products, for gates with many inputs
npm run visual -- --circuit facing   # the same gate pointed four ways
npm run visual -- --zoom 4           # zoom in first, then shoot
npm run visual -- --dark             # dark mode
npm run visual -- --dock left        # the palette down the left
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
controls, branches a junction off it, checks that a wire being drawn is
shown setting off the way its port faces and lands in the shape it was
shown, gives a gate more inputs and wires one of the new ports, takes those
inputs away again and checks the wire went with them, turns a component and
checks its box, symbol, ports and wires all turned together, and deletes
something. Each step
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
