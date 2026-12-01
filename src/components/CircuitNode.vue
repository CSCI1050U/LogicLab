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
      :r="dotRadius"
    />
  </g>

  <g
    v-else
    class="circuit-node"
    :data-type="module.Truth"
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

    <g ref="symbol" class="node-symbol" :transform="symbolPlacement()" v-html="symbolMarkup()"></g>

    <g v-if="module.Label" class="node-label" :transform="labelPlacement()">
      <rect class="node-label-box" x="0" y="0" :width="labelBox().width" :height="labelBox().height" rx="4" />
      <text class="node-label-text" :x="labelBox().width / 2" :y="labelBox().height / 2">{{ module.Label }}</text>
    </g>

    <g
      v-for="(port, index) in inputPorts()"
      :key="'in-' + index"
      class="port"
      :class="{ 'port-invalid': incoming(index).crowded, 'port-on': incoming(index).live }"
      @pointerdown.stop="$emit('input-port-down', nodeKey, index, $event)"
      @pointerup.stop="$emit('wire-drop', nodeKey, index, $event)"
    >
      <circle class="grab-area" :cx="portCentre(port).x" :cy="portCentre(port).y" r="13" />
      <circle class="port-dot" :cx="portCentre(port).x" :cy="portCentre(port).y" :r="dotRadius" />
    </g>

    <g
      v-for="(port, index) in outputPorts()"
      :key="'out-' + index"
      class="port"
      :class="{ 'port-on': isOutputLive(index) }"
      @pointerdown.stop="$emit('output-port-down', nodeKey, index, $event)"
      @pointerup.stop="$emit('output-drop', nodeKey, index, $event)"
    >
      <circle class="grab-area" :cx="portCentre(port).x" :cy="portCentre(port).y" r="13" />
      <circle class="port-dot" :cx="portCentre(port).x" :cy="portCentre(port).y" :r="dotRadius" />
    </g>
  </g>
</template>

<script>
import {
  getNodeDefinition,
  getNodeFacing,
  nodeArtwork,
  isStateFilled,
  getModuleSize,
  getWiresToPort,
  normalizeSignal,
  SYSTEM,
  defaultLabelSide,
  freeLabelSides,
  PORT_CENTER_OFFSET,
  PORT_DOT_RADIUS,
} from '../sim.js';
import { symbolTransform, rotateBox } from '../orientation.js';

// Label box: font size, and the padding and rough per-character width used
// to size the plate behind the text. SVG has no text layout, so the width
// is estimated; a few pixels either way only changes how much background
// sits beside the words.
const LABEL_FONT = 12;
const LABEL_PAD_X = 7;
const LABEL_HEIGHT = 20;
const LABEL_CHAR_WIDTH = 6.7;
const LABEL_GAP = 6;

