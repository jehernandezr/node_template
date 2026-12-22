/** The person and their active tenant, as an audience sees them. */
export interface AgreementSubjectContext {
  readonly tenantId: string;
  readonly userId: string;
  readonly homeTenantId: string;
  readonly roles: readonly string[];
  readonly region: string;
}
