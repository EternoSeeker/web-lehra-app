export type BankStatus = 'loading' | 'ready' | 'failed';

/** Loads and keeps decoded samples, each fetched once. */
export class SampleBank<T> {
  private readonly loaded = new Map<string, T>();
  private readonly pending = new Set<string>();
  private readonly failed = new Set<string>();
  private wanted: string[] = [];

  constructor(
    private readonly fetchSample: (file: string) => Promise<T>,
    /** A file has arrived or failed. */
    private readonly onSettled: () => void = () => {},
  ) {}

  /** Start loading whatever of `files` is missing. Files that failed wait for `retry`. */
  want(files: string[]): void {
    this.wanted = files;
    for (const file of files) {
      if (this.loaded.has(file) || this.pending.has(file) || this.failed.has(file)) continue;
      this.pending.add(file);
      void this.fetchSample(file)
        .then(
          (sample) => void this.loaded.set(file, sample),
          (error: unknown) => {
            this.failed.add(file);
            console.warn(`Sample ${file} unavailable:`, error);
          },
        )
        .finally(() => {
          this.pending.delete(file);
          this.onSettled();
        });
    }
  }

  /** Try the failed files again. */
  retry(): void {
    this.failed.clear();
    this.want(this.wanted);
  }

  get(file: string): T | undefined {
    return this.loaded.get(file);
  }

  /** State of the files last asked for. */
  get status(): BankStatus {
    if (this.wanted.some((f) => this.failed.has(f))) return 'failed';
    return this.wanted.every((f) => this.loaded.has(f)) ? 'ready' : 'loading';
  }
}
