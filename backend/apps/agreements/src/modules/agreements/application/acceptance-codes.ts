import { Injectable } from '@nestjs/common';
import { AgreementsErrorCode, AgreementsLimits } from '@contracts/agreements';
import type { UserRef } from '@contracts/platform';
import { Clock, IdGenerator, RandomSource } from '@platform/kernel';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AcceptanceCode } from '../domain/acceptance-code.ts';
import { AgreementsError } from '../domain/agreements.error.ts';
import { AcceptanceCodeMailer } from '../ports/acceptance-code-mailer.ts';
import { AcceptanceCodeStore } from '../ports/acceptance-code-store.ts';

/** Issues the codes that accept an agreement and spends them; only a SHA-256 of each code is stored. */
@Injectable()
export class AcceptanceCodes {
  constructor(
    private readonly store: AcceptanceCodeStore,
    private readonly mailer: AcceptanceCodeMailer,
    private readonly ids: IdGenerator,
    private readonly random: RandomSource,
    private readonly clock: Clock,
  ) {}

  /**
   * Creates a code for a version and emails it to the person.
   * @param user Person and home tenant.
   * @param versionId Version the code accepts.
   * @returns The stored code.
   */
  async issue(user: UserRef, versionId: string): Promise<AcceptanceCode> {
    const id = this.ids.next().toString();
    const digits = this.digits();
    const code = AcceptanceCode.issue({
      id,
      homeTenantId: user.homeTenantId,
      userId: user.userId,
      versionId,
      codeHash: AcceptanceCodes.hashOf(id, digits),
      now: this.clock.now(),
    });
    await this.store.forUser(user).add(code);
    await this.mailer.send(user, id, digits);
    return code;
  }

  /**
   * Spends a code on a version: a wrong try counts against it, a right one uses it up.
   * @param user Person and home tenant.
   * @param versionId Version being accepted.
   * @param proof Code id and digits the person sent.
   * @throws AgreementsError `CODE.INVALID` if it is unknown, for another version, expired, used, out of tries or wrong.
   */
  async spend(
    user: UserRef,
    versionId: string,
    proof: { readonly codeId: string; readonly code: string },
  ): Promise<void> {
    const store = this.store.forUser(user);
    const code = await store.find(proof.codeId);
    const now = this.clock.now();
    if (code === null || !code.usableFor(versionId, now)) {
      throw new AgreementsError(AgreementsErrorCode.CodeInvalid);
    }
    const matched = AcceptanceCodes.same(
      code.codeHash,
      AcceptanceCodes.hashOf(code.id, proof.code),
    );
    await store.save(code.tried(matched, now));
    if (!matched) {
      throw new AgreementsError(AgreementsErrorCode.CodeInvalid);
    }
  }

  private digits(): string {
    let code = '';
    while (code.length < AgreementsLimits.codeLength) {
      for (const byte of this.random.bytes(AgreementsLimits.codeLength * 2)) {
        if (byte < 250 && code.length < AgreementsLimits.codeLength) {
          code += String(byte % 10);
        }
      }
    }
    return code;
  }

  private static hashOf(codeId: string, code: string): string {
    return createHash('sha256').update(`${codeId}:${code}`).digest('hex');
  }

  private static same(a: string, b: string): boolean {
    return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  }
}
