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
function planAround(start, end, obstacles) {
  const outX = start.x + PORT_LEAD;
  const inX = end.x - PORT_LEAD;

  const candidates = [(start.y + end.y) / 2];
  for (const rect of obstacles) {
    candidates.push(rect.y - OBSTACLE_MARGIN);
    candidates.push(rect.y + rect.height + OBSTACLE_MARGIN);
  }

  const preferred = (start.y + end.y) / 2;

  let best = null;
  for (const candidate of ranked(candidates, preferred)) {
    const points = [
      { x: start.x, y: start.y },
      { x: outX, y: start.y },
      { x: outX, y: candidate },
      { x: inX, y: candidate },
      { x: inX, y: end.y },
      { x: end.x, y: end.y },
    ];

    const score = countCollisions(points, obstacles);
    if (best === null || score < best.score) {
      best = { points, score, channelY: candidate };
      if (score === 0) break;
    }
  }

  return {
    points: best.points,
    midX: (outX + inX) / 2,
    midY: best.channelY,
  };
}

/**
 * A wire with room to run forwards: out, across, in.
 *
 * The vertical run is placed in whichever channel clears the most
 * components, preferring one near the halfway point so wires stay tidy and
 * predictable.
 */
function planForward(start, end, obstacles, preferredMidX) {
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
    const points = [
      { x: start.x, y: start.y },
      { x: midX, y: start.y },
      { x: midX, y: end.y },
      { x: end.x, y: end.y },
    ];

    const score = countCollisions(points, obstacles);
    if (best === null || score < best.score) {
      best = { points, score, midX };
      if (score === 0) break;
    }
  }

  if (best.score === 0) {
    return { points: best.points, midX: best.midX, midY: (start.y + end.y) / 2 };
  }

  // Something spans the whole gap, so no vertical run between the two ports
  // can clear it. Go over or under instead, and keep whichever is tidier.
  const around = planAround(start, end, obstacles);
  if (countCollisions(around.points, obstacles) < best.score) return around;

  return { points: best.points, midX: best.midX, midY: (start.y + end.y) / 2 };
}

/**
 * Plan a wire's shape.
 *
 * `midXOffset` is the user dragging the wire's corner sideways. Once they
 * have placed it, their choice is kept and nothing is routed around them:
 * a wire that moved on its own after being positioned by hand would be
 * worse than one that runs somewhere awkward.
 */
export function planRoute(start, end, { obstacles = [], midXOffset = 0 } = {}) {
  const halfway = (start.x + end.x) / 2;
  const hasRoom = end.x - start.x >= PORT_LEAD * 2;

  if (midXOffset) {
    const midX = hasRoom
      ? clamp(halfway + midXOffset, start.x + PORT_LEAD, end.x - PORT_LEAD)
      : halfway + midXOffset;

    return {
      points: [
        { x: start.x, y: start.y },
        { x: midX, y: start.y },
        { x: midX, y: end.y },
        { x: end.x, y: end.y },
      ],
      midX,
      midY: (start.y + end.y) / 2,
      placedByHand: true,
    };
  }

  const route = hasRoom
    ? planForward(start, end, obstacles, halfway)
    : planAround(start, end, obstacles);

  return { ...route, placedByHand: false };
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
