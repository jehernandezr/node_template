import type { AgreementVersion } from './agreement-version.ts';

/** A version still to accept, whether what it protects is blocked, and when a grace period ends. */
export interface PendingVersion {
  readonly version: AgreementVersion;
  readonly blocking: boolean;
  readonly dueAt: Date | null;
}
