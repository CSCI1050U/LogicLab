<!-- One wire: the line itself, an invisible strip to make it easy to grab,
     and the two controls that appear while the pointer is on it.

     The midpoint control drags the wire's corner sideways. The branch dot
     follows the pointer along the wire, and dragging from it starts a new
     wire from that point. -->

<template>
  <g class="wire-group">
    <path
      :d="wire.path"
      :class="['wire-path', { 'wire-path-active': wire.active, 'wire-path-unknown': wire.unknown }]"
      :stroke-width="strokeWidth"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
    />

    <!-- A wire drawn thin is hard to hit, so the pointer gets a wider strip
         of nothing to aim at. Dragging anywhere along it starts a new wire
         from that point. The dot below shows where that would be; hitting
         the dot is not required, which is what made branching fiddly. -->
    <path
      class="wire-reach"
      :d="wire.path"
      stroke="transparent"
      :stroke-width="hitStrokeWidth"
      fill="none"
      :style="{ 'pointer-events': 'stroke' }"
      @mouseenter="$emit('hover', wire.wireId, $event)"
      @mousemove="$emit('move', wire.wireId, $event)"
      @mouseleave="$emit('leave', wire.wireId)"
      @pointerdown.stop="$emit('branch-down', wire.wireId, null, $event)"
    />

    <!-- Keeps the pointer within the midpoint control while reaching for it. -->
    <circle
      v-if="active"
      :cx="wire.midX"
      :cy="wire.midY"
      :r="hitRadius"
      fill="transparent"
      class="midpoint-hit-area"
      @mouseenter="$emit('hover', wire.wireId, $event)"
      @mousemove="$emit('move', wire.wireId, $event)"
      @mouseleave="$emit('leave', wire.wireId)"
      @pointerdown.stop="$emit('midpoint-down', wire.wireId, $event)"
    />

    <circle
      v-if="midpointHovered"
      :cx="wire.midX"
      :cy="wire.midY"
      :r="controlRadius"
      :stroke-width="controlStrokeWidth"
      class="midpoint-control"
      @mouseenter="$emit('hover', wire.wireId, $event)"
      @mousemove="$emit('move', wire.wireId, $event)"
      @mouseleave="$emit('leave', wire.wireId)"
      @pointerdown.stop="$emit('midpoint-down', wire.wireId, $event)"
    />

    <!-- A target around the dot, the way ports have one. -->
    <circle
      v-if="wire.cursorDot"
      :cx="wire.cursorDot.x"
      :cy="wire.cursorDot.y"
      :r="dotRadius * 2.6"
      class="branch-reach"
      @mouseenter="$emit('hover', wire.wireId, $event)"
      @mousemove="$emit('move', wire.wireId, $event)"
      @pointerdown.stop="$emit('branch-down', wire.wireId, wire.cursorDot.t, $event)"
    />

    <circle
      v-if="wire.cursorDot"
      :cx="wire.cursorDot.x"
      :cy="wire.cursorDot.y"
      :r="dotRadius"
      :stroke-width="dotRadius / 5"
      class="branch-dot"
      @mouseenter="$emit('hover', wire.wireId, $event)"
      @mousemove="$emit('move', wire.wireId, $event)"
      @mouseleave="$emit('leave', wire.wireId)"
      @pointerdown.stop="$emit('branch-down', wire.wireId, wire.cursorDot.t, $event)"
    />
  </g>
</template>

<script>
export default {
  name: 'CircuitWire',

  props: {
    /** A rendered wire from wireRenderer: path, midpoint, state, cursor dot. */
    wire: { type: Object, required: true },
    /** The pointer is on this wire, or its midpoint is being dragged. */
    active: { type: Boolean, default: false },
    /** The pointer is close enough to the midpoint to show its control. */
    midpointHovered: { type: Boolean, default: false },
    strokeWidth: { type: Number, required: true },
    hitStrokeWidth: { type: Number, required: true },
    controlRadius: { type: Number, required: true },
    controlStrokeWidth: { type: Number, required: true },
    /** Kept at a constant size on screen, so they stay easy to aim at. */
    hitRadius: { type: Number, default: 14 },
    dotRadius: { type: Number, default: 5 },
  },

  emits: ['hover', 'move', 'leave', 'midpoint-down', 'branch-down'],
};
</script>

<style scoped>
.wire-group {
  pointer-events: none;
}

/* Wire colour is logic state. */
.wire-path {
  stroke: var(--wire-off);
}

.wire-path.wire-path-active {
  stroke: var(--wire-on);
}

/* Nothing is driving this wire yet. Dashed as well as coloured, so it still
   reads as different without relying on telling the colours apart. */
.wire-path.wire-path-unknown {
  stroke: var(--wire-unknown);
  stroke-dasharray: 6 5;
}

.midpoint-control {
  fill: var(--wire-midpoint-fill);
  stroke: var(--wire-midpoint-stroke);
}

.branch-dot {
  fill: var(--wire-branch-fill);
  stroke: var(--wire-branch-stroke);
}

.wire-group path {
  pointer-events: stroke;
}

.midpoint-control {
  cursor: pointer;
  transition: all 0.15s ease;
  pointer-events: auto;
}

.midpoint-hit-area {
  pointer-events: auto;
  cursor: ew-resize;
}

.branch-reach {
  fill: transparent;
  stroke: none;
  pointer-events: auto;
  cursor: crosshair;
}

.wire-reach {
  cursor: crosshair;
}

.midpoint-control:hover {
  cursor: pointer;
}

.branch-dot {
  cursor: crosshair;
  transition: all 0.1s ease;
  pointer-events: auto;
  opacity: 0.7;
}

.branch-dot:hover {
  r: 7;
  opacity: 1;
  cursor: crosshair;
}
</style>
