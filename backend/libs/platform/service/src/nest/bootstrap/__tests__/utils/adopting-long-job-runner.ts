/** Stands in for `LongJobRunner`: records each job it is asked to adopt and answers whether that job was running. */
export class AdoptingLongJobRunner {
  readonly adopted: string[] = [];

  constructor(private readonly running: boolean) {}

  /**
   * Records the job.
   * @param jobId Job the task adopts.
   * @returns Whether the job was running.
   */
  async adopt(jobId: string): Promise<boolean> {
    this.adopted.push(jobId);
    return this.running;
  }
}
