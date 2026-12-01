// Wire shapes. Pure geometry, so these run without a canvas.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  spreadChannels,
  CHANNEL_SPACING,
  planRoute,
  countCollisions,
  segmentHitsRect,
  pathFromPoints,
  pointAt,
  PORT_LEAD,
} from '../src/routing.js';

const rect = (x, y, width, height) => ({ x, y, width, height });

/** Every segment of a planned route must be horizontal or vertical. */
function assertOrthogonal(points) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    assert.ok(
      a.x === b.x || a.y === b.y,
      `segment ${i} runs diagonally, from (${a.x},${a.y}) to (${b.x},${b.y})`
    );
  }
}

/** The run with repeats and points in the middle of a straight run dropped. */
function outline(points) {
  const kept = points.filter((p, i) => i === 0 || p.x !== points[i - 1].x || p.y !== points[i - 1].y);

  return kept.filter((p, i) => {
    if (i === 0 || i === kept.length - 1) return true;
    const before = kept[i - 1];
    const after = kept[i + 1];
    return !((before.y === p.y && p.y === after.y) || (before.x === p.x && p.x === after.x));
  });
}

describe('hit testing', () => {
  test('a segment through a rectangle is a hit', () => {
    assert.equal(segmentHitsRect(0, 50, 200, 50, rect(80, 20, 60, 60)), true);
  });

  test('a segment clear of a rectangle is not', () => {
    assert.equal(segmentHitsRect(0, 200, 200, 200, rect(80, 20, 60, 60)), false);
  });

  test('a vertical segment is tested the same way', () => {
    assert.equal(segmentHitsRect(100, 0, 100, 200, rect(80, 20, 60, 60)), true);
    assert.equal(segmentHitsRect(300, 0, 300, 200, rect(80, 20, 60, 60)), false);
  });
});

describe('routing forwards', () => {
  test('a clear run goes out, across and in', () => {
    const route = planRoute({ x: 0, y: 0 }, { x: 200, y: 80 });

    assertOrthogonal(route.points);
    assert.equal(route.points.length, 4);
    assert.deepEqual(route.points[0], { x: 0, y: 0 });
    assert.deepEqual(route.points[3], { x: 200, y: 80 });
    assert.equal(route.points[1].y, 0, 'leaves the source horizontally');
    assert.equal(route.points[2].y, 80, 'arrives at the target horizontally');
  });

  test('the vertical run moves aside to clear a component', () => {
    // A gate sits exactly where the halfway vertical would fall.
    const blocker = rect(90, -40, 40, 200);

    const direct = planRoute({ x: 0, y: 0 }, { x: 220, y: 120 });
    assert.ok(
      countCollisions(direct.points, [blocker]) > 0,
      'this test is pointless unless the default route is blocked'
    );

    const routed = planRoute({ x: 0, y: 0 }, { x: 220, y: 120 }, { obstacles: [blocker] });

    assertOrthogonal(routed.points);
    assert.equal(
      countCollisions(routed.points, [blocker]),
      0,
      'the planned route should not pass through the component'
    );
  });

  test('it stays near the middle when nothing is in the way', () => {
    const route = planRoute({ x: 0, y: 0 }, { x: 200, y: 60 }, { obstacles: [rect(0, 400, 50, 50)] });
    assert.equal(route.midX, 100, 'an obstacle nowhere near should not move the wire');
  });
});

