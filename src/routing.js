// Working out the shape of a wire.
//
// Every wire used to be the same three segments: out from the source, one
// vertical run at the halfway point, in to the target. That shape cannot get
// out of its own way. It runs the vertical straight through whatever happens
// to sit between the two ports, and when the target is to the left of the
// source -- which is what every feedback loop looks like, so every latch a
// student builds -- it leaves the output port heading backwards across the
// gate it came from.
//
// A route is planned here instead, in world coordinates, so it does not
// change as the canvas is panned or zoomed. Nothing in this file knows about
// the registry, the canvas or the DOM, so the shapes can be tested directly.

/** How far a wire runs straight out of a port before it may turn. */
export const PORT_LEAD = 12;

/** Clearance kept between a wire and a component it is routing around. */
export const OBSTACLE_MARGIN = 10;

/**
 * How far out of level two ports can be while the wire between them is
 * still drawn as one straight run.
 *
 * Routed as a corner, a drop of a few units becomes a short vertical with a
 * rounded turn at each end: a visible kink in a line that ought to read as
 * straight, which looks like a defect in the circuit rather than a feature
 * of it. Drawn as a single run, the same few units are imperceptible.
 *
 * Six, because components snap to a five-unit grid. Two ports that are a
 * grid step out of line are the near miss worth catching -- a student lines
 * two gates up by eye, lands one step off, and gets a kink. A drop of ten
 * or more is a real difference and keeps its corner.
 */
export const STRAIGHT_TOLERANCE = 6;

/**
 * How far apart two wires are kept when they would otherwise run along the
 * same channel. Two wires drawn on top of each other read as one wire, and
 * a latch is two wires doubling back through the same gap.
 */
export const CHANNEL_SPACING = 14;

/** Does an axis-aligned segment pass through a rectangle? */
export function segmentHitsRect(ax, ay, bx, by, rect) {
  const loX = Math.min(ax, bx);
  const hiX = Math.max(ax, bx);
  const loY = Math.min(ay, by);
  const hiY = Math.max(ay, by);

  return loX <= rect.x + rect.width
    && hiX >= rect.x
    && loY <= rect.y + rect.height
    && hiY >= rect.y;
}

/** Shortest distance from a point to a straight segment. */
export function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) return Math.hypot(px - x1, py - y1);

  let t = ((px - x1) * dx + (py - y1) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));

  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** How many obstacles a run of points passes through. */
export function countCollisions(points, obstacles) {
  let hits = 0;
  for (let i = 1; i < points.length; i++) {
    for (const rect of obstacles) {
      if (segmentHitsRect(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y, rect)) {
        hits++;
      }
    }
  }
  return hits;
}

function clamp(value, low, high) {
  if (low > high) return (low + high) / 2;
  return Math.max(low, Math.min(high, value));
}

/**
 * A run with its ends given back.
 *
 * The middle of a run is for repositioning the wire; its ends are left for
 * branching, so both gestures have somewhere to live. On a wire that goes
 * around, the run is most of the wire's length, and claiming all of it
 * would leave almost nowhere to branch from. Short runs keep most of
 * themselves, since there is little to give.
 */
function trimmed(from, to) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const margin = OBSTACLE_MARGIN * 2;

  // Only worth splitting a run that has enough length for both gestures.
  // A short run is left whole: trimming a ten unit drop would leave a few
  // units to aim at, and there is no room beside it to branch from anyway.
  if (length < margin * 3) return { x1: from.x, y1: from.y, x2: to.x, y2: to.y };

  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;

  return {
    x1: from.x + ux * margin,
    y1: from.y + uy * margin,
    x2: to.x - ux * margin,
    y2: to.y - uy * margin,
  };
}

/**
 * The part of a route the user can take hold of.
 *
 * It is the run that moves: the vertical between the two ports on a direct
 * wire, the long horizontal on one that goes around. Offering the whole run
 * rather than a point at its middle is the difference between grabbing a
 * corner and hunting for one.
 */
function handleFor(points, axis) {
  if (axis === 'y') return trimmed(points[2], points[3]);
  if (points.length >= 4) return trimmed(points[1], points[2]);

  // A wire drawn as one straight run has no corner yet. Its middle third
  // can still be dragged, which gives it one.
  const [a, b] = points;
  return {
    x1: a.x + (b.x - a.x) / 3,
    y1: a.y + (b.y - a.y) / 3,
    x2: a.x + ((b.x - a.x) * 2) / 3,
    y2: a.y + ((b.y - a.y) * 2) / 3,
  };
}

