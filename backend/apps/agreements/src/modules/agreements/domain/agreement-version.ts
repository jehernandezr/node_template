import type { AgreementChange, Audience } from '@contracts/agreements';

/** An immutable version of an agreement. */
export interface AgreementVersion {
  readonly id: string;
  readonly agreementId: string;
  readonly version: number;
  readonly fileId: string;
  readonly sha256: string;
  readonly language: string;
  readonly effectiveAt: Date;
  readonly change: AgreementChange;
  readonly graceDays: number;
  readonly audiences: readonly Audience[];
  readonly publishedAt: Date;
}