describe('wires that are nearly level', () => {
  test('ports a hair apart are joined by one straight run', () => {
    // Three units of drop over two hundred reads as straight. Routed as a
    // corner it is a visible kink instead, which looks like a defect.
    const route = planRoute({ x: 0, y: 0 }, { x: 200, y: 3 });

    assert.equal(route.points.length, 2, 'should be a single run, not a jog');
    assert.equal(route.straight, true);
    assert.deepEqual(route.points[0], { x: 0, y: 0 });
    assert.deepEqual(route.points[1], { x: 200, y: 3 });
  });

  test('ports exactly level are joined by one straight run', () => {
    const route = planRoute({ x: 0, y: 40 }, { x: 180, y: 40 });
    assert.equal(route.points.length, 2);
  });

  test('ports clearly apart go back to turning a corner', () => {
    const route = planRoute({ x: 0, y: 0 }, { x: 200, y: 60 });

    assert.equal(route.points.length, 4, 'should turn a corner again');
    assert.ok(!route.straight);
    assertOrthogonal(route.points);
  });

  test('a wire doubling back is never straightened', () => {
    // However level the two ports are, a wire whose target is behind its
    // source has to go around.
    const route = planRoute({ x: 200, y: 50 }, { x: 40, y: 50 });

    assert.ok(route.points.length > 2, 'cannot be a single run');
    assertOrthogonal(route.points);
    assert.ok(route.points[1].x > 200, 'still leaves the output forwards');
  });

  test('a wire the user has bent is not straightened out from under them', () => {
    const route = planRoute({ x: 0, y: 0 }, { x: 200, y: 3 }, { bend: { dx1: 40, dx2: 40 } });

    assert.ok(route.points.length > 2, 'kept its bend rather than snapping flat');
    assert.equal(route.placedByHand, true);
  });
});

describe('routing backwards', () => {
  // A feedback loop: the target sits to the left of the source. This is what
  // every latch a student builds looks like.
  const start = { x: 200, y: 50 };
  const end = { x: 40, y: 120 };

  test('it leaves the output forwards and enters the input from the front', () => {
    const route = planRoute(start, end);

    assertOrthogonal(route.points);
    assert.ok(
      route.points[1].x > start.x,
      `the wire should leave the output port forwards, not back across the gate (went to x=${route.points[1].x})`
    );

    const last = route.points.length - 1;
    assert.ok(
      route.points[last - 1].x < end.x,
      'the wire should come into the input port from the front'
    );
  });

  test('it clears the components between the two ports', () => {
    const between = [rect(60, 20, 120, 130)];
    const route = planRoute(start, end, { obstacles: between });

    assertOrthogonal(route.points);
    assert.equal(
      countCollisions(route.points, between),
      0,
      'a feedback wire should route around what sits between its ends'
    );
  });

  test('ports that are only just too close still route properly', () => {
    const route = planRoute({ x: 0, y: 0 }, { x: PORT_LEAD, y: 40 });
    assertOrthogonal(route.points);
    assert.ok(route.points[1].x > 0, 'still leaves the output forwards');
  });
});

describe('a wire the user has positioned', () => {
  const start = { x: 0, y: 0 };
  const end = { x: 220, y: 120 };
  const blocker = rect(100, -40, 60, 200);

  test('keeps its vertical where they put it', () => {
    const route = planRoute(start, end, { obstacles: [blocker], bend: { dx1: 20, dx2: 20 } });

    assert.equal(route.placedByHand, true);
    assert.equal(route.points[1].x, 130, 'halfway plus what they dragged');
  });

  test('is not re-routed around obstacles', () => {
    // Moving a wire the user placed would be worse than leaving it
    // somewhere awkward, so the obstacle is ignored on purpose.
    const route = planRoute(start, end, { obstacles: [blocker], bend: { dx1: 20, dx2: 20 } });
    assert.equal(route.points[1].x, 130);
  });
});

describe('dragging a bend', () => {
  const start = { x: 0, y: 0 };
  const end = { x: 200, y: 80 };

  test('each bend says which runs it moves', () => {
    const route = planRoute(start, end);

    assert.equal(route.corners.length, 2, 'a plain Z has two bends');
    assert.deepEqual(route.corners[0].moves, ['x1', 'y']);
    assert.deepEqual(route.corners[1].moves, ['x2', 'y']);
  });

  test('moving one sideways and down pulls a jog out of a plain wire', () => {
    const plain = planRoute(start, end);
    assert.equal(plain.points.length, 4, 'starts as a Z');

    const pulled = planRoute(start, end, { bend: { dx1: -40, dy: 25 } });

    assertOrthogonal(pulled.points);
    assert.equal(pulled.points.length, 6, 'the wire grew a jog to follow the bend');
    const level = (start.y + end.y) / 2;
    assert.equal(pulled.points[2].y, level + 25, 'it followed downwards');
    assert.equal(pulled.points[2].x, plain.points[1].x - 40, 'and sideways, at the same time');
  });

  test('a bend still leaves the output forwards however far it is dragged', () => {
    const yanked = planRoute(start, end, { bend: { dx1: -5000, dy: 40 } });

    assertOrthogonal(yanked.points);
    assert.ok(yanked.points[1].x > start.x, 'cannot be pulled back across its own gate');
  });

  test('a bend on a wire that goes around moves its channel', () => {
    const from = { x: 200, y: 50 };
    const to = { x: 40, y: 120 };
    const plain = planRoute(from, to);
    const moved = planRoute(from, to, { bend: { dy: 35 } });

    assertOrthogonal(moved.points);
    assert.equal(moved.midY, plain.midY + 35);
  });

  test('its bends lean the way the wire turns', () => {
    const downwards = planRoute({ x: 0, y: 0 }, { x: 200, y: 80 });
    const upwards = planRoute({ x: 0, y: 80 }, { x: 200, y: 0 });

    assert.notEqual(
      downwards.corners[0].lean,
      upwards.corners[0].lean,
      'a bend turning down and one turning up lie on different diagonals'
    );
  });
});

