// A tiny seeded random generator (mulberry32) so a screenshot scene staged with a
// seed always plays out the same way. The world never calls Math.random directly.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from the given generator. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one of the given values. */
export function pick(random, values) {
  return values[Math.floor(random() * values.length)];
}
