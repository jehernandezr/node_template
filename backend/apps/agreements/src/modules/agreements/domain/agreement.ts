import {
  AgreementChange,
  AgreementRequirement,
  AgreementsErrorCode,
  type AgreementDefinition,
  type AgreementVersionInput,
} from '@contracts/agreements';
import { DurationMs } from '@platform/kernel';
import type { Acceptance } from './acceptance.ts';
import type { AgreementSubjectContext } from './agreement-subject-context.ts';
import type { AgreementVersion } from './agreement-version.ts';
import { AgreementsError } from './agreements.error.ts';
import { AudienceRule } from './audience-rule.ts';
import type { PendingVersion } from './pending-version.ts';

/**
 * A document a person or a tenant accepts, with its immutable versions oldest first. The version in force is the
 * latest that took effect; an acceptance holds until a later major version takes effect. A blocking agreement never
 * accepted blocks at once; once accepted, a new major version blocks only when its grace period ends.
 */
export class Agreement {
  private constructor(
    readonly id: string,
    readonly definition: AgreementDefinition,
    private readonly history: AgreementVersion[],
  ) {}

  /**
   * An agreement without versions yet.
   * @param id Its id.
   * @param definition Key, type, subject, requirement, revocability and title.
   * @returns The agreement.
   */
  static create(id: string, definition: AgreementDefinition): Agreement {
    return new Agreement(id, definition, []);
  }

  /**
   * An agreement as it was stored.
   * @param id Its id.
   * @param definition Its stable part.
   * @param versions Its versions, in any order.
   * @returns The agreement.
   */
  static restore(
    id: string,
    definition: AgreementDefinition,
    versions: readonly AgreementVersion[],
  ): Agreement {
    return new Agreement(
      id,
      definition,
      [...versions].sort((a, b) => a.version - b.version),
    );
  }

  /** Its versions, oldest first. */
  get versions(): readonly AgreementVersion[] {
    return this.history;
  }

  /**
   * Whether a definition describes this agreement: only the title may change.
   * @param definition Definition of a publish call.
   * @returns Whether it matches.
   */
  sameAs(definition: AgreementDefinition): boolean {
    const own = this.definition;
    return (
      own.key === definition.key &&
      own.type === definition.type &&
      own.subject === definition.subject &&
      own.requirement === definition.requirement &&
      own.revocable === definition.revocable &&
      own.method === definition.method
    );
  }

  /**
   * Appends a version. The first one is always major, whatever it says.
   * @param id Id of the new version.
   * @param input Document, hash, language, effective date, change, grace and audiences.
   * @param now Publication instant.
   * @returns The new version.
   * @throws AgreementsError `VERSION.OUT_OF_ORDER` if it takes effect before the latest one.
   */
  publish(
    id: string,
    input: AgreementVersionInput,
    now: Date,
  ): AgreementVersion {
    const latest = this.history.at(-1);
    const effectiveAt = new Date(input.effectiveAt);
    if (latest !== undefined && effectiveAt < latest.effectiveAt) {
      throw new AgreementsError(AgreementsErrorCode.VersionOutOfOrder);
    }
    const version: AgreementVersion = {
      id,
      agreementId: this.id,
      version: (latest?.version ?? 0) + 1,
      fileId: input.fileId,
      sha256: input.sha256,
      language: input.language,
      effectiveAt,
      change: latest === undefined ? AgreementChange.Major : input.change,
      graceDays: input.graceDays,
      audiences: input.audiences,
      publishedAt: now,
    };
    this.history.push(version);
    return version;
  }

  /**
   * The version in force: the latest that took effect.
   * @param now Instant.
   * @returns The version, or `null` before the first takes effect.
   */
  current(now: Date): AgreementVersion | null {
    return Agreement.latest(this.history, (v) => v.effectiveAt <= now);
  }

  /**
   * The version an acceptance must reach to hold: the latest major one in force.
   * @param now Instant.
   * @returns The version, or `null` before the first takes effect.
   */
  required(now: Date): AgreementVersion | null {
    return Agreement.latest(
      this.history,
      (v) => v.effectiveAt <= now && v.change === AgreementChange.Major,
    );
  }

  /**
   * What the subject still has to accept.
   * @param subject Person and active tenant.
   * @param accepted The acceptance in force with the highest version, or `null`.
   * @param now Instant.
   * @returns The version in force to accept, or `null` when nothing is pending or it does not apply.
   */
  pending(
    subject: AgreementSubjectContext,
    accepted: Acceptance | null,
    now: Date,
  ): PendingVersion | null {
    const current = this.current(now);
    const required = this.required(now);
    if (
      current === null ||
      required === null ||
      !AudienceRule.applies(current.audiences, subject) ||
      (accepted !== null && accepted.version >= required.version)
    ) {
      return null;
    }
    if (this.definition.requirement === AgreementRequirement.Optional) {
      return { version: current, blocking: false, dueAt: null };
    }
    if (accepted === null) {
      return { version: current, blocking: true, dueAt: null };
    }
    const dueAt = new Date(
      required.effectiveAt.getTime() + required.graceDays * DurationMs.Day,
    );
    return { version: current, blocking: now >= dueAt, dueAt };
  }

  private static latest(
    versions: readonly AgreementVersion[],
    match: (version: AgreementVersion) => boolean,
  ): AgreementVersion | null {
    return [...versions].reverse().find(match) ?? null;
  }
}
