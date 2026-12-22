import { Injectable } from '@nestjs/common';
import { AgreementSubject } from '@contracts/agreements';
import type { Acceptance } from '../domain/acceptance.ts';
import type { AgreementSubjectContext } from '../domain/agreement-subject-context.ts';
import type { AcceptanceStore } from '../ports/acceptance-store.ts';
import { TenantAcceptanceStore } from '../ports/tenant-acceptance-store.ts';
import { UserAcceptanceStore } from '../ports/user-acceptance-store.ts';

/** The acceptance store of each subject of a request: the person's, in their home shard, and the tenant's. */
@Injectable()
export class SubjectAcceptances {
  constructor(
    private readonly users: UserAcceptanceStore,
    private readonly tenants: TenantAcceptanceStore,
  ) {}

  /**
   * Routes to the person's home shard for a personal agreement, or to the active tenant's for a tenant one.
   * @param subject Person or tenant.
   * @param context Person and active tenant.
   * @returns The routed store.
   */
  storeOf(
    subject: AgreementSubject,
    context: AgreementSubjectContext,
  ): AcceptanceStore {
    return this.storeAt(
      subject,
      SubjectAcceptances.tenantOf(subject, context),
      context.userId,
    );
  }

  /**
   * Routes to the store an acceptance was written to, as its event names it.
   * @param subject Person or tenant.
   * @param tenantId The person's home tenant, or the tenant bound.
   * @param userId The person.
   * @returns The routed store.
   */
  storeAt(
    subject: AgreementSubject,
    tenantId: string,
    userId: string,
  ): AcceptanceStore {
    return subject === AgreementSubject.User
      ? this.users.forUser({ userId, homeTenantId: tenantId })
      : this.tenants.forTenant(tenantId);
  }

  /**
   * The tenant an acceptance is stored under: the person's home tenant, or the active tenant it binds.
   * @param subject Person or tenant.
   * @param context Person and active tenant.
   * @returns The tenant id.
   */
  static tenantOf(
    subject: AgreementSubject,
    context: AgreementSubjectContext,
  ): string {
    return subject === AgreementSubject.User
      ? context.homeTenantId
      : context.tenantId;
  }

  /**
   * The acceptance in force with the highest version of an agreement.
   * @param acceptances Acceptances of the subject.
   * @param agreementId Agreement.
   * @returns The acceptance, or `null`.
   */
  static inForce(
    acceptances: readonly Acceptance[],
    agreementId: string,
  ): Acceptance | null {
    return acceptances.reduce<Acceptance | null>(
      (best, a) =>
        a.agreementId === agreementId &&
        a.revokedAt === null &&
        (best === null || a.version > best.version)
          ? a
          : best,
      null,
    );
  }
}
