/** Lengths of time in milliseconds, for timers, windows and expirations. */
export class DurationMs {
  static readonly Second = 1_000;
  static readonly Minute = 60 * DurationMs.Second;
  static readonly Hour = 60 * DurationMs.Minute;
  static readonly Day = 24 * DurationMs.Hour;
}
