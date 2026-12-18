/**
 * Fixed-timestep game loop.
 * update(step) runs a whole number of times per frame, render() once.
 */

export function createLoop({ update, render, step = 1 / 120, maxFrame = 0.1 }) {
  let raf = null;
  let last = null;
  let accumulator = 0;
  let running = false;

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (last === null) last = now;
    let delta = (now - last) / 1000;
    last = now;
    if (delta > maxFrame) delta = maxFrame;
    if (delta < 0) delta = 0;
    accumulator += delta;

    let guard = 0;
    while (accumulator >= step && guard < 12) {
      update(step);
      accumulator -= step;
      guard += 1;
    }
    if (guard === 12) accumulator = 0;
    render(delta);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = null;
      accumulator = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = null;
    },
    isRunning() {
      return running;
    },
  };
}
