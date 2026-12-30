import {
  CustomerGuestMode,
  CustomerSignUpMode,
  TenantKind,
  TenantLifecycle,
  type PlanFeature,
} from '@contracts/identity';

/** Full state of a tenant, as it is stored. */
export interface TenantState {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly region: string;
  readonly kind: TenantKind;
  readonly status: TenantLifecycle;
  /** Why its status last changed, as the operator gave it, or `null`. */
  readonly statusReason: string | null;
  /** Whether the business's customers may create their own accounts. */
  readonly customerSignUp: CustomerSignUpMode;
  /** Whether people may buy from the business as guests, without an account. */
  readonly customerGuests: CustomerGuestMode;
  /** Days the email and name of an unclaimed guest are kept, or `null` to keep them. */
  readonly customerGuestRetentionDays: number | null;
  readonly pinnedApiVersion?: string;
  /** Features of the current plan according to billing; when empty, those of the tenant type. */
  readonly planFeatures?: readonly PlanFeature[];
  /** When billing decided the stored features: an earlier change that arrives late does not overwrite them. */
  readonly planChangedAt?: Date;
  readonly version?: number;
}

/** A tenant: the organization (or the shared space) that owns the business data. */
export class Tenant {
  private constructor(private state: TenantState) {}

  /**
   * Newly created tenant, in provisioning until it is activated, with customer sign-up and guests closed.
   * @param state Tenant data.
   * @returns The tenant.
   */
  static provision(
    state: Omit<
      TenantState,
      | 'status'
      | 'statusReason'
      | 'customerSignUp'
      | 'customerGuests'
      | 'customerGuestRetentionDays'
      | 'version'
    >,
  ): Tenant {
    return new Tenant({
      ...state,
      status: TenantLifecycle.Provisioning,
      statusReason: null,
      customerSignUp: CustomerSignUpMode.Closed,
      customerGuests: CustomerGuestMode.Closed,
      customerGuestRetentionDays: null,
    });
  }

  /**
   * Rebuilds a tenant from its state.
   * @param state Stored tenant.
   * @returns The tenant.
   */
  static rehydrate(state: TenantState): Tenant {
    return new Tenant(state);
  }

  /** UUIDv7 that identifies the tenant, the key every shard routes by. */
  get id(): string {
    return this.state.id;
  }

  /**
   * Copies the tenant state.
   * @returns The tenant state.
   */
  snapshot(): TenantState {
    return this.state;
  }

  /**
   * Saves the features billing decided at `changedAt`. Returns `false` if it already has a later
   * decision; repeating the same decision applies it again, so whoever retries it completes its effect.
   * @param features Features of the plan.
   * @param changedAt Instant of the decision.
   * @returns Whether it applied.
   */
  applyPlan(features: readonly PlanFeature[], changedAt: Date): boolean {
    const current = this.state.planChangedAt;
    if (current !== undefined && changedAt.getTime() < current.getTime()) {
      return false;
    }
    this.state = {
      ...this.state,
      planFeatures: [...features],
      planChangedAt: changedAt,
    };
    return true;
  }

  /**
   * Tells whether the tenant is active.
   * @returns `true` when active.
   */
  isActive(): boolean {
    return this.state.status === TenantLifecycle.Active;
  }

  /**
   * Activates a provisioned tenant.
   * Returns `false` if it was not in provisioning.
   * @returns Whether it changed.
   */
  activate(): boolean {
    return this.move(TenantLifecycle.Provisioning, TenantLifecycle.Active);
  }

  /**
   * Returns an active tenant to provisioning, the reversal of `activate`.
   * Returns `false` if it was not active.
   * @returns Whether it changed.
   */
  deactivate(): boolean {
    return this.move(TenantLifecycle.Active, TenantLifecycle.Provisioning);
  }

  /**
   * Suspends the tenant and keeps why.
   * Returns `false` if it was not active: the operation is idempotent.
   * @param reason Why it is suspended, or `null`.
   * @returns Whether it changed.
   */
  suspend(reason: string | null = null): boolean {
    return this.move(TenantLifecycle.Active, TenantLifecycle.Suspended, reason);
  }

  /**
   * Reactivates a suspended tenant and keeps why.
   * Returns `false` if it was not suspended.
   * @param reason Why it is reactivated, or `null`.
   * @returns Whether it changed.
   */
  reactivate(reason: string | null = null): boolean {
    return this.move(TenantLifecycle.Suspended, TenantLifecycle.Active, reason);
  }

  /**
   * Whether the tenant can close for good: an organization that is suspended or already being deleted.
   * @returns `true` when it can close.
   */
  isClosable(): boolean {
    return (
      this.state.kind === TenantKind.Organization &&
      (this.state.status === TenantLifecycle.Suspended ||
        this.state.status === TenantLifecycle.Deleting)
    );
  }

  /**
   * Marks a suspended tenant as being deleted and keeps why.
   * Returns `false` if it was not suspended: the operation is idempotent.
   * @param reason Why it closes, or `null`.
   * @returns Whether it changed.
   */
  beginDeletion(reason: string | null = null): boolean {
    return this.move(
      TenantLifecycle.Suspended,
      TenantLifecycle.Deleting,
      reason,
    );
  }

  /**
   * Returns a tenant being deleted to suspended, the reversal of `beginDeletion`.
   * Returns `false` if it was not being deleted.
   * @returns Whether it changed.
   */
  cancelDeletion(): boolean {
    return this.move(TenantLifecycle.Deleting, TenantLifecycle.Suspended);
  }

  /**
   * Only a tenant being provisioned can be discarded: it has no business data.
   * @returns `true` while provisioning.
   */
  canBeDiscarded(): boolean {
    return this.state.status === TenantLifecycle.Provisioning;
  }

  /**
   * Renames the tenant.
   * @param name New name.
   */
  rename(name: string): void {
    this.state = { ...this.state, name };
  }

  /**
   * Opens or closes the sign-up of the business's customers.
   * @param mode New sign-up mode.
   */
  changeCustomerSignUp(mode: CustomerSignUpMode): void {
    this.state = { ...this.state, customerSignUp: mode };
  }

  /**
   * Opens or closes the business to guests, who buy without an account.
   * @param mode New guest mode.
   */
  changeCustomerGuests(mode: CustomerGuestMode): void {
    this.state = { ...this.state, customerGuests: mode };
  }

  /**
   * Sets how long the email and name of a guest nobody claimed are kept.
   * @param days Days to keep them, or `null` to keep them for good.
   */
  changeCustomerGuestRetention(days: number | null): void {
    this.state = { ...this.state, customerGuestRetentionDays: days };
  }

  private move(
    from: TenantLifecycle,
    to: TenantLifecycle,
    reason: string | null = null,
  ): boolean {
    if (this.state.status !== from) {
      return false;
    }
    this.state = { ...this.state, status: to, statusReason: reason };
    return true;
  }
}
