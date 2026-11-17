<!-- One component placed on the canvas: its symbol, its ports and its label.

     Canvas.vue used to draw every placed component inline, which meant the
     markup for a gate, its ports and its label was tangled up with panning,
     tab handling and wire dragging. A placed component is its own thing, so
     it lives in its own component and reports what the user did to it. -->

<template>
  <!-- A wire port is a bare junction on a wire, so it is drawn as a dot
       rather than a symbol with ports of its own. -->
  <div
    v-if="isWirePort()"
    class="wire-port-module"
    :class="{ 'module-selected': selected }"
    :style="wirePortStyle()"
    @pointerdown.stop="$emit('wire-port-down', nodeKey, $event)"
    @pointerup.stop="$emit('wire-port-up', nodeKey, $event)"
    @click.stop="$emit('select', nodeKey, $event)"
  >
    <div class="wire-port-dot" :class="{ 'wire-port-active': module.State === 1 }"></div>
  </div>

  <div
    v-else
    class="module"
    :class="{
      'module-selected': selected,
      'module-state-filled': isStateFilled(),
      'module-state-on': module.State === 1
    }"
    :style="moduleStyle()"
    @pointerdown="$emit('move-start', nodeKey, $event)"
    @click="$emit('select', nodeKey, $event)"
  >
    <div
      v-if="module.Label"
      class="module-label"
      :class="`module-label-${labelSide()}`"
    >
      {{ module.Label }}
    </div>

    <div class="module-body" v-html="graphic()"></div>

    <div
      v-for="(port, index) in inputPorts()"
      :key="'in-' + index"
      :class="['port', 'input-port', { 'invalid-input-port': isInputPortInvalid(index) }]"
      :style="{ left: port.x + 'px', top: port.y + 'px' }"
      @pointerdown.stop="$emit('input-port-down', nodeKey, index, $event)"
      @pointerup.stop="$emit('wire-drop', nodeKey, index, $event)"
    ></div>

    <div
      v-for="(port, index) in outputPorts()"
      :key="'out-' + index"
      class="port output-port"
      :style="{ left: port.x + 'px', top: port.y + 'px' }"
      @pointerdown.stop="$emit('output-port-down', nodeKey, index, $event)"
    ></div>
  </div>
</template>

<script>
import { TRUTHTABLE, getModuleSize, getWiresToPort } from '../sim.js';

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

