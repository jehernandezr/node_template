import type { DiscoveryService, MetadataScanner } from '@nestjs/core';

/** Called for each method of a provider: the instance it belongs to, the method name and the method itself. */
export type ProviderMethodVisitor = (
  instance: object,
  name: string,
  method: unknown,
) => void;

/**
 * Walks the methods of every provider instance, for the explorers that register decorated methods at bootstrap. An
 * instance registered under several tokens (for example with `useExisting`) is walked once.
 */
export class ProviderMethodScanner {
  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
  ) {}

  /**
   * Calls `visit` for each method of each distinct provider instance that has a prototype.
   * @param visit Receives the instance, the method name and the method.
   */
  scan(visit: ProviderMethodVisitor): void {
    const seen = new Set<object>();
    for (const wrapper of this.discovery.getProviders()) {
      const instance: unknown = wrapper.instance;
      if (
        typeof instance !== 'object' ||
        instance === null ||
        seen.has(instance)
      ) {
        continue;
      }
      seen.add(instance);
      const prototype: object | null = Object.getPrototypeOf(instance);
      if (prototype === null) {
        continue;
      }
      for (const name of this.scanner.getAllMethodNames(prototype)) {
        visit(instance, name, (instance as Record<string, unknown>)[name]);
      }
    }
  }
}
