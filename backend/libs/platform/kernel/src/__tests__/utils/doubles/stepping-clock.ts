import { FixedClock } from './fixed-clock.ts';

/**
 * Test clock that moves forward by a fixed step every time it is read, for code that must see time pass between two
 * reads, such as a time budget spent across a loop, without real waits.
 */
export class SteppingClock extends FixedClock {
  /**
   * @param stepMs Milliseconds added after each read.
   * @param start First instant read; by default the start of `FixedClock`.
   */
  constructor(
    private readonly stepMs: number,
    start?: Date,
  ) {
    super(start);
  }

  /**
   * The current instant, then advances the clock by the step.
   * @returns The instant before the step.
   */
  override now(): Date {
    const current = super.now();
    this.advance(this.stepMs);
    return current;
  }
}