export default {
  name: 'CircuitNode',

  props: {
    nodeKey: { type: String, required: true },
    module: { type: Object, required: true },
    /** CANVAS_VIEW, for placing the node on screen. */
    canvasView: { type: Object, required: true },
    /**
     * Bumped by the canvas whenever anything changed.
     *
     * The circuit lives in plain objects that Vue does not track, and both
     * the node and the view arrive as the same objects every time, so there
     * is nothing for Vue to notice. This prop is the signal to look again.
     */
    revision: { type: Number, default: 0 },
    selected: { type: Boolean, default: false },
  },

  emits: [
    'move-start',
    'select',
    'input-port-down',
    'wire-drop',
    'output-port-down',
    'wire-port-down',
    'wire-port-up',
  ],

  methods: {
    /**
     * None of these are computed properties, deliberately.
     *
     * A computed caches until one of its tracked dependencies changes, and
     * nothing here is tracked: the circuit, the registry and the view are
     * plain objects that the engine mutates directly, behind Vue's back. A
     * cached value would simply never be rebuilt. Caching the position this
     * way is what once left components unscaled while the wires zoomed
     * around them.
     */
    definition() {
      return TRUTHTABLE[this.module.Truth] || {};
    },

    isWirePort() {
      return !!this.definition().isWirePort;
    },

    inputPorts() {
      return this.definition().INPUT_PORTS || [];
    },

    outputPorts() {
      return this.definition().OUTPUT_PORTS || [];
    },

    /** Components whose whole body is filled to show their signal. */
    isStateFilled() {
      return ['IN', 'OUT', 'CLOCK'].includes(this.module.Truth);
    },

    labelSide() {
      const side = this.module?.LabelSide;
      return ['top', 'right', 'bottom', 'left'].includes(side) ? side : 'top';
    },

    screenPosition() {
      const { panX, panY, zoom } = this.canvasView;
      return {
        x: (this.module.Position.x + panX) * zoom,
        y: (this.module.Position.y + panY) * zoom,
      };
    },

    moduleStyle() {
      const size = getModuleSize(this.definition());
      return {
        left: this.screenPosition().x + 'px',
        top: this.screenPosition().y + 'px',
        width: size.width + 'px',
        height: size.height + 'px',
        transform: `scale(${this.canvasView.zoom})`,
        transformOrigin: '0 0',
      };
    },

    wirePortStyle() {
      return {
        left: this.screenPosition().x + 'px',
        top: this.screenPosition().y + 'px',
        width: '16px',
        height: '16px',
        transform: `scale(${this.canvasView.zoom})`,
        transformOrigin: '0 0',
      };
    },

    graphic() {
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
.module {
  /* Size comes from getModuleStyle(), which reads MODULE_DEFAULT_SIZE in
     sim.js -- keep it there so the art, the ports and the box agree. */
  position: absolute;
  cursor: move;
  user-select: none;
  transition: transform 0.1s ease, box-shadow 0.2s ease, filter 0.15s ease;
  z-index: 10;
}

/* State-driven fill. Custom properties inherit into the inline SVG, so these
   repaint the art without re-rendering or rewriting any markup. */
.module-state-filled {
  --gate-fill: var(--gate-fill-off);
}

.module-state-filled.module-state-on {
  --gate-fill: var(--gate-fill-on);
}

.module-selected {
  filter: drop-shadow(0 0 6px var(--module-selected-glow));
  z-index: 11;
}

.module-body {
  width: 100%;
  height: 100%;
}

.module-label {
  position: absolute;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
  color: var(--side-title-color, #444);
  background: var(--side-detail-bg, rgba(255, 255, 255, 0.9));
  border: 1px solid var(--side-detail-border, #ccc);
  border-radius: 4px;
  padding: 2px 6px;
  pointer-events: none;
  user-select: none;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
  line-height: 1.3;
}

.module-label-top {
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-bottom: -3px;
}

.module-label-right {
  left: 100%;
  top: 50%;
  transform: translateY(-50%);
  margin-left: 4px;
}

.module-label-bottom {
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-top: 4px;
}

.module-label-left {
  right: 100%;
  top: 50%;
  transform: translateY(-50%);
  margin-right: 4px;
}

.port {
  position: absolute;
  width: 10px;
  height: 10px;
  background: var(--port-fill);
  border-radius: 50%;
  border: 2px solid var(--port-border);
  cursor: pointer;
  transition: all 0.15s ease;
  z-index: 10;
}

.port::before {
  content: '';
  position: absolute;
  inset: -8px;
}

.port:hover {
  background: var(--port-hover);
  transform: scale(1.3);
}

.wire-port-module {
  position: absolute;
  z-index: 6;
  cursor: pointer;
}

.wire-port-module::before {
  content: '';
  position: absolute;
  inset: -8px;
}

.wire-port-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--wire-off);
  border: 2px solid var(--wire-off-border);
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  transition: background 0.15s ease;
}

.wire-port-dot.wire-port-active {
  background: var(--wire-on);
  border-color: var(--wire-on-border);
}

.wire-port-module.module-selected .wire-port-dot {
  box-shadow: 0 0 0 3px var(--select-highlight, #2196f3);
}

.input-port {
  left: -6px;
}

.input-port.invalid-input-port {
  background: var(--port-invalid);
  border-color: var(--port-invalid-border);
}

.input-port.invalid-input-port:hover {
  background: var(--port-invalid-hover);
  border-color: var(--port-invalid-border);
}

.output-port {
  right: -6px;
}
</style>
