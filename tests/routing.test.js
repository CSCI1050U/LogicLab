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

  test('a wire the user has placed keeps its corner', () => {
    // They moved it on purpose, so it is not straightened out from under
    // them.
    const route = planRoute({ x: 0, y: 0 }, { x: 200, y: 3 }, { midXOffset: 40 });

    assert.equal(route.points.length, 4);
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
  test('keeps the corner where they put it', () => {
    const blocker = rect(90, -40, 40, 200);
    const route = planRoute({ x: 0, y: 0 }, { x: 220, y: 120 }, {
      obstacles: [blocker],
      midXOffset: 20,
    });

    assert.equal(route.placedByHand, true);
    assert.equal(route.midX, 130, 'halfway plus the offset they dragged');
  });

  test('is not re-routed around obstacles', () => {
    // Moving a wire the user placed would be worse than leaving it somewhere
    // awkward, so the obstacle is ignored on purpose.
    const blocker = rect(100, -40, 60, 200);
    const route = planRoute({ x: 0, y: 0 }, { x: 220, y: 120 }, {
      obstacles: [blocker],
      midXOffset: 20,
    });

    assert.equal(route.midX, 130);
  });
});

describe('adjusting a wire by hand', () => {
  // A feedback wire: the target is behind the source.
  const start = { x: 200, y: 50 };
  const end = { x: 40, y: 120 };

  test('a wire that doubles back still leaves the output forwards after a nudge', () => {
    const route = planRoute(start, end, { midXOffset: 20 });

    assertOrthogonal(route.points);
    assert.ok(
      route.points[1].x > start.x,
      `nudging a feedback wire must not send it back across its own gate (went to x=${route.points[1].x})`
    );
  });

  test('each shape says which way it can be adjusted', () => {
    const forward = planRoute({ x: 0, y: 0 }, { x: 200, y: 80 });
    assert.equal(forward.axis, 'x', 'a direct wire is adjusted sideways');

    const around = planRoute(start, end);
    assert.equal(around.axis, 'y', 'a wire that goes around is adjusted up and down');
  });

  test('a wire that goes around is adjusted along its channel', () => {
    const plain = planRoute(start, end);
    const nudged = planRoute(start, end, { channelOffset: 35 });

    assertOrthogonal(nudged.points);
    assert.equal(
      nudged.midY,
      plain.midY + 35,
      'the long run should move by exactly what the user dragged'
    );
    assert.equal(nudged.placedByHand, true);
  });

  test('an offset for the wrong shape is ignored rather than obeyed', () => {
    // The wire used to run forwards and was positioned by hand; then a
    // component moved and now it doubles back. The old sideways offset
    // means nothing to the new shape.
    const plain = planRoute(start, end);
    const stale = planRoute(start, end, { midXOffset: 60 });

    assert.deepEqual(
      stale.points.map((p) => [p.x, p.y]),
      plain.points.map((p) => [p.x, p.y]),
      'a stale offset should leave the automatic route alone'
    );
  });
});

describe('a forward wire forced to go around', () => {
  // Something spans the whole gap, so the wire has room ahead of it but no
  // way through: it goes over or under instead.
  const start = { x: 0, y: 0 };
  const end = { x: 220, y: 120 };
  const wall = [rect(90, -40, 40, 200)];

  test('it is adjusted along its channel, not sideways', () => {
    const route = planRoute(start, end, { obstacles: wall });
    assert.equal(route.axis, 'y', 'this wire ended up going around');

    const moved = planRoute(start, end, { obstacles: wall, channelOffset: 40 });
    assert.notDeepEqual(
      moved.points.map((p) => [p.x, p.y]),
      route.points.map((p) => [p.x, p.y]),
      'dragging it must actually move it, not leave a control that does nothing'
    );
    assert.equal(moved.midY, (start.y + end.y) / 2 + 40);
  });

  test('it still leaves the output forwards after being moved', () => {
    const moved = planRoute(start, end, { obstacles: wall, channelOffset: 40 });
    assertOrthogonal(moved.points);
    assert.ok(moved.points[1].x > start.x);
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
