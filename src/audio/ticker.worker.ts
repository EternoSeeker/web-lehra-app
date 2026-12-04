// Sends a "tick" every 25 ms. Timers in a worker are not throttled the way
// main-thread timers are in background tabs, so the scheduler keeps running.
let timer: ReturnType<typeof setInterval> | null = null;

self.onmessage = (e: MessageEvent) => {
  if (e.data === 'start' && timer === null) {
    timer = setInterval(() => postMessage('tick'), 25);
  } else if (e.data === 'stop' && timer !== null) {
    clearInterval(timer);
    timer = null;
  }
};
