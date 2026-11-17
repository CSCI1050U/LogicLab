<!-- The corners of a wire, which are the parts of it that can be moved.

     Drawn in a layer above every wire rather than beside its own. Wires lie
     across one another and the strip that makes each easy to grab is wider
     than the wire itself, so a neighbour drawn later would cover a corner
     and quietly take the press.

     Only corners move a wire. Everywhere else along it starts a branch, so
     pressing a wire means one thing and pressing a corner means the other,
     and neither has to be hunted for. -->

<template>
  <g class="wire-corners" :data-wire="wire.wireId">
    <g
      v-for="(corner, index) in wire.corners"
      :key="index"
      class="corner"
      :class="corner.lean === 'nesw' ? 'leans-up' : 'leans-down'"
      :data-moves="corner.moves.join('+')"
      @mouseenter="$emit('hover', wire.wireId, $event)"
      @mousemove="$emit('move', wire.wireId, $event)"
      @mouseleave="$emit('leave', wire.wireId)"
      @pointerdown.stop="$emit('grab', wire.wireId, index, $event)"
    >
      <circle class="corner-reach" :cx="corner.x" :cy="corner.y" :r="reachRadius" />
      <circle
        v-if="active"
        class="corner-mark"
        :cx="corner.x"
        :cy="corner.y"
        :r="markRadius"
        :stroke-width="markStrokeWidth"
      />
    </g>
  </g>
</template>

<script>
export default {
  name: 'WireHandle',

  props: {
    wire: { type: Object, required: true },
    /** The pointer is on this wire, so show its corners. */
    active: { type: Boolean, default: false },
    reachRadius: { type: Number, required: true },
    markRadius: { type: Number, required: true },
    markStrokeWidth: { type: Number, required: true },
  },

  emits: ['hover', 'move', 'leave', 'grab'],
};
</script>

<style scoped>
/*
 * Only the reach takes the pointer. The mark is there to look at, and a
 * decoration that takes the pointer does not look broken: it shows its own
 * cursor and swallows the press, so the drag never starts.
 */
.corner-mark {
  pointer-events: none;
  fill: var(--wire-midpoint-fill);
  stroke: var(--wire-midpoint-stroke);
}

.corner-reach {
  fill: transparent;
  stroke: none;
  pointer-events: fill;
}

/*
 * A diagonal pointer, leaning the way the bend does, so a corner reads as
 * something to move and the straight runs either side read as somewhere to
 * branch from. Which way it actually travels is decided by the wire's
 * shape: a direct wire's corners slide sideways, a channel's up and down.
 */
.corner.leans-down {
  cursor: nwse-resize;
}

.corner.leans-up {
  cursor: nesw-resize;
}
</style>
