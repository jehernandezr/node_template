import { AgreementsLimits } from '@contracts/agreements';
import { DurationMs } from '@platform/kernel';

/**
 * A one-time code emailed to a person to accept one version. It works until it expires, is used once or gets too many
 * wrong tries; only its hash is kept.
 */
export class AcceptanceCode {
  private constructor(
    readonly id: string,
    readonly homeTenantId: string,
    readonly userId: string,
    readonly versionId: string,
    readonly codeHash: string,
    readonly expiresAt: Date,
    readonly attempts: number,
    readonly usedAt: Date | null,
  ) {}

  /**
   * A new code for a person and a version.
   * @param fields Ids, the hash of the code and the issue instant.
   * @returns The code, valid for `AgreementsLimits.codeTtlMinutes`.
   */
  static issue(fields: {
    readonly id: string;
    readonly homeTenantId: string;
    readonly userId: string;
    readonly versionId: string;
    readonly codeHash: string;
    readonly now: Date;
  }): AcceptanceCode {
    return new AcceptanceCode(
      fields.id,
      fields.homeTenantId,
      fields.userId,
      fields.versionId,
      fields.codeHash,
      new Date(
        fields.now.getTime() +
          AgreementsLimits.codeTtlMinutes * DurationMs.Minute,
      ),
      0,
      null,
    );
  }

  /**
   * A code as it was stored.
   * @param fields Every field.
   * @returns The code.
   */
  static restore(fields: {
    readonly id: string;
    readonly homeTenantId: string;
    readonly userId: string;
    readonly versionId: string;
    readonly codeHash: string;
    readonly expiresAt: Date;
    readonly attempts: number;
    readonly usedAt: Date | null;
  }): AcceptanceCode {
    return new AcceptanceCode(
      fields.id,
      fields.homeTenantId,
      fields.userId,
      fields.versionId,
      fields.codeHash,
      fields.expiresAt,
      fields.attempts,
      fields.usedAt,
    );
  }

  /**
   * Whether the code may still be tried for that version.
   * @param versionId Version being accepted.
   * @param now Instant.
   * @returns Whether it is unused, unexpired, under the try limit and for that version.
   */
  usableFor(versionId: string, now: Date): boolean {
    return (
      this.versionId === versionId &&
      this.usedAt === null &&
      now < this.expiresAt &&
      this.attempts < AgreementsLimits.codeAttemptsMax
    );
  }

  /**
   * The code after a try: used when it matched, one more wrong try otherwise.
   * @param matched Whether the hash of the sent code matched.
   * @param now Instant of the try.
   * @returns The new state.
   */
  tried(matched: boolean, now: Date): AcceptanceCode {
    return new AcceptanceCode(
      this.id,
      this.homeTenantId,
      this.userId,
      this.versionId,
      this.codeHash,
      this.expiresAt,
      matched ? this.attempts : this.attempts + 1,
      matched ? now : null,
    );
  }
}
