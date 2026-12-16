/** A group of customers. A group for every customer holds all of them without members. */
export interface CustomerGroup {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly everyCustomer: boolean;
  readonly version?: number;
}