/** Out of the source, across, and in to the target. */
function directPoints(start, end, midX) {
  return [
    { x: start.x, y: start.y },
    { x: midX, y: start.y },
    { x: midX, y: end.y },
    { x: end.x, y: end.y },
  ];
}

/** Out of the source, along a clear channel, and in to the target. */
function aroundPoints(start, end, channelY) {
  const outX = start.x + PORT_LEAD;
  const inX = end.x - PORT_LEAD;

  return [
    { x: start.x, y: start.y },
    { x: outX, y: start.y },
    { x: outX, y: channelY },
    { x: inX, y: channelY },
    { x: inX, y: end.y },
    { x: end.x, y: end.y },
  ];
}

/** Distinct candidates, nearest the preferred value first. */
function ranked(candidates, preferred) {
  return [...new Set(candidates.map((v) => Math.round(v)))]
    .sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred));
}

/**
 * A wire that goes around rather than between.
 *
 * It leaves the output port forwards, finds a clear horizontal channel above
 * or below whatever is in the way, runs along it, and comes into the input
 * port from the front. This is how a feedback loop has to be drawn, and it
 * is also the fallback when something sits across the whole gap between two
 * ports, where no single vertical run can get past.
 */
function planAround(start, end, obstacles, taken = []) {
  const outX = start.x + PORT_LEAD;
  const inX = end.x - PORT_LEAD;

  const preferred = (start.y + end.y) / 2;
  const candidates = [preferred];

  for (const rect of obstacles) {
    candidates.push(rect.y - OBSTACLE_MARGIN);
    candidates.push(rect.y + rect.height + OBSTACLE_MARGIN);
  }

  // Somewhere to go when the obvious channel is already in use.
  for (const y of taken) {
    candidates.push(y - CHANNEL_SPACING);
    candidates.push(y + CHANNEL_SPACING);
  }

  const crowding = (y) => taken.filter((other) => Math.abs(other - y) < CHANNEL_SPACING).length;

  let best = null;
  for (const candidate of ranked(candidates, preferred)) {
    const points = aroundPoints(start, end, candidate);
    // Passing through a component is much worse than sharing a channel, so
    // clearing the way wins over staying tidy.
    const score = countCollisions(points, obstacles) * 10 + crowding(candidate);
    if (best === null || score < best.score) {
      best = { points, score, channelY: candidate };
      if (score === 0) break;
    }
  }

  return {
    points: best.points,
    midX: (outX + inX) / 2,
    midY: best.channelY,
    // The long run across is what there is to move, so this shape is
    // adjusted up and down.
    axis: 'y',
    handle: handleFor(best.points, 'y'),
  };
}

/**
 * A wire with room to run forwards: out, across, in.
 *
 * The vertical run is placed in whichever channel clears the most
 * components, preferring one near the halfway point so wires stay tidy and
 * predictable.
 */
function planForward(start, end, obstacles, preferredMidX, takenChannels = []) {
  const lowX = start.x + PORT_LEAD;
  const highX = end.x - PORT_LEAD;

  const candidates = [preferredMidX];
  for (const rect of obstacles) {
    candidates.push(rect.x - OBSTACLE_MARGIN);
    candidates.push(rect.x + rect.width + OBSTACLE_MARGIN);
  }

  let best = null;
  for (const candidate of ranked(candidates, preferredMidX)) {
    const midX = clamp(candidate, lowX, highX);
    const points = directPoints(start, end, midX);

    const score = countCollisions(points, obstacles);
    if (best === null || score < best.score) {
      best = { points, score, midX };
      if (score === 0) break;
    }
  }

  // The vertical run between the two ports is what there is to move, so
  // this shape is adjusted sideways.
  const direct = {
    points: best.points,
    midX: best.midX,
    midY: (start.y + end.y) / 2,
    axis: 'x',
    handle: handleFor(best.points, 'x'),
  };
  if (best.score === 0) return direct;

  // Something spans the whole gap, so no vertical run between the two ports
  // can clear it. Go over or under instead, and keep whichever is tidier.
  const around = planAround(start, end, obstacles, takenChannels);
  if (countCollisions(around.points, obstacles) < best.score) return around;

  return direct;
}

/**
 * Plan a wire's shape.
 *
 * Two shapes, and each has exactly one thing about it the user can move:
 *
 *   direct  out, across, in -- the run across is moved sideways
 *   around  out, along a channel, in -- the channel is moved up and down
 *
 * Which shape applies is decided by the geometry, not by the user, so a
 * wire that has to double back is adjusted up and down and a wire with room
 * ahead of it is adjusted sideways. The route says which axis it is, and
 * the canvas drags it that way. A wire is no harder to place because of the
 * direction it happens to run.
 *
 * An offset belonging to the other shape is ignored. A wire positioned by
 * hand while it ran forwards says nothing about where it should sit once a
 * component has moved and it now doubles back, and obeying the old number
 * would fling it somewhere arbitrary.
 */
