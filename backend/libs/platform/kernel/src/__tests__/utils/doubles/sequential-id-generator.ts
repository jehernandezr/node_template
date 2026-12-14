import type { Id } from '../../../ids/id.ts';
import { UuidV7IdGenerator } from '../../../ids/uuid-v7-id-generator.ts';
import { FixedClock } from './fixed-clock.ts';
import { SequentialRandomSource } from './sequential-random-source.ts';

/**
 * Deterministic UUIDv7 generator for tests: the production `UuidV7IdGenerator` on a fixed clock and on a random
 * source whose bytes change on every call. Every run gives the same valid, ordered ids, all stamped with the clock's
 * instant.
 */
export class SequentialIdGenerator extends UuidV7IdGenerator {
  /**
   * @param at Instant stamped in the ids; by default the start of `FixedClock`.
   */
  constructor(private readonly at: Date = new FixedClock().now()) {
    super(new FixedClock(at), new SequentialRandomSource());
  }

  /**
   * The id this generator gives on its `position`-th call, without advancing it: for tests that name several
   * records by their order (the first saga, the second saga).
   * @param position Call number, from 1.
   * @returns That id.
   */
  nth(position: number): Id {
    const replay = new SequentialIdGenerator(this.at);
    let id = replay.next();
    for (let call = 1; call < position; call += 1) {
      id = replay.next();
    }
    return id;
  }
}
