// Runs a show made of waits and animations that can be skipped as one. Skipping finishes
// every animation and wait at once, so the code that plays the show simply runs on to its
// end and leaves the same final state as watching it.
export class Sequence {
  skipped = false;
  cancelled = false;
  #waits = new Set();
  #animations = new Set();

  wait(ms) {
    if (this.skipped) return Promise.resolve();
    return new Promise(resolve => {
      const done = () => {
        clearTimeout(timer);
        this.#waits.delete(done);
        resolve();
      };
      const timer = setTimeout(done, ms);
      this.#waits.add(done);
    });
  }

  animate(element, keyframes, options) {
    const animation = element.animate(keyframes, { fill: "both", easing: "ease-out", ...options });
    if (this.skipped) animation.finish();
    else {
      this.#animations.add(animation);
      animation.finished.then(() => this.#animations.delete(animation)).catch(() => {});
    }
    return animation;
  }

  skip() {
    this.skipped = true;
    for (const animation of this.#animations) animation.finish();
    for (const done of [...this.#waits]) done();
  }

  // the page went away: stop, and tell the show not to touch anything more
  cancel() {
    this.cancelled = true;
    this.skip();
  }
}