export function planRoute(start, end, { obstacles = [], midXOffset = 0, channelOffset = 0, takenChannels = [] } = {}) {
  const hasRoom = end.x - start.x >= PORT_LEAD * 2;

  // Near enough to level to draw as one run. Recomputed from where the
  // ports actually are, so moving a component far enough out of line turns
  // the corner back again on its own.
  if (hasRoom && !midXOffset && Math.abs(end.y - start.y) <= STRAIGHT_TOLERANCE) {
    return {
      points: [{ x: start.x, y: start.y }, { x: end.x, y: end.y }],
      midX: (start.x + end.x) / 2,
      midY: (start.y + end.y) / 2,
      axis: 'x',
      handle: handleFor([{ x: start.x, y: start.y }, { x: end.x, y: end.y }], 'x'),
      straight: true,
      placedByHand: false,
    };
  }

  // A wire running forwards that the user has placed stays exactly where
  // they put it, obstacles and all. Moving it back would be worse than
  // leaving it somewhere awkward.
  if (hasRoom && midXOffset) {
    const halfway = (start.x + end.x) / 2;
    const midX = clamp(halfway + midXOffset, start.x + PORT_LEAD, end.x - PORT_LEAD);
    return {
      points: directPoints(start, end, midX),
      midX,
      midY: (start.y + end.y) / 2,
      axis: 'x',
      handle: handleFor(directPoints(start, end, midX), 'x'),
      placedByHand: true,
    };
  }

  const auto = hasRoom
    ? planForward(start, end, obstacles, (start.x + end.x) / 2, takenChannels)
    : planAround(start, end, obstacles, takenChannels);

  // A wire going around is placed by moving its channel. This applies to
  // any wire that ends up that shape, including one with room ahead of it
  // that had to go over or under something, which is otherwise left with a
  // control that does nothing.
  if (auto.axis === 'y' && channelOffset) {
    const channelY = (start.y + end.y) / 2 + channelOffset;
    const outX = start.x + PORT_LEAD;
    const inX = end.x - PORT_LEAD;

    return {
      points: aroundPoints(start, end, channelY),
      midX: (outX + inX) / 2,
      midY: channelY,
      axis: 'y',
      handle: handleFor(aroundPoints(start, end, channelY), 'y'),
      placedByHand: true,
    };
  }

  return { ...auto, placedByHand: false };
}

/**
 * Turn a run of points into an SVG path with rounded corners.
 *
 * `radius` is in the same units as the points.
 */
export function pathFromPoints(points, radius = 10) {
  if (points.length < 2) return '';

  const parts = [`M ${points[0].x} ${points[0].y}`];

  for (let i = 1; i < points.length - 1; i++) {
    const previous = points[i - 1];
    const corner = points[i];
    const next = points[i + 1];

    const inLength = Math.hypot(corner.x - previous.x, corner.y - previous.y);
    const outLength = Math.hypot(next.x - corner.x, next.y - corner.y);
    const r = Math.min(radius, inLength / 2, outLength / 2);

    if (r <= 0.5) {
      parts.push(`L ${corner.x} ${corner.y}`);
      continue;
    }

    const inX = corner.x - Math.sign(corner.x - previous.x) * r;
    const inY = corner.y - Math.sign(corner.y - previous.y) * r;
    const outX = corner.x + Math.sign(next.x - corner.x) * r;
    const outY = corner.y + Math.sign(next.y - corner.y) * r;

    parts.push(`L ${inX} ${inY}`);
    parts.push(`Q ${corner.x} ${corner.y} ${outX} ${outY}`);
  }

  const last = points[points.length - 1];
  parts.push(`L ${last.x} ${last.y}`);

  return parts.join(' ');
}

/** Total length of a run of points, for positioning things along a wire. */
export function totalLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

/** The point a fraction `t` of the way along a run of points. */
export function pointAt(points, t) {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return { ...points[0] };

  const total = totalLength(points);
  if (total === 0) return { ...points[0] };

  let remaining = t * total;
  for (let i = 1; i < points.length; i++) {
    const length = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (remaining <= length) {
      const fraction = length === 0 ? 0 : remaining / length;
      return {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * fraction,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * fraction,
      };
    }
    remaining -= length;
  }

  return { ...points[points.length - 1] };
}
