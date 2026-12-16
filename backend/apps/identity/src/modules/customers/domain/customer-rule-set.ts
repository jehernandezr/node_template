/** A named set of permissions of the business catalog, granted as a whole. */
export interface CustomerRuleSet {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly permissions: readonly string[];
  readonly version?: number;
}