describe('wires that would share a channel', () => {
  const at = (...ys) => ys.map((y) => ({ y, fixed: false }));

  test('two in the same place are nudged apart', () => {
    const [first, second] = spreadChannels(at(100, 100));

    assert.equal(first, 100, 'the first stays where it wanted to be');
    assert.equal(second - first, CHANNEL_SPACING, 'the second moves clear by exactly the gap');
  });

  test('wires that are already clear are left alone', () => {
    assert.deepEqual(spreadChannels(at(100, 400)), [100, 400]);
  });

  test('the answer does not depend on the order they arrive in', () => {
    const forwards = spreadChannels(at(100, 102, 104));
    const backwards = spreadChannels(at(104, 102, 100)).reverse();

    assert.deepEqual(forwards, backwards);
  });

  test('a wire the user has placed does not move; the others move around it', () => {
    const spread = spreadChannels([
      { y: 100, fixed: true },
      { y: 100, fixed: false },
    ]);

    assert.equal(spread[0], 100, 'the placed wire stays exactly where it was put');
    assert.ok(spread[1] > 100, 'the other one gives way');
  });

  test('dragging one wire past another makes it give way once and come back once', () => {
    // The jitter this replaced: each wire used to choose its channel from
    // where the others had landed, so one moving changed the next one's
    // choice, which changed the next, and the whole set re-settled on
    // every pointer move.
    const settled = [];
    for (let dragged = 60; dragged <= 140; dragged += 1) {
      settled.push(spreadChannels([
        { y: dragged, fixed: true },
        { y: 100, fixed: false },
      ])[1]);
    }

    const moves = settled.filter((y, i) => i > 0 && y !== settled[i - 1]);
    assert.ok(moves.length > 0, 'it did give way as the other wire arrived');

    // Every change is a whole gap. Stepping aside by just enough would
    // slide the wire along, a pixel for every pixel the other one moved,
    // which is what this looked like before.
    for (let i = 1; i < settled.length; i++) {
      const step = Math.abs(settled[i] - settled[i - 1]);
      assert.ok(
        step === 0 || step % CHANNEL_SPACING === 0,
        `it moved by ${step}, which is not a whole gap, at step ${i}`
      );
    }

    // And it only ever sits at a whole number of gaps from where it wanted
    // to be, so there are a handful of places it can be, not a hundred.
    const places = new Set(settled);
    assert.ok(places.size <= 4, `it settled in ${places.size} different places`);
  });

  test('the same wires always settle the same way', () => {
    // Nothing here depends on what was worked out last time, so the same
    // circuit drawn twice looks the same both times.
    const once = spreadChannels(at(100, 100, 106, 300));
    const again = spreadChannels(at(100, 100, 106, 300));

    assert.deepEqual(once, again);
  });
});

describe('turning a route into a path', () => {
  test('starts and ends where the route does', () => {
    const points = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 40 }, { x: 90, y: 40 }];
    const path = pathFromPoints(points, 8);

    assert.ok(path.startsWith('M 0 0'), `path should start at the source: ${path}`);
    assert.ok(path.trimEnd().endsWith('L 90 40'), `path should end at the target: ${path}`);
    assert.ok(path.includes('Q'), 'corners should be rounded');
  });

  test('a corner radius never eats more than half a segment', () => {
    // Two points very close together must not produce a path that doubles
    // back on itself.
    const points = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 8, y: 4 }];
    const path = pathFromPoints(points, 20);
    assert.ok(!path.includes('NaN'), `path should be well formed: ${path}`);
  });

  test('a straight line needs no corners', () => {
    assert.equal(pathFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }]), 'M 0 0 L 10 0');
  });
});

