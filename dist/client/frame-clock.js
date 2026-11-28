// Share one frame budget across the globe, map and animated UI.
export function createFrameClock(request, cancel) {
  const queue = new Map();
  let sequence = 0, scheduled = 0, interval = 0, deadline;

  function schedule() {
    if (!scheduled && queue.size) scheduled = request(tick);
  }

  function tick(now) {
    scheduled = 0;
    // Allow for small timestamp jitter while keeping the budget phase aligned.
    if (!interval || deadline === undefined || now + .5 >= deadline) {
      if (interval) {
        deadline = deadline === undefined ? now + interval :
          deadline + interval * (1 + Math.floor(Math.max(0, now + .5 - deadline) / interval));
      }
      for (const id of [...queue.keys()]) {
        const draw = queue.get(id);
        queue.delete(id);
        draw?.(now);
      }
    }
    schedule();
  }

  return {
    request(draw) {
      const id = ++sequence;
      queue.set(id, draw);
      schedule();
      return id;
    },
    cancel(id) {
      queue.delete(id);
      if (!queue.size && scheduled) {
        cancel(scheduled);
        scheduled = 0;
        deadline = undefined;
      }
    },
    setLimit(fps) {
      const next = fps > 0 ? 1000 / fps : 0;
      if (next === interval) return;
      interval = next;
      deadline = undefined;
    },
  };
}

const gameClock = createFrameClock(draw => requestAnimationFrame(draw), id => cancelAnimationFrame(id));
export const requestGameFrame = gameClock.request;
export const cancelGameFrame = gameClock.cancel;
export const setGameFrameLimit = gameClock.setLimit;
