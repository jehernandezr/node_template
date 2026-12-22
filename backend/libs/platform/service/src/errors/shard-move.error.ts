import { PlatformError } from '@platform/kernel';
import type { ServiceErrorCode } from './service-error-code.enum.ts';

/** A shard move that cannot continue; the source keeps serving unless the move already switched. */
export class ShardMoveError extends PlatformError {
  /**
   * @param code One of the `SHARD_MOVE_*` codes of `ServiceErrorCode`.
   * @param message What went wrong.
   * @param details Shard, table or counts involved.
   */
  constructor(
    readonly code: ServiceErrorCode,
    message: string,
    details: Readonly<Record<string, unknown>> = {},
  ) {
    super(message, { details });
  }
}