describe('points along a wire', () => {
  const points = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];

  test('the ends are the ends', () => {
    assert.deepEqual(pointAt(points, 0), { x: 0, y: 0 });
    assert.deepEqual(pointAt(points, 1), { x: 100, y: 100 });
  });

  test('halfway is halfway along the length, not the corners', () => {
    assert.deepEqual(pointAt(points, 0.5), { x: 100, y: 0 });
  });

  test('a zero-length wire does not divide by zero', () => {
    const result = pointAt([{ x: 5, y: 5 }, { x: 5, y: 5 }], 0.5);
    assert.deepEqual(result, { x: 5, y: 5 });
  });
});

describe('a port that faces up or down is left going up or down', () => {
  const start = { x: 100, y: 100 };
  const end = { x: 300, y: 300 };

  test('a wire out of one runs straight down, turns once, and runs across', () => {
    const route = planRoute(start, end, { upOut: true });

    assertOrthogonal(route.points);
    assert.deepEqual(outline(route.points), [
      { x: 100, y: 100 },   // straight down out of the port,
      { x: 100, y: 300 },   // one corner,
      { x: 300, y: 300 },   // and one run across.
    ]);
  });

  test('a wire into one comes down into it from above', () => {
    const route = planRoute(start, end, { upIn: true });

    assertOrthogonal(route.points);
    assert.deepEqual(outline(route.points), [
      { x: 100, y: 100 },
      { x: 300, y: 100 },
      { x: 300, y: 300 },
    ]);
  });

  test('turned at both ends, it steps across between the two columns', () => {
    const route = planRoute(start, end, { upOut: true, upIn: true });

    assertOrthogonal(route.points);
    assert.deepEqual(outline(route.points), [
      { x: 100, y: 100 },
      { x: 100, y: 200 },
      { x: 300, y: 200 },
      { x: 300, y: 300 },
    ]);
  });

  test('the vertical is in the port\'s own column, not a lead away from it', () => {
    const route = planRoute(start, end, { upOut: true });
    assert.equal(route.shape.x1, start.x);
    assert.notEqual(route.shape.x1, start.x + PORT_LEAD);
  });

  test('level ends are not joined by one run across, which would leave sideways', () => {
    const route = planRoute({ x: 100, y: 100 }, { x: 300, y: 102 }, { upOut: true });
    assert.ok(route.points.length > 2, 'it should still turn out of the port');
    assert.equal(route.straight, undefined);
  });

  test('a plain port is unaffected', () => {
    const route = planRoute(start, end);
    assert.equal(route.shape.x1, (start.x + end.x) / 2);
  });
});

describe('the bends a route offers', () => {
  test('a turn with no length on either side is not one', () => {
    // The wire out of a turned port starts in that port's own column, so
    // the turn at the end of its first run sits on top of the port.
    const turned = planRoute({ x: 100, y: 100 }, { x: 300, y: 300 }, { upOut: true });
    assert.equal(turned.corners.length, 1);
    assert.deepEqual(
      { x: turned.corners[0].x, y: turned.corners[0].y },
      { x: 100, y: 300 }
    );
  });

  test('a plain Z still offers both ends of its vertical', () => {
    const plain = planRoute({ x: 0, y: 0 }, { x: 200, y: 80 });
    assert.equal(plain.corners.length, 2);
  });

  test('every bend offered sits on the wire', () => {
    for (const options of [{}, { upOut: true }, { upIn: true }, { upOut: true, upIn: true }]) {
      const route = planRoute({ x: 100, y: 100 }, { x: 300, y: 300 }, options);
      for (const corner of route.corners) {
        assert.ok(
          route.points.some((p) => p.x === corner.x && p.y === corner.y),
          `a bend at (${corner.x},${corner.y}) is not on the wire`
        );
      }
    }
  });
});
