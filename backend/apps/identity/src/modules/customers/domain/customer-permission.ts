/** A permission of the business catalog, such as `orders:place`. */
export interface CustomerPermission {
  readonly id: string;
  readonly tenantId: string;
  readonly key: string;
  readonly description: string;
}