export default {
  name: 'CircuitNode',

  props: {
    nodeKey: { type: String, required: true },
    module: { type: Object, required: true },
    selected: { type: Boolean, default: false },
  },

  data() {
    return {
      // Where the symbol is actually drawn inside its box, once it has
      // been drawn and can be measured. Null until then.
      symbolExtent: null,
    };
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

    /** How big a connection dot is drawn, not where it sits. */
    dotRadius() {
      return PORT_DOT_RADIUS;
    },

    /**
     * What the symbol is drawn from. When this changes the artwork is a
     * different shape, so what was measured of it no longer holds.
     */
    artworkKey() {
      return [
        this.module.Truth,
        getNodeFacing(this.module),
        this.module.InputCount ?? '',
        this.module.Truth === '7SEG' ? String(this.module.State) : '',
      ].join(':');
    },
  },

  watch: {
    artworkKey() {
      this.symbolExtent = null;
      this.$nextTick(() => this.measureSymbol());
    },
  },

  mounted() {
    this.measureSymbol();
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
      // Resolved from the node, not from the registry: a gate's artwork and
      // ports depend on how many inputs it was given.
      return getNodeDefinition(this.module) || {};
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
      return isStateFilled(this.module);
    },

    /** Where this component sits in the circuit. */
    placement() {
      return `translate(${this.module.Position.x}, ${this.module.Position.y})`;
    },

    /**
     * Which side the label sits on.
     *
     * A side the user picked is kept, unless turning the component has
     * since put a port there. Otherwise it follows the way the component
     * faces, which is what puts an input's label behind it rather than
     * across the wire leaving it.
     */
    labelSide() {
      const definition = this.definition();
      const chosen = this.module?.LabelSide;

      if (['top', 'right', 'bottom', 'left'].includes(chosen)) {
        if (freeLabelSides(definition).includes(chosen)) return chosen;
      }

      return defaultLabelSide(definition, getNodeFacing(this.module));
    },

    labelBox() {
      const text = String(this.module.Label || '');
      return {
        width: Math.max(16, text.length * LABEL_CHAR_WIDTH + LABEL_PAD_X * 2),
        height: LABEL_HEIGHT,
      };
    },

    /**
     * Measure where the symbol is actually drawn inside its box.
     *
     * A component's box is wider than the symbol in it -- the room either
     * side is for the leads and their ports -- so a label set against the
     * box sits a long way from the thing it names. Measured, it can sit
     * against the drawing instead.
     *
     * getBBox reports the group's contents in the group's own coordinates,
     * before the group's own turn is applied, so the result is turned here
     * to read in the box the component now occupies.
     */
    measureSymbol() {
      const group = this.$refs.symbol;
      if (!group || typeof group.getBBox !== 'function') return;

      try {
        const drawn = group.getBBox();
        if (!(drawn.width > 0) || !(drawn.height > 0)) return;

        const facing = getNodeFacing(this.module);
        const size = this.size();
        const asDrawn = (facing === 'north' || facing === 'south')
          ? { width: size.height, height: size.width }
          : size;

        this.symbolExtent = rotateBox(drawn, asDrawn, facing);
      } catch {
        // Not laid out yet, or no layout engine at all. The box will do.
      }
    },

    /** The part of the box a label should sit against. */
    labelAnchor() {
      const { width, height } = this.size();
      return this.symbolExtent || { x: 0, y: 0, width, height };
    },

    labelPlacement() {
      const { width: w, height: h } = this.size();
      const drawn = this.labelAnchor();
      const box = this.labelBox();

      // Across the middle of the box, not of the drawing: a symbol whose
      // ink is lopsided still reads as centred on its own leads.
      const middleY = (h - box.height) / 2;
      const middleX = (w - box.width) / 2;

      switch (this.labelSide()) {
        case 'right':
          return `translate(${drawn.x + drawn.width + LABEL_GAP}, ${middleY})`;
        case 'bottom':
          return `translate(${middleX}, ${drawn.y + drawn.height + LABEL_GAP})`;
        case 'left':
          return `translate(${drawn.x - LABEL_GAP - box.width}, ${middleY})`;
        default:
          return `translate(${middleX}, ${drawn.y - LABEL_GAP - box.height})`;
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
      const facing = getNodeFacing(this.module);
      const size = this.size();
      // As drawn, before the turn: a quarter turn swaps the box, and the
      // artwork still has to be laid out the way its viewBox describes it.
      const drawn = (facing === 'north' || facing === 'south')
        ? { width: size.height, height: size.width }
        : size;

      const graphic = this.artwork();
      return graphic.replace('<svg ', `<svg width="${drawn.width}" height="${drawn.height}" `);
    },

    /**
     * The quarter turn that points the symbol the right way.
     *
     * Applied here rather than baked into the artwork, so there is still
     * one drawing per component however it is turned. It is given the box
     * as the symbol was drawn, not as it now stands, because a quarter
     * turn swaps the two.
     */
    symbolPlacement() {
      const facing = getNodeFacing(this.module);
      const size = this.size();
      const drawn = (facing === 'north' || facing === 'south')
        ? { width: size.height, height: size.width }
        : size;

      return symbolTransform(drawn, facing);
    },

    artwork() {
      return nodeArtwork(this.module);
    },

    /**
     * What is arriving at one input port.
     *
     * Both answers come from one look at the wires, because the canvas
     * asks for them on every redraw, for every port of every component.
     *
     * `live` is what the wire into this port is carrying, which is the
     * value the wire itself is drawn with -- so the dot at the end of a
     * live wire is live too, rather than staying grey against it.
     * `crowded` is two wires driving one input, a mistake worth showing.
     */
    incoming(portIndex) {
      const wires = getWiresToPort(this.nodeKey, portIndex);
      if (wires.length === 0) return { live: false, crowded: false };

      const source = SYSTEM[wires[0].source.moduleKey];
      const state = source?.State;
      const value = Array.isArray(state) ? state[wires[0].source.portIndex ?? 0] : state;

      return { live: normalizeSignal(value) === 1, crowded: wires.length > 1 };
    },

    /** What this component is driving out of one of its output ports. */
    isOutputLive(portIndex) {
      const state = this.module.State;
      const value = Array.isArray(state) ? state[portIndex] : state;
      return normalizeSignal(value) === 1;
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
  stroke-width: 1.5;
  transition: fill 0.15s ease;
}

/* A port carrying a one, drawn the colour its wire is drawn, so the dots
   along a live path read as part of it rather than as grey beads on it. */
.port-on .port-dot {
  fill: var(--wire-on);
  stroke: var(--wire-on-border);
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
  stroke-width: 1.5;
  transition: fill 0.15s ease;
}

.wire-port-dot.wire-port-active {
  fill: var(--wire-on);
  stroke: var(--wire-on-border);
}

.wire-port.is-selected .wire-port-dot {
  stroke: var(--select-highlight, #2196f3);
  stroke-width: 2;
}
</style>
