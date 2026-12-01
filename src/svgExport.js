// The circuit as a picture, on its own.
//
// Built from the circuit rather than scraped off the canvas, so it can be
// made and checked without a browser. It draws the same things in the same
// places: the same artwork, the same routes, the same labels.
//
// What it does not carry is a stylesheet. The art on screen paints itself
// from CSS custom properties, which exist only inside the app; a file
// handed to a slide, a document or a printer has to stand alone. So each
// class in the artwork is swapped for the attributes it would have been
// given, and the result needs nothing but an SVG reader.
//
// It is always drawn light. A picture of a circuit goes into a handout or
// onto a slide, where a dark background is wrong and expensive to print.

import {
  TABS,
  TRUTHTABLE,
  exportFileName,
  getActiveSystem,
  getActiveWires,
  getNodeDefinition,
  getNodeFacing,
  getModuleSize,
  nodeArtwork,
  isStateFilled,
  portSignal,
  PORT_CENTER_OFFSET,
  WIRE_PORT_CENTER_OFFSET,
  PORT_DOT_RADIUS,
  PORT_DOT_STROKE,
  defaultLabelSide,
  freeLabelSides,
} from './sim.js';
import { symbolTransform } from './orientation.js';
import { getAllRenderedWires } from './wireRenderer.js';

// --- Paint ----------------------------------------------------------------
//
// The light theme's values, written out. Taken from the custom properties
// in App.vue; if those change, these are the other place to change.

const STROKE = '#37474f';
const STROKE_WIDTH = 2;
const FONT = 'Arial, Helvetica, sans-serif';

const COLOURS = {
  gateFill: '#e3e3e3',
  fillOff: '#e6e6e6',
  fillOn: '#4caf50',
  portFill: '#777777',
  portBorder: '#555555',
  wireOff: '#777777',
  wireOn: '#4caf50',
  wireOnEdge: '#388e3c',
  wireUnknown: '#d97706',
  wirePortFill: '#b0b0b0',
  wirePortStroke: '#666666',
  segBezel: '#909090',
  segBezelEdge: '#aaaaaa',
  segOff: '#404040',
  segOn: '#ff2222',
  labelFill: 'rgba(255, 255, 255, 0.9)',
  labelBorder: '#cccccc',
  labelText: '#444444',
};

/** What each class in the artwork means, once there is no stylesheet. */
const PAINT = {
  'gate-body': {
    fill: COLOURS.gateFill,
    stroke: STROKE,
    'stroke-width': STROKE_WIDTH,
    'stroke-linejoin': 'round',
  },
  'gate-line': {
    fill: 'none',
    stroke: STROKE,
    'stroke-width': STROKE_WIDTH,
    'stroke-linecap': 'round',
  },
  'gate-pin-label': { fill: STROKE, 'font-family': FONT, 'font-weight': 500 },
  'gate-name': { fill: STROKE, 'font-family': FONT, 'font-weight': 600, opacity: 0.8 },
  'gate-overbar': {
    fill: 'none',
    stroke: STROKE,
    'stroke-width': 1.3,
    'stroke-linecap': 'butt',
  },
  'gate-divider': { fill: 'none', stroke: STROKE, 'stroke-width': 1, opacity: 0.4 },
  'seg-bezel': {
    fill: COLOURS.segBezel,
    stroke: COLOURS.segBezelEdge,
    'stroke-width': STROKE_WIDTH,
  },
  seg: { fill: COLOURS.segOff },
  'seg-on': { fill: COLOURS.segOn },
  'wire-port-body': {
    fill: COLOURS.wirePortFill,
    stroke: COLOURS.wirePortStroke,
    'stroke-width': 1.5,
  },
};

function attributes(map) {
  return Object.entries(map)
    .map(([name, value]) => `${name}="${value}"`)
    .join(' ');
}

