/** Who a model call runs for, so its usage is charged to the right tenant and user. */
export interface AiCallContext {
  readonly tenantId: string;
  readonly userId: string | null;
}
