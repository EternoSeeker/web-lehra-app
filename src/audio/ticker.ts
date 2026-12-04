/** Calls `onTick` about every 25 ms, from a worker when possible. */
export class Ticker {
  private worker: Worker | null = null;
  private workerFailed = false;
  private interval: ReturnType<typeof setInterval> | null = null;
  running = false;

  constructor(private readonly onTick: () => void) {}

  private getWorker(): Worker | null {
    if (!this.worker && !this.workerFailed) {
      try {
        this.worker = new Worker(new URL('./ticker.worker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = () => this.onTick();
      } catch {
        this.workerFailed = true;
      }
    }
    return this.worker;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    const worker = this.getWorker();
    if (worker) worker.postMessage('start');
    else this.interval = setInterval(this.onTick, 25);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    this.worker?.postMessage('stop');
    if (this.interval !== null) clearInterval(this.interval);
    this.interval = null;
  }

  dispose(): void {
    this.stop();
    this.worker?.terminate();
    this.worker = null;
  }
}
