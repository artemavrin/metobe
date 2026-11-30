// License "now" (ARCH §21.3):
//   now = max(server clock, time_high, issuedAt, time_net + elapsed on the process monotonic clock since time_net_at)
// time_high lives in the DB and only grows; a fresh license pulls a far-ahead time_high back to its issuedAt.

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** The `installation` row fields the clock owns. */
export interface ClockStore {
  timeHigh: number | null;
  timeNet: number | null;
  /** Wall time when timeNet was taken. Kept for the screen; not used for elapsed (see README). */
  timeNetAt: number | null;
}

export interface ClockSources {
  /** Server wall clock (Date.now, or libfaketime's view of it). */
  wall: () => number;
  /** Process monotonic clock (performance.now): restarts at 0 with the process. */
  mono: () => number;
}

export const SKEW_LIMIT = DAY;
export const TIME_HIGH_WRITE_EVERY = MINUTE;

export class LicenseClock {
  /** In-process sample: the last trusted Date and the monotonic reading at that moment. */
  private sample: { time: number; mono: number } | null = null;
  /**
   * In-process floor: the last computed "now" and the monotonic reading at that moment. Not in §21.3 — without it
   * a clock set back while the process runs freezes "now" at time_high instead of letting it run (README).
   */
  private floor: { time: number; mono: number } | null = null;
  private lastWriteMono = Number.NEGATIVE_INFINITY;
  /** How many DB writes of time_high happened (rate-limit check). */
  writes = 0;

  constructor(
    readonly store: ClockStore,
    private readonly sources: ClockSources
  ) {}

  /**
   * Network time estimate. Inside the process — sample + monotonic elapsed. After a restart the monotonic
   * reference is gone, so only the stored time_net counts (a lower bound, never moves "now" forward wrongly).
   */
  netEstimate(): number | null {
    if (this.sample) {
      return this.sample.time + (this.sources.mono() - this.sample.mono);
    }
    return this.store.timeNet;
  }

  now(issuedAt: number | null): number {
    let now = this.sources.wall();
    const floor = this.floor ? this.floor.time + (this.sources.mono() - this.floor.mono) : null;
    for (const t of [this.store.timeHigh, issuedAt, this.netEstimate(), floor]) {
      if (t !== null && t > now) {
        now = t;
      }
    }
    return now;
  }

  /**
   * Called on every license check. Raises time_high to the license "now" (not only the wall clock — so monotonic
   * progress after a clock rollback survives a restart), writing to the DB at most once a minute.
   */
  tick(issuedAt: number | null): number {
    const now = this.now(issuedAt);
    const mono = this.sources.mono();
    this.floor = { mono, time: now };
    if (
      (this.store.timeHigh === null || now > this.store.timeHigh) &&
      mono - this.lastWriteMono >= TIME_HIGH_WRITE_EVERY
    ) {
      this.store.timeHigh = now;
      this.lastWriteMono = mono;
      this.writes += 1;
    }
    return now;
  }

  /** A Date header from a trusted source (net-time.ts decides what is trusted). */
  observeNetTime(date: number) {
    const current = this.netEstimate();
    if (current !== null && date < current) {
      return; // Date has 1 s resolution and providers differ a little; never step back.
    }
    this.sample = { mono: this.sources.mono(), time: date };
    this.store.timeNet = date;
    this.store.timeNetAt = this.sources.wall();
  }

  /** §21.3: server clock behind the network time by more than a day. */
  clockSkew(): boolean {
    const net = this.netEstimate();
    return net !== null && net - this.sources.wall() > SKEW_LIMIT;
  }

  /** Server clock ahead of the network time by more than a day — not in §21.3, see README. */
  clockAhead(): boolean {
    const net = this.netEstimate();
    return net !== null && this.sources.wall() - net > SKEW_LIMIT;
  }

  /**
   * On an accepted license: time_high ≥ issuedAt; more than `tolerance` above it — back to issuedAt (§21.3: a day).
   * The in-process floor is dropped as well, or a far-ahead clock would live on in it until restart.
   */
  onLicenseAccepted(issuedAt: number, tolerance = DAY) {
    const high = this.store.timeHigh;
    if (high === null || high < issuedAt || high - issuedAt > tolerance) {
      this.store.timeHigh = issuedAt;
      this.writes += 1;
      this.floor = null;
    }
  }
}
