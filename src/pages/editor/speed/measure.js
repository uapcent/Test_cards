// What the speed page measures with. Times are in milliseconds.
export const pause = time => new Promise(done => setTimeout(done, time));

const nextFrame = () => new Promise(requestAnimationFrame);

// How smooth the page is while `during` goes on, or for so long: { rate, worst }, pictures in a second and the longest
// time without one
export async function smoothness(during) {
  const gaps = [];
  let on = true;
  const watch = (async () => {
    let last = await nextFrame();
    while (on) {
      const now = await nextFrame();
      gaps.push(now - last);
      last = now;
    }
  })();
  await (typeof during === "number" ? pause(during) : during());
  on = false;
  await watch;
  const total = gaps.reduce((sum, gap) => sum + gap, 0);
  return { rate: (gaps.length / total) * 1000, worst: Math.max(...gaps) };
}

// The longest the page stood still while `during` went on
export async function longestBlock(during) {
  let longest = 0;
  let last = performance.now();
  const beat = () => {
    const now = performance.now();
    longest = Math.max(longest, now - last);
    last = now;
  };
  const timer = setInterval(beat, 4);
  try {
    await during();
    await pause(50);
  } finally {
    clearInterval(timer);
  }
  return longest;
}

export async function scrollThrough(box, steps = 90, step = 60) {
  box.scrollTop = 0;
  for (let at = 0; at < steps; at++) {
    box.scrollTop += step;
    await nextFrame();
  }
}
