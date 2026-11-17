<!-- One component placed on the canvas: its symbol, its ports and its label.

     Drawn in world coordinates, inside the canvas's single transformed
     group, so nothing here knows about panning or zooming. Its position is
     where it sits in the circuit; the canvas decides where that lands on
     screen. -->

<template>
  <!-- A wire port is a bare junction on a wire, so it is drawn as a dot
       rather than a symbol with ports of its own. -->
  <g
    v-if="isWirePort()"
    class="wire-port"
    :class="{ 'is-selected': selected }"
    :transform="placement()"
    @pointerdown.stop="$emit('wire-port-down', nodeKey, $event)"
    @pointerup.stop="$emit('wire-port-up', nodeKey, $event)"
    @click.stop="$emit('select', nodeKey, $event)"
  >
    <circle class="grab-area" :cx="wirePortCentre" :cy="wirePortCentre" r="12" />
    <circle
      class="wire-port-dot"
      :class="{ 'wire-port-active': module.State === 1 }"
      :cx="wirePortCentre"
      :cy="wirePortCentre"
      r="6"
    />
  </g>

  <g
    v-else
    class="circuit-node"
    :class="{
      'is-selected': selected,
      'state-filled': isStateFilled(),
      'state-on': module.State === 1
    }"
    :transform="placement()"
    @pointerdown="$emit('move-start', nodeKey, $event)"
    @click="$emit('select', nodeKey, $event)"
  >
    <!-- The whole box can be grabbed, not just the drawn parts of the
         symbol, so a thin gate is no harder to pick up than a fat one. -->
    <rect class="grab-area" x="0" y="0" :width="size().width" :height="size().height" />

    <g class="node-symbol" v-html="symbolMarkup()"></g>

    <g v-if="module.Label" class="node-label" :transform="labelPlacement()">
      <rect class="node-label-box" x="0" y="0" :width="labelBox().width" :height="labelBox().height" rx="4" />
      <text class="node-label-text" :x="labelBox().width / 2" :y="labelBox().height / 2">{{ module.Label }}</text>
    </g>

    <g
      v-for="(port, index) in inputPorts()"
      :key="'in-' + index"
      class="port"
      :class="{ 'port-invalid': isInputPortInvalid(index) }"
      @pointerdown.stop="$emit('input-port-down', nodeKey, index, $event)"
      @pointerup.stop="$emit('wire-drop', nodeKey, index, $event)"
    >
      <circle class="grab-area" :cx="portCentre(port).x" :cy="portCentre(port).y" r="13" />
      <circle class="port-dot" :cx="portCentre(port).x" :cy="portCentre(port).y" r="6" />
    </g>

    <g
      v-for="(port, index) in outputPorts()"
      :key="'out-' + index"
      class="port"
      @pointerdown.stop="$emit('output-port-down', nodeKey, index, $event)"
      @pointerup.stop="$emit('output-drop', nodeKey, index, $event)"
    >
      <circle class="grab-area" :cx="portCentre(port).x" :cy="portCentre(port).y" r="13" />
      <circle class="port-dot" :cx="portCentre(port).x" :cy="portCentre(port).y" r="6" />
    </g>
  </g>
</template>

<script>
import { TRUTHTABLE, getModuleSize, getWiresToPort, PORT_CENTER_OFFSET } from '../sim.js';

/** The seven segments, in the order 7SEG reports them. */
const SEGMENT_SHAPES = [
  '38,20 43,16 77,16 82,20 77,24 43,24',
  '84,22 89,26 87,50 82,54 77,50 79,26',
  '84,58 89,62 87,86 82,90 77,86 79,62',
  '38,92 43,88 77,88 82,92 77,96 43,96',
  '36,58 41,62 39,86 34,90 29,86 31,62',
  '36,22 41,26 39,50 34,54 29,50 31,26',
  '38,56 43,52 77,52 82,56 77,60 43,60',
];

// Label box: font size, and the padding and rough per-character width used
// to size the plate behind the text. SVG has no text layout, so the width
// is estimated; a few pixels either way only changes how much background
// sits beside the words.
const LABEL_FONT = 12;
const LABEL_PAD_X = 7;
const LABEL_HEIGHT = 20;
const LABEL_CHAR_WIDTH = 6.7;
const LABEL_GAP = 4;