/**
 * Swap every class in a piece of artwork for the attributes it stood for.
 *
 * Classes are read in order, as a stylesheet would, so `seg seg-on` ends
 * up lit. Anything an element already carries of its own -- a custom
 * module's colour, which is baked in as a style -- still wins, because a
 * style attribute beats a presentation attribute.
 */
function paint(markup, overrides = {}) {
  return markup.replace(/class="([^"]*)"/g, (_, names) => {
    const painted = names
      .trim()
      .split(/\s+/)
      .reduce((all, name) => ({ ...all, ...(PAINT[name] || {}), ...(overrides[name] || {}) }), {});

    return attributes(painted);
  });
}

// --- Pieces ---------------------------------------------------------------

/** Where the whole circuit sits, with room around it. */
function bounds(system, wires, margin) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const include = (x, y) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const node of Object.values(system)) {
    const size = getModuleSize(getNodeDefinition(node));
    include(node.Position.x, node.Position.y);
    include(node.Position.x + size.width, node.Position.y + size.height);
  }

  for (const wire of wires) {
    for (const point of wire.points || []) include(point.x, point.y);
  }

  if (minX === Infinity) return { x: 0, y: 0, width: 1, height: 1 };

  return {
    x: minX - margin,
    y: minY - margin,
    width: maxX - minX + margin * 2,
    height: maxY - minY + margin * 2,
  };
}

function wirePiece(wire) {
  const colour = wire.active ? COLOURS.wireOn : wire.unknown ? COLOURS.wireUnknown : COLOURS.wireOff;
  const dashed = wire.unknown ? ' stroke-dasharray="6 5"' : '';

  return (
    `<path d="${wire.path}" fill="none" stroke="${colour}" stroke-width="3"` +
    ` stroke-linecap="round" stroke-linejoin="round"${dashed}/>`
  );
}

/** The label plate, sized the way the canvas sizes it. */
const LABEL_HEIGHT = 20;
const LABEL_CHAR_WIDTH = 6.7;
const LABEL_PAD_X = 7;
const LABEL_GAP = 4;

function labelPiece(node, definition) {
  const text = String(node.Label || '');
  if (!text) return '';

  const size = getModuleSize(definition);
  const box = {
    width: Math.max(16, text.length * LABEL_CHAR_WIDTH + LABEL_PAD_X * 2),
    height: LABEL_HEIGHT,
  };

  const chosen = node.LabelSide;
  const side = ['top', 'right', 'bottom', 'left'].includes(chosen) && freeLabelSides(definition).includes(chosen)
    ? chosen
    : defaultLabelSide(definition, getNodeFacing(node));

  let x;
  let y;
  switch (side) {
    case 'right': x = size.width + LABEL_GAP; y = (size.height - box.height) / 2; break;
    case 'bottom': x = (size.width - box.width) / 2; y = size.height + LABEL_GAP; break;
    case 'left': x = -LABEL_GAP - box.width; y = (size.height - box.height) / 2; break;
    default: x = (size.width - box.width) / 2; y = LABEL_GAP - box.height;
  }

  return (
    `<g transform="translate(${round(x)}, ${round(y)})">` +
    `<rect x="0" y="0" width="${round(box.width)}" height="${box.height}" rx="4"` +
    ` fill="${COLOURS.labelFill}" stroke="${COLOURS.labelBorder}" stroke-width="1"/>` +
    `<text x="${round(box.width / 2)}" y="${box.height / 2}" text-anchor="middle"` +
    ` dominant-baseline="central" font-family="${FONT}" font-size="12" font-weight="600"` +
    ` fill="${COLOURS.labelText}">${escapeText(text)}</text>` +
    `</g>`
  );
}

