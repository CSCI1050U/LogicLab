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
 *
 * Enough to tell two wires apart and no more. They are drawn two units
 * wide, so this is a clear gap either side.
 */
export const CHANNEL_SPACING = 7;

/**
 * How far a wire has to run straight out of each of its ends, sideways.
 *
 * A port facing east or west has a front to the side: a wire leaves an
 * output forwards and comes into an input from the front, so it keeps a
 * lead there.
 *
 * Two ends need none. A junction is a dot sitting on a wire, with no front
 * and no back, so a wire may leave one at any angle. And a port on a
 * component turned to face north or south has its front above or below it,
 * so the wire leaves going up or down -- its lead is in y, and holding it
 * away sideways as well would put a step in a line that should run
 * straight out of the port.
 */
function leadsFor(freeStart, freeEnd) {
  return { out: freeStart ? 0 : PORT_LEAD, in: freeEnd ? 0 : PORT_LEAD };
}

const PORT_LEADS = leadsFor(false, false);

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
 * Which diagonal a bend lies along.
 *
 * The two arms of a bend meet at a right angle, so the bend has an outside
 * corner pointing into one of the four diagonal directions. The pointer is
 * matched to it, which is what makes a bend at the top right of a turn
 * look different from one at the top left.
 */
function leanOf(previous, corner, next) {
  const outX = -(Math.sign(previous.x - corner.x) + Math.sign(next.x - corner.x));
  const outY = -(Math.sign(previous.y - corner.y) + Math.sign(next.y - corner.y));

  // Up and to the right, or down and to the left, is the other diagonal
  // from up-left / down-right. Screen y grows downwards.
  return outX * outY < 0 ? 'nesw' : 'nwse';
}

/**
 * The bends in a route that can be dragged, and what each one moves.
 *
 * A route is a first vertical at `x1`, a horizontal across at `y`, and a
 * second vertical at `x2`. When the two verticals sit at the same place
 * the horizontal between them has no length and the wire is a plain Z.
 *
 * Each bend reports which of those three it moves. The bends where the
 * wire leaves a port can only move their vertical, because their other
 * side is pinned to the port's row. The bends on the horizontal move both
 * their vertical and the horizontal itself, so dragging one follows the
 * pointer in both directions and pulls a jog out of a wire that had none.
 */
