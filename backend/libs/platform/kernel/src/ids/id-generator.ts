import type { Id } from './id.ts';

/** Port for generating identifiers. */
export abstract class IdGenerator {
  /**
   * Generates a new UUIDv7.
   * @returns The id.
   */
  abstract next(): Id;
}
