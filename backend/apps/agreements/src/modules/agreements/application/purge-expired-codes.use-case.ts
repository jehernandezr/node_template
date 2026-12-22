import { Injectable } from '@nestjs/common';
import { Clock, DurationMs } from '@platform/kernel';
import { AcceptanceCodeStore } from '../ports/acceptance-code-store.ts';

/**
 * Deletes the acceptance codes that expired a day ago. A code proves nothing once spent: the acceptance keeps its
 * method and evidence, so the hash and the tries are only kept while a try can still arrive.
 */
@Injectable()
export class PurgeExpiredCodesUseCase {
  private static readonly GRACE_MS = DurationMs.Day;

  constructor(
    private readonly codes: AcceptanceCodeStore,
    private readonly clock: Clock,
  ) {}

  /**
   * Deletes the expired codes of every person.
   * @returns How many codes were deleted.
   */
  async execute(): Promise<number> {
    return this.codes.purgeExpired(
      new Date(this.clock.now().getTime() - PurgeExpiredCodesUseCase.GRACE_MS),
    );
  }
}
