// Splits a model built from bricks into the ten groups of a minikit, for a file whose ten submodels nobody named.
// Plain arrays, so it runs without three.js: a brick is { low: [x, y, z], high: [x, y, z] }, y pointing up.
export const GROUPS = 10;

const middle = ({ low, high }) => low.map((at, axis) => (at + high[axis]) / 2);

// Returns ten { bricks: [index...], from: [x, y, z] }, in the order they are put on. `from` is the side a group comes from.
export function splitInTen(bricks) {
  if (bricks.length < GROUPS) throw new Error(`a minikit needs at least ${GROUPS} bricks, and this has ${bricks.length}`);
  const whole = { low: [0, 1, 2].map(axis => Math.min(...bricks.map(each => each.low[axis]))), high: [0, 1, 2].map(axis => Math.max(...bricks.map(each => each.high[axis]))) };
  const centre = middle(whole);
  // from the floor up; bricks of the same height stay together from left to right and from back to front
  const order = bricks.map((brick, index) => ({ index, at: middle(brick) }));
  order.sort((a, b) => a.at[1] - b.at[1] || a.at[2] - b.at[2] || a.at[0] - b.at[0]);
  return Array.from({ length: GROUPS }, (_, number) => {
    const part = order.slice(Math.round((number * order.length) / GROUPS), Math.round(((number + 1) * order.length) / GROUPS));
    const away = [0, 2].map(axis => (part.reduce((sum, { at }) => sum + at[axis], 0) / part.length - centre[axis]) / (whole.high[axis] - whole.low[axis]));
    const side = Math.abs(away[0]) > Math.abs(away[1]) ? 0 : 1;
    // what is clearly on one side comes from there, the first from below and the rest from above
    const from = Math.abs(away[side]) > 0.22 ? (side ? [0, 0, Math.sign(away[1])] : [Math.sign(away[0]), 0, 0]) : [0, number ? 1 : -1, 0];
    return { bricks: part.map(({ index }) => index), from };
  });
}
