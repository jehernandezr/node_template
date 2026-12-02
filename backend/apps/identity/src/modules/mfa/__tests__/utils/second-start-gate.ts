/**
 * Gate of two racing recovery starts: the first lookup waits until a second start reaches the repository, which it
 * shows by taking the recovery lock or by looking up, in whatever order the two starts arrive.
 */
export class SecondStartGate {
  private locks = 0;
  private lookups = 0;
  private arrived = (): void => undefined;
  private readonly second = new Promise<void>((resolve) => {
    this.arrived = resolve;
  });

  /** Records that a start is about to take the recovery lock. */
  locking(): void {
    this.locks += 1;
    this.openOnSecondStart();
  }

  /**
   * Records a lookup; the first one waits for the second start.
   * @returns When the lookup may read.
   */
  async lookingUp(): Promise<void> {
    this.lookups += 1;
    this.openOnSecondStart();
    if (this.lookups === 1) {
      await this.second;
    }
  }

  private openOnSecondStart(): void {
    if (this.locks >= 2 || this.lookups >= 2) {
      this.arrived();
    }
  }
}
