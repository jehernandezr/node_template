import { LongJobTasks } from '../../long-job-tasks.ts';

/** Records the tasks it is asked to start; with a failure, every start throws it. */
export class RecordingLongJobTasks extends LongJobTasks {
  readonly launched: string[] = [];

  /** @param failure Error every start throws, or `null` to start them all. */
  constructor(private readonly failure: Error | null = null) {
    super();
  }

  override launch(jobId: string): Promise<void> {
    if (this.failure !== null) {
      return Promise.reject(this.failure);
    }
    this.launched.push(jobId);
    return Promise.resolve();
  }
}