export default {
  name: 'CircuitNode',

  props: {
    nodeKey: { type: String, required: true },
    module: { type: Object, required: true },
    selected: { type: Boolean, default: false },
  },

  emits: [
    'move-start',
    'select',
    'input-port-down',
    'wire-drop',
    'output-port-down',
    'output-drop',
    'wire-port-down',
    'wire-port-up',
  ],

  computed: {
    /** Half a wire port's box, which is where its dot sits. */
    wirePortCentre() {
      return 8;
    },
  },

  methods: {
    /**
     * None of these are computed properties, deliberately.
     *
     * A computed caches until one of its tracked dependencies changes. The
     * registry is a plain object the engine rewrites in place, so a cached
     * lookup into it can go stale without anything noticing.
     */
    definition() {
      return TRUTHTABLE[this.module.Truth] || {};
    },

    isWirePort() {
      return !!this.definition().isWirePort;
    },

    size() {
      return getModuleSize(this.definition());
    },

    inputPorts() {
      return this.definition().INPUT_PORTS || [];
    },

    outputPorts() {
      return this.definition().OUTPUT_PORTS || [];
    },

    /** A port's position records its top-left corner; wires meet its centre. */
    portCentre(port) {
      return {
        x: port.x + PORT_CENTER_OFFSET,
        y: port.y + PORT_CENTER_OFFSET,
      };
    },

    /** Components whose whole body is filled to show their signal. */
    isStateFilled() {
      return ['IN', 'OUT', 'CLOCK'].includes(this.module.Truth);
    },

    /** Where this component sits in the circuit. */
    placement() {
      return `translate(${this.module.Position.x}, ${this.module.Position.y})`;
    },

    labelSide() {
      const side = this.module?.LabelSide;
      return ['top', 'right', 'bottom', 'left'].includes(side) ? side : 'top';
    },

    labelBox() {
      const text = String(this.module.Label || '');
      return {
        width: Math.max(16, text.length * LABEL_CHAR_WIDTH + LABEL_PAD_X * 2),
        height: LABEL_HEIGHT,
      };
    },

    labelPlacement() {
      const { width: w, height: h } = this.size();
      const box = this.labelBox();

      switch (this.labelSide()) {
        case 'right':
          return `translate(${w + LABEL_GAP}, ${(h - box.height) / 2})`;
        case 'bottom':
          return `translate(${(w - box.width) / 2}, ${h + LABEL_GAP})`;
        case 'left':
          return `translate(${-LABEL_GAP - box.width}, ${(h - box.height) / 2})`;
        default:
          return `translate(${(w - box.width) / 2}, ${LABEL_GAP - box.height})`;
      }
    },

    /**
     * The component's symbol, as a nested SVG sized to its box.
     *
     * The artwork's viewBox matches that box -- the geometry contract in
     * sim.js requires it -- so giving the nested SVG the same width and
     * height makes one viewBox unit one unit of the circuit.
     */
    symbolMarkup() {
      const size = this.size();
      const graphic = this.artwork();
      return graphic.replace('<svg ', `<svg width="${size.width}" height="${size.height}" `);
    },

    artwork() {
      // The 7-segment display is the one component whose parts light
      // independently, so its art is built per node rather than taken from
      // the registry. Colours still come from CSS, via .seg and .seg-on.
      if (this.module.Truth === '7SEG') {
        const state = Array.isArray(this.module.State) ? this.module.State : [];
        const segments = SEGMENT_SHAPES.map(
          (points, i) => `<polygon class="seg${state[i] === 1 ? ' seg-on' : ''}" points="${points}"/>`
        ).join('\n            ');

        return `
          <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
            <rect class="seg-bezel" x="10" y="8" width="100" height="104" rx="6"/>
            ${segments}
          </svg>
        `;
      }

      return this.definition().Graphic || '';
    },

    /** Two wires driving one input port is a mistake worth showing. */
    isInputPortInvalid(portIndex) {
      return getWiresToPort(this.nodeKey, portIndex).length > 1;
    },
  },
};
</script>

<style scoped>
.circuit-node {
  cursor: move;
}

/* An invisible shape that takes pointer events, so the gaps inside a
   symbol's box can be clicked and dragged just like the symbol itself. */
.grab-area {
  fill: transparent;
  stroke: none;
}

/* State-driven fill. Custom properties inherit into the nested symbol, so
   these repaint the art without rewriting any markup. */
.state-filled {
  --gate-fill: var(--gate-fill-off);
}

.state-filled.state-on {
  --gate-fill: var(--gate-fill-on);
}

.is-selected {
  filter: drop-shadow(0 0 6px var(--module-selected-glow));
}

.node-label {
  pointer-events: none;
}

.node-label-box {
  fill: var(--side-detail-bg, rgba(255, 255, 255, 0.9));
  stroke: var(--side-detail-border, #ccc);
  stroke-width: 1;
}

.node-label-text {
  fill: var(--side-title-color, #444);
  font-family: Arial, Helvetica, sans-serif;
  font-size: 12px;
  font-weight: 600;
  text-anchor: middle;
  dominant-baseline: central;
}

.port {
  cursor: pointer;
}

.port-dot {
  fill: var(--port-fill);
  stroke: var(--port-border);
  stroke-width: 2;
  transition: fill 0.15s ease;
}

.port:hover .port-dot {
  fill: var(--port-hover);
}

.port-invalid .port-dot {
  fill: var(--port-invalid);
  stroke: var(--port-invalid-border);
}

.port-invalid:hover .port-dot {
  fill: var(--port-invalid-hover);
}

.wire-port {
  cursor: pointer;
}

.wire-port-dot {
  fill: var(--wire-off);
  stroke: var(--wire-off-border);
  stroke-width: 2;
  transition: fill 0.15s ease;
}

.wire-port-dot.wire-port-active {
  fill: var(--wire-on);
  stroke: var(--wire-on-border);
}

.wire-port.is-selected .wire-port-dot {
  stroke: var(--select-highlight, #2196f3);
  stroke-width: 3;
}
</style>
