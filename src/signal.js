// Three-valued signal logic.
//
// A wire carries three things: a low signal, a high signal, or nothing known
// at all. A signal is unknown when nothing drives it -- an input port with no
// wire, or a latch that has not been set or reset since the circuit powered
// up. Collapsing that case to 0, as a two-value simulator must, reports a
// confident answer where the hardware has none.
//
// Nothing here touches the circuit, the registry or the canvas, so it can be
// read and tested on its own.

export const UNKNOWN = 'x';

export function isUnknown(value) {
  return value === UNKNOWN;
}

/** Coerce anything into 0, 1 or UNKNOWN. */
export function normalizeSignal(value) {
  if (value === 1 || value === '1') return 1;
  if (value === 0 || value === '0') return 0;
  return UNKNOWN;
}

/** Logical not, where the opposite of an unknown signal is still unknown. */
export function invertSignal(value) {
  const signal = normalizeSignal(value);
  if (signal === UNKNOWN) return UNKNOWN;
  return signal === 1 ? 0 : 1;
}

/** The key a truth table is indexed by. */
export function tuple(inputs) {
  return inputs.join(',');
}

/**
 * Read an output from a truth table, allowing unknown inputs.
 *
 * Each unknown input is tried as both 0 and 1. If every combination gives
 * the same output then that output is certain in spite of the unknown: an
 * AND gate with one input low is low whatever the other input does. If the
 * combinations disagree, the output is genuinely unknown.
 *
 * A combination with no table entry means the gate was asked for something
 * its truth table does not define, which is also unknown rather than 0.
 */
export function lookupLogic(logic, inputs) {
  const unknownPositions = [];
  inputs.forEach((value, index) => {
    if (value === UNKNOWN) unknownPositions.push(index);
  });

  if (unknownPositions.length === 0) {
    const output = logic[tuple(inputs)];
    return output === undefined ? UNKNOWN : output;
  }

  // 2^n combinations, so stop enumerating long before that gets expensive.
  if (unknownPositions.length > 8) return UNKNOWN;

  let agreed;
  const combinations = 1 << unknownPositions.length;

  for (let mask = 0; mask < combinations; mask++) {
    const trial = inputs.slice();
    unknownPositions.forEach((position, bit) => {
      trial[position] = (mask >> bit) & 1;
    });

    const output = logic[tuple(trial)];
    if (output === undefined) return UNKNOWN;

    if (agreed === undefined) agreed = output;
    else if (agreed !== output) return UNKNOWN;
  }

  return agreed === undefined ? UNKNOWN : agreed;
}

/** Compare two signal values, either of which may be a multi-output array. */
export function statesEqual(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    return a.length === b.length && a.every((value, i) => value === b[i]);
  }
  return a === b;
}

/**
 * Did this signal just rise?
 *
 * Needs both the previous and current level to be known. If either is
 * unknown, whether an edge happened is itself unknown, which is not the same
 * as "no edge" -- an edge-triggered component has to treat it differently.
 */
export function risingEdge(previous, current) {
  if (previous === UNKNOWN || current === UNKNOWN) return UNKNOWN;
  if (previous === undefined || previous === null) return false;
  return previous === 0 && current === 1;
}
