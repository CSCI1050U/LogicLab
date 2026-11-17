// The module geometry contract, enforced for every registered component.
//
// The contract is written out at the top of src/sim.js. The short version:
// a component is drawn into a box of its declared Size, and its artwork's
// viewBox must declare the same width and height, because that is what makes
// one viewBox unit equal one pixel. Break it and the artwork letterboxes
// inside the box while the ports stay put, so the symbol and its ports drift
// apart on screen. Nothing in the app notices; it just looks wrong.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TRUTHTABLE, MODULE_DEFAULT_SIZE, getModuleSize } from '../src/sim.js';

/** Every component that ships with the app, custom modules excluded. */
function builtInComponents() {
  return Object.entries(TRUTHTABLE).filter(([, definition]) => !definition.Subsystem);
}

function parseViewBox(graphic) {
  const match = /viewBox="([^"]+)"/.exec(graphic || '');
  if (!match) return null;

  const parts = match[1].trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || parts.some(Number.isNaN)) return null;

  const [minX, minY, width, height] = parts;
  return { minX, minY, width, height };
}

describe('every component declares usable artwork', () => {
  test('there is at least one component to check', () => {
    assert.ok(builtInComponents().length >= 10);
  });

  for (const [name, definition] of builtInComponents()) {
    test(`${name} has artwork whose viewBox matches its size`, () => {
      const viewBox = parseViewBox(definition.Graphic);
      assert.ok(viewBox, `${name} has no readable viewBox`);

      const size = definition.Size || MODULE_DEFAULT_SIZE;

      assert.equal(
        viewBox.width,
        size.width,
        `${name}: viewBox width ${viewBox.width} but Size width ${size.width}`
      );
      assert.equal(
        viewBox.height,
        size.height,
        `${name}: viewBox height ${viewBox.height} but Size height ${size.height}`
      );
    });
  }
});

describe('every component declares usable ports', () => {
  for (const [name, definition] of builtInComponents()) {
    test(`${name} has ports in sensible places`, () => {
      const size = getModuleSize(definition);

      for (const side of ['INPUT_PORTS', 'OUTPUT_PORTS']) {
        const ports = definition[side];
        assert.ok(Array.isArray(ports), `${name} has no ${side} array`);

        ports.forEach((port, index) => {
          assert.equal(typeof port.x, 'number', `${name} ${side}[${index}].x is not a number`);
          assert.equal(typeof port.y, 'number', `${name} ${side}[${index}].y is not a number`);

          // A port may sit a little outside the box -- an inverting output
          // sits just past its bubble -- but not off in space.
          const margin = 20;
          assert.ok(
            port.x >= -margin && port.x <= size.width + margin,
            `${name} ${side}[${index}].x of ${port.x} is outside a ${size.width}-wide box`
          );
          assert.ok(
            port.y >= -margin && port.y <= size.height + margin,
            `${name} ${side}[${index}].y of ${port.y} is outside a ${size.height}-tall box`
          );
        });
      }
    });
  }
});

describe('every component can be simulated', () => {
  for (const [name, definition] of builtInComponents()) {
    test(`${name} resolves to a behaviour`, () => {
      // A component with input ports needs something to work out its
      // output. Without either a behaviour or a truth table it would sit
      // inert on the canvas with no sign of why.
      const hasOwnBehaviour = typeof definition.Behaviour === 'function';
      const hasTable = !!definition.Logic;
      const isSource = (definition.INPUT_PORTS || []).length === 0;

      assert.ok(
        hasOwnBehaviour || hasTable || isSource,
        `${name} has input ports but no behaviour and no truth table`
      );
    });
  }
});
