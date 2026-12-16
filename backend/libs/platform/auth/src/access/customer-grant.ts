/** Effective permissions of a customer at its business, keys of the business's own catalog. */
export interface CustomerGrant {
  readonly permissions: readonly string[];
}