function cornersOf(points) {
  if (points.length < 4) return [];

  const held = points.length === 4
    // A plain Z: the two bends are the ends of its one vertical. Each
    // takes a side, so dragging either pulls that side away on its own.
    ? [{ index: 1, moves: ['x1', 'y'] }, { index: 2, moves: ['x2', 'y'] }]
    : [
      { index: 1, moves: ['x1'] },
      { index: 2, moves: ['x1', 'y'] },
      { index: 3, moves: ['x2', 'y'] },
      { index: 4, moves: ['x2'] },
    ];

  // A route can hold a turn that is not there: a wire leaving a port that
  // faces up or down has its first run already in that port's column, so
  // the turn at the end of it has no length on either side. Offering it
  // would put a handle on top of the port, where it would take the press
  // meant for the port itself.
  const real = ({ index }) => {
    const previous = points[index - 1];
    const corner = points[index];
    const next = points[index + 1];

    const into = Math.abs(corner.x - previous.x) + Math.abs(corner.y - previous.y);
    const outOf = Math.abs(next.x - corner.x) + Math.abs(next.y - corner.y);

    return into > 0.5 && outOf > 0.5;
  };

  return held.filter(real).map(({ index, moves }) => ({
    x: points[index].x,
    y: points[index].y,
    moves,
    lean: leanOf(points[index - 1], points[index], points[index + 1]),
  }));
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
function aroundPoints(start, end, channelY, leads = PORT_LEADS) {
  const outX = start.x + leads.out;
  const inX = end.x - leads.in;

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
function planAround(start, end, obstacles, leads = PORT_LEADS) {
  const outX = start.x + leads.out;
  const inX = end.x - leads.in;

  const preferred = (start.y + end.y) / 2;
  const candidates = [preferred];

  for (const rect of obstacles) {
    candidates.push(rect.y - OBSTACLE_MARGIN);
    candidates.push(rect.y + rect.height + OBSTACLE_MARGIN);
  }

  // A wire picks its channel from what is in its way, and nothing else.
  // Choosing it from where other wires sit, as this used to, means one
  // wire moving changes the next one's choice, which changes the next --
  // so dragging a wire sets the others twitching. Keeping them apart is a
  // separate step, done once over all of them: see spreadChannels.
  let best = null;
  for (const candidate of ranked(candidates, preferred)) {
    const points = aroundPoints(start, end, candidate, leads);
    const score = countCollisions(points, obstacles);
    if (best === null || score < best.score) {
      best = { score, channelY: candidate };
      if (score === 0) break;
    }
  }

  return { x1: outX, y: best.channelY, x2: inX };
}

/**
 * Nudge wires apart that would otherwise run along the same channel.
 *
 * Done once, over all of them together, rather than each wire choosing in
 * turn from where the others have landed. Resolved one at a time, each
 * choice changes the next wire's options and the whole set re-settles on
 * every pointer move; done in one pass from a sorted list, a wire moves
 * when another crosses it and not otherwise.
 *
 * `entries` are { y, fixed } in any order, and the returned array matches
 * it. A wire the user has placed is fixed: the others move around it,
 * never it around them.
 */
export function spreadChannels(entries, spacing = CHANNEL_SPACING) {
  const result = entries.map((entry) => entry.y);

  // Wires the user has placed are settled first and never moved, so the
  // ones giving way see all of them and not just the ones that happen to
  // sort earlier.
  const taken = entries.filter((entry) => entry.fixed).map((entry) => entry.y);

  const clear = (y) => taken.every((other) => Math.abs(other - y) >= spacing);

  const giving = entries
    .map((entry, index) => ({ ...entry, index }))
    .filter((entry) => !entry.fixed)
    .sort((a, b) => a.y - b.y || a.index - b.index);

  for (const entry of giving) {
    // A whole gap at a time, from where this wire wanted to be. Stepping
    // aside by just enough instead would slide the wire along as the other
    // one approached; a wire that gives way should move once and stay
    // there until the way is clear again.
    let y = entry.y;
    for (let step = 1; step <= entries.length && !clear(y); step++) {
      y = entry.y + step * spacing;
    }

    result[entry.index] = y;
    taken.push(y);
  }

  return result;
}

/**
 * A wire leaving or meeting a port that faces up or down.
 *
 * Such a port is left, or met, going vertically, which means the wire's
 * vertical run is in that port's own column -- there is nothing to choose.
 * A south facing input feeding a gate to its right therefore gets what it
 * should: one run straight down, one corner, one run across.
 *
 * With a turned port at both ends there are two columns to use, the
 * source's and the target's, and the wire steps between them halfway.
 */
function planTurned(start, end, upOut, upIn) {
  const x1 = upOut ? start.x : end.x;
  const x2 = upIn ? end.x : x1;

  return { x1, y: (start.y + end.y) / 2, x2 };
}

/**
 * A wire with room to run forwards: out, across, in.
 *
 * The vertical run is placed in whichever channel clears the most
 * components, preferring one near the halfway point so wires stay tidy and
 * predictable.
 */
function planForward(start, end, obstacles, preferredMidX, leads = PORT_LEADS) {
  const lowX = start.x + leads.out;
  const highX = end.x - leads.in;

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

  const direct = { x1: best.midX, y: (start.y + end.y) / 2, x2: best.midX };
  if (best.score === 0) return direct;

  // Something spans the whole gap, so no vertical run between the two ports
  // can clear it. Go over or under instead, and keep whichever is tidier.
  const around = planAround(start, end, obstacles, leads);
  const aroundPts = pointsFrom(start, end, around.x1, around.y, around.x2);
  if (countCollisions(aroundPts, obstacles) < best.score) return around;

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
/**
 * Where a wire's three runs sit before the user has moved anything.
 *
 * A bend is measured from here, not from the route the router chose,
 * because measuring from the router's choice would move a wire that had
 * been positioned on purpose whenever something changed nearby.
 *
 * Exported so that taking hold of a bend measures from exactly what
 * drawing it will measure from. When the two disagree, the first pixel of
 * a drag jumps the wire by the difference.
 */
export function bendBase(
  start,
  end,
  { fromJunction = false, toJunction = false, upOut = false, upIn = false } = {}
) {
  if (upOut || upIn) return planTurned(start, end, upOut, upIn);

  const leads = leadsFor(fromJunction, toJunction);
  const hasRoom = end.x - start.x >= leads.out + leads.in;
  const level = (start.y + end.y) / 2;

  if (hasRoom) {
    const halfway = (start.x + end.x) / 2;
    return { x1: halfway, y: level, x2: halfway };
  }

  return { x1: start.x + leads.out, y: level, x2: end.x - leads.in };
}

/**
 * Build a route's points from where its three runs sit.
 *
 * A route is a vertical at `x1`, a horizontal across at `y`, and a second
 * vertical at `x2`. When the two verticals are in the same place the
 * horizontal between them has no length, and what is left is a plain Z.
 */
function pointsFrom(start, end, x1, y, x2) {
  if (x1 === x2) return directPoints(start, end, x1);

  return [
    { x: start.x, y: start.y },
    { x: x1, y: start.y },
    { x: x1, y },
    { x: x2, y },
    { x: x2, y: end.y },
    { x: end.x, y: end.y },
  ];
}

/**
 * Plan a wire's shape.
 *
 * Left alone, a wire takes the tidiest route it can: straight across when
 * its ports are nearly level, out and across and in when there is room
 * ahead, and around when there is not.
 *
 * `bend` is the user moving it. Each of the three runs has an offset, and
 * a bend they have dragged is kept exactly where they put it, obstacles
 * and all -- a wire that moved on its own after being positioned would be
 * worse than one that runs somewhere awkward.
 *
 * `fromJunction` and `toJunction` say that an end of this wire is a
 * junction rather than a port, which frees that end of the lead a port
 * requires.
 */
export function planRoute(
  start,
  end,
  {
    obstacles = [],
    bend = null,
    channel = null,
    fromJunction = false,
    toJunction = false,
    upOut = false,
    upIn = false,
  } = {}
) {
  const leads = leadsFor(fromJunction || upOut, toJunction || upIn);
  const hasRoom = end.x - start.x >= leads.out + leads.in;
  const moved = !!(bend && (bend.dx1 || bend.dy || bend.dx2));
  const turned = upOut || upIn;

  // Near enough to level to draw as one run. Worked out from where the
  // ports actually are, so moving a component far enough out of line turns
  // the corner back again on its own.
  // A turned port is left going up or down, so a wire out of one is never
  // a single run across however level its two ends are.
  if (!turned && hasRoom && !moved && Math.abs(end.y - start.y) <= STRAIGHT_TOLERANCE) {
    return {
      points: [{ x: start.x, y: start.y }, { x: end.x, y: end.y }],
      midX: (start.x + end.x) / 2,
      midY: (start.y + end.y) / 2,
      corners: [],
      straight: true,
      placedByHand: false,
    };
  }

  const base = moved
    ? bendBase(start, end, { fromJunction, toJunction, upOut, upIn })
    : (turned
      ? planTurned(start, end, upOut, upIn)
      : (hasRoom
        ? planForward(start, end, obstacles, (start.x + end.x) / 2, leads)
        : planAround(start, end, obstacles, leads)));

  let x1 = base.x1;
  let x2 = base.x2;
  // A channel handed in has already been settled against the other wires,
  // so it wins over the one this wire would have chosen alone.
  let y = (!moved && channel !== null && base.x1 !== base.x2) ? channel : base.y;

  if (moved) {
    x1 += bend.dx1 || 0;
    x2 += bend.dx2 || 0;
    y += bend.dy || 0;

    // However it is dragged, a wire still leaves its output forwards and
    // comes into its input from the front.
    //
    // A junction is neither. It is a dot sitting on a wire, with no side
    // that counts as its front, so a wire may leave one or meet one at any
    // angle -- including straight up or down, which is what the two halves
    // of a branched wire need when the branch was taken off its vertical.
    // Holding them back by a lead here is what used to leave a step in a
    // line that was straight before it was touched.
    x1 = Math.max(x1, start.x + leads.out);
    x2 = Math.min(x2, end.x - leads.in);
  }

  const points = pointsFrom(start, end, x1, y, x2);

  return {
    points,
    midX: (x1 + x2) / 2,
    midY: y,
    // The three runs this route is made of, which is everything about its
    // shape that is not fixed by where its two ends are. Branching reads
    // it, so the halves can be put back on the shape they were cut from.
    shape: { x1, y, x2 },
    corners: cornersOf(points),
    placedByHand: moved,
  };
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
