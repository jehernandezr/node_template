import type { FileStatus } from '@contracts/files';
import type { UserRef } from '@contracts/platform';

/** State of a file record as stored. `version` is missing until it is saved for the first time. */
export interface FileRecordState {
  readonly id: string;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
  readonly status: FileStatus;
  readonly createdBy: UserRef;
  readonly createdAt: Date;
  readonly readyAt?: Date;
  readonly version?: number;
}
