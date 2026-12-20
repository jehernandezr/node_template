import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { EphemeralStore } from '../../../shared/ephemeral/ephemeral-store.ts';
import type { CustomerPhoneCodePurpose } from '../../../shared/enums/customer-phone-code-purpose.enum.ts';
import { IdentityCacheKey } from '../../../shared/enums/identity-cache-key.enum.ts';
import { CustomerPhoneCodes } from '../ports/customer-phone-codes.ts';
import type { PendingPhoneCode } from '../domain/pending-phone-code.ts';

const PendingPhoneCodeSchema = z.object({
  customerId: z.string(),
  phone: z.string(),
  codeHash: z.string(),
});

/**
 * Codes in Valkey. The attempt counter is an atomic `INCR` and single use is a `GETDEL` of the code: both are
 * server-side, so two replicas do not race.
 */
@Injectable()
export class EphemeralCustomerPhoneCodes extends CustomerPhoneCodes {
  constructor(private readonly store: EphemeralStore) {
    super();
  }

  override async issue(
    purpose: CustomerPhoneCodePurpose,
    key: string,
    code: PendingPhoneCode,
    ttlMs: number,
  ): Promise<void> {
    await this.store.delete(this.attemptsKey(purpose, key));
    await this.store.set(
      this.codeKey(purpose, key),
      JSON.stringify(code),
      ttlMs,
    );
  }

  override async find(
    purpose: CustomerPhoneCodePurpose,
    key: string,
  ): Promise<PendingPhoneCode | null> {
    const raw = await this.store.get(this.codeKey(purpose, key));
    if (raw === null) {
      return null;
    }
    const parsed = PendingPhoneCodeSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  }

  override async attempt(
    purpose: CustomerPhoneCodePurpose,
    key: string,
  ): Promise<number> {
    const ttl = (await this.store.remainingMs(this.codeKey(purpose, key))) ?? 1;
    return this.store.increment(this.attemptsKey(purpose, key), ttl);
  }

  override async consume(
    purpose: CustomerPhoneCodePurpose,
    key: string,
  ): Promise<boolean> {
    return (await this.store.take(this.codeKey(purpose, key))) !== null;
  }

  override countRequest(
    purpose: CustomerPhoneCodePurpose,
    key: string,
    windowMs: number,
  ): Promise<number> {
    return this.store.increment(
      [IdentityCacheKey.CustomerPhoneCodeRate, purpose, key].join(':'),
      windowMs,
    );
  }

  private codeKey(purpose: CustomerPhoneCodePurpose, key: string): string {
    return [IdentityCacheKey.CustomerPhoneCode, purpose, key].join(':');
  }

  private attemptsKey(purpose: CustomerPhoneCodePurpose, key: string): string {
    return [IdentityCacheKey.CustomerPhoneCode, purpose, key, 'attempts'].join(
      ':',
    );
  }
}
