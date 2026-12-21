import type {
  CustomerGuestMode,
  CustomerSignUpMode,
  PlanFeature,
  TenantKind,
  TenantLifecycle,
} from '@contracts/identity';

/** Read-only view of a tenant. */
export interface TenantSnapshot {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly region: string;
  readonly kind: TenantKind;
  readonly status: TenantLifecycle;
  readonly customerSignUp: CustomerSignUpMode;
  readonly customerGuests: CustomerGuestMode;
  readonly customerGuestRetentionDays: number | null;
  readonly pinnedApiVersion?: string;
  readonly planFeatures?: readonly PlanFeature[];
}
