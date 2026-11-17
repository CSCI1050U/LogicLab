// Wire shapes. Pure geometry, so these run without a canvas.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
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
  test('two wires doubling back through the same gap are kept apart', () => {
    // Both feedback wires of a latch: same region, opposite directions.
    const first = planRoute({ x: 200, y: 40 }, { x: 40, y: 140 });
    const second = planRoute({ x: 200, y: 140 }, { x: 40, y: 40 }, {
      takenChannels: [first.midY],
    });

    assert.notEqual(
      second.midY,
      first.midY,
      'the second wire should not run along the first one'
    );
    assert.ok(
      Math.abs(second.midY - first.midY) >= 10,
      `they should be far enough apart to read as two wires (${first.midY} and ${second.midY})`
    );
  });

  test('a clear channel is still preferred when nothing is in it', () => {
    const alone = planRoute({ x: 200, y: 40 }, { x: 40, y: 140 });
    const elsewhere = planRoute({ x: 200, y: 40 }, { x: 40, y: 140 }, {
      takenChannels: [5000],
    });

    assert.equal(alone.midY, elsewhere.midY, 'a distant wire should not push this one around');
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
