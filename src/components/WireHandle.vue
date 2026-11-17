<!-- The part of a wire that repositions it.

     Drawn in a layer above every wire rather than beside its own. Wires lie
     across one another and the strip that makes each easy to grab is wider
     than the wire itself, so a neighbour drawn later would cover this
     wire's handle and quietly take the press: the pointer would show a
     crosshair over a corner, and dragging would branch instead of move. -->

<template>
  <g class="wire-handle" :data-wire="wire.wireId">
    <!-- Shows which run moves, once the pointer is on the wire. -->
    <path
      v-if="active"
      class="corner-hint"
      :d="path"
      :stroke-width="controlRadius * 1.5"
      fill="none"
      stroke-linecap="round"
    />

    <path
      class="corner-reach"
      :class="wire.axis === 'y' ? 'moves-vertically' : 'moves-horizontally'"
      :d="path"
      stroke="transparent"
      :stroke-width="reachWidth"
      fill="none"
      @mouseenter="$emit('hover', wire.wireId, $event)"
      @mousemove="$emit('move', wire.wireId, $event)"
      @mouseleave="$emit('leave', wire.wireId)"
      @pointerdown.stop="$emit('grab', wire.wireId, $event)"
    />

    <circle
      v-if="midpointHovered"
      :cx="wire.midX"
      :cy="wire.midY"
      :r="controlRadius"
      :stroke-width="controlStrokeWidth"
      class="midpoint-control"
    />
  </g>
</template>

<script>
export default {
  name: 'WireHandle',

  props: {
    wire: { type: Object, required: true },
    active: { type: Boolean, default: false },
    midpointHovered: { type: Boolean, default: false },
    controlRadius: { type: Number, required: true },
    controlStrokeWidth: { type: Number, required: true },
    reachWidth: { type: Number, required: true },
  },

  emits: ['hover', 'move', 'leave', 'grab'],

  computed: {
    path() {
      const h = this.wire.handle;
      return `M ${h.x1} ${h.y1} L ${h.x2} ${h.y2}`;
    },
  },
};
</script>

<style scoped>
/* Only the reach takes the pointer. The rest is there to look at, and a
   decoration that takes the pointer does not look broken -- it shows its
   own cursor and swallows the press, so the drag never starts. */
.corner-hint,
.midpoint-control {
  pointer-events: none;
}

.corner-reach {
  pointer-events: stroke;
}

/* The pointer says which way this run can be moved, so it is clear before
   taking hold of it that this is a reshape and not a branch. */
.corner-reach.moves-horizontally {
  cursor: ew-resize;
}

.corner-reach.moves-vertically {
  cursor: ns-resize;
}

.corner-hint {
  stroke: var(--wire-midpoint-fill);
  opacity: 0.28;
}

.midpoint-control {
  fill: var(--wire-midpoint-fill);
  stroke: var(--wire-midpoint-stroke);
  transition: all 0.15s ease;
}
</style>
