/** Reads the tenant an internal operation's input names at its top level. */
export class OperationTenant {
  /**
   * The top-level `tenantId` of an input, when it is a non-empty string.
   * @param input Operation input.
   * @returns The tenant, or `undefined` when the input names none.
   */
  static of(input: unknown): string | undefined {
    if (typeof input !== 'object' || input === null || !('tenantId' in input)) {
      return undefined;
    }
    const tenantId: unknown = input.tenantId;
    return typeof tenantId === 'string' && tenantId !== ''
      ? tenantId
      : undefined;
  }
}
