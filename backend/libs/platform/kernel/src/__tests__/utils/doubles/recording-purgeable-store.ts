import { PurgeableStore } from '../../../ports/purge/purgeable-store.ts';

/** Purgeable store that records the cutoffs received and returns a programmable count. */
export class RecordingPurgeableStore extends PurgeableStore {
  readonly purgedBefore: Date[] = [];
  purged = 0;

  override async purgeCompleted(before: Date): Promise<number> {
    this.purgedBefore.push(before);
    return this.purged;
  }
}
