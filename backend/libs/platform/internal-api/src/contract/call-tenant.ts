/** Reads the tenant an internal call's input names at its top level. */
export class CallTenant {
  /**
   * The top-level `tenantId` of an input, when it is a non-empty string.
   * @param input Call input.
   * @returns The tenant, or `null` when the input names none.
   */
  static of(input: unknown): string | null {
    if (typeof input !== 'object' || input === null || !('tenantId' in input)) {
      return null;
    }
    const tenantId: unknown = input.tenantId;
    return typeof tenantId === 'string' && tenantId !== '' ? tenantId : null;
  }
}
