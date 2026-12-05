/** The tenant an entry opens, and the actor that acts on it when the entry knows one. */
export interface TenantContextInit {
  readonly tenantId: string;
  readonly actorId?: string;
}