/** A connection dot, drawn the colour of whatever it is carrying. */
function portPiece(port, offset, live) {
  const fill = live ? COLOURS.wireOn : COLOURS.portFill;
  const edge = live ? COLOURS.wireOnEdge : COLOURS.portBorder;

  return (
    `<circle cx="${round(port.x + offset)}" cy="${round(port.y + offset)}" r="${PORT_DOT_RADIUS}"` +
    ` fill="${fill}" stroke="${edge}" stroke-width="${PORT_DOT_STROKE}"/>`
  );
}

function round(value) {
  return Number(Number(value).toFixed(2));
}

function escapeText(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function nodePiece(key, node) {
  const definition = getNodeDefinition(node);
  if (!definition) return '';

  const at = `translate(${round(node.Position.x)}, ${round(node.Position.y)})`;

  // A junction is a dot on a wire, with no symbol and no ports of its own.
  if (definition.isWirePort) {
    const centre = WIRE_PORT_CENTER_OFFSET + 3;
    return (
      `<g transform="${at}"><circle cx="${centre}" cy="${centre}" r="${PORT_DOT_RADIUS}"` +
      ` fill="${node.State === 1 ? COLOURS.wireOn : COLOURS.wireOff}"` +
      ` stroke="${COLOURS.wirePortStroke}" stroke-width="${PORT_DOT_STROKE}"/></g>`
    );
  }

  const size = getModuleSize(definition);
  const facing = getNodeFacing(node);

  // The box as the artwork was drawn, before it was turned: a quarter turn
  // swaps the two, and the drawing still has to be laid out its own way.
  const drawn = facing === 'north' || facing === 'south'
    ? { width: size.height, height: size.width }
    : size;

  // A switch, a lamp and a clock are filled to show the signal they carry.
  const overrides = isStateFilled(node)
    ? { 'gate-body': { fill: node.State === 1 ? COLOURS.fillOn : COLOURS.fillOff } }
    : {};

  const art = paint(nodeArtwork(node), overrides).replace(
    '<svg ',
    `<svg width="${drawn.width}" height="${drawn.height}" `
  );

  const turn = symbolTransform(drawn, facing);
  const symbol = turn ? `<g transform="${turn}">${art}</g>` : art;

  const ports = [
    ...(definition.INPUT_PORTS || []).map((port, i) =>
      portPiece(port, PORT_CENTER_OFFSET, portSignal(key, i, 'input') === 1)),
    ...(definition.OUTPUT_PORTS || []).map((port, i) =>
      portPiece(port, PORT_CENTER_OFFSET, portSignal(key, i, 'output') === 1)),
  ].join('');

  return `<g transform="${at}">${symbol}${ports}${labelPiece(node, definition)}</g>`;
}

// --- The picture ----------------------------------------------------------

/**
 * The circuit on the active tab, as a standalone SVG document.
 *
 * Trimmed to what is in it rather than to what the window happens to be
 * showing, so the picture is the circuit and not a view of it.
 */
export function circuitToSvg({ margin = 24 } = {}) {
  const system = getActiveSystem();
  const wires = getAllRenderedWires();

  const box = bounds(system, wires, margin);

  const drawn = [
    ...wires.map(wirePiece),
    ...Object.entries(system).map(([key, node]) => nodePiece(key, node)),
  ].filter(Boolean);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${round(box.width)}" height="${round(box.height)}"`,
    ` viewBox="${round(box.x)} ${round(box.y)} ${round(box.width)} ${round(box.height)}">\n`,
    `  <rect x="${round(box.x)}" y="${round(box.y)}" width="${round(box.width)}"`,
    ` height="${round(box.height)}" fill="#ffffff"/>\n  `,
    drawn.join('\n  '),
    '\n</svg>\n',
  ].join('');
}

/**
 * Hand the picture to the browser as a file.
 *
 * Named after the tab, the same way the circuit's own data is, so a folder
 * of pictures can be told apart.
 */
export function exportSvgFile() {
  const name = exportFileName(TABS.tabs[TABS.activeTabId]?.name, 'svg');

  const blob = new Blob([circuitToSvg()], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
