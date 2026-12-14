import { Id } from '../ids/id.ts';
import { UuidV7IdGenerator } from '../ids/uuid-v7-id-generator.ts';
import * as kernel from '../index.ts';
import { FixedClock } from './utils/doubles/fixed-clock.ts';
import * as testing from './utils/index.ts';
import { SequentialIdGenerator } from './utils/doubles/sequential-id-generator.ts';
import { SequentialRandomSource } from './utils/doubles/sequential-random-source.ts';
import { SteppingClock } from './utils/doubles/stepping-clock.ts';

describe('testing entry point', () => {
  it('exports the helpers only from @platform/kernel/test-utils', () => {
    expect(testing.FixedClock).toBe(FixedClock);
    expect(testing.SequentialIdGenerator).toBe(SequentialIdGenerator);
    expect('FixedClock' in kernel).toBe(false);
    expect('SequentialIdGenerator' in kernel).toBe(false);
  });
});

describe('FixedClock', () => {
  it('returns a fixed time, advances it, and sets it', () => {
    const clock = new FixedClock(new Date('2025-01-01T00:00:00.000Z'));
    expect(clock.now().toISOString()).toBe('2025-01-01T00:00:00.000Z');

    clock.advance(1500);
    expect(clock.now().toISOString()).toBe('2025-01-01T00:00:01.500Z');

    clock.set(new Date('2030-05-05T00:00:00.000Z'));
    expect(clock.now().toISOString()).toBe('2030-05-05T00:00:00.000Z');
  });

  it('returns copies so callers cannot mutate the clock', () => {
    const clock = new FixedClock();
    clock.now().setUTCFullYear(1999);
    expect(clock.now().toISOString()).toBe('2025-01-01T00:00:00.000Z');
  });
});

describe('SequentialIdGenerator', () => {
  it('produces distinct, valid UUIDv7 ids in order', () => {
    const gen = new SequentialIdGenerator(new Date('2025-01-01T00:00:00.000Z'));
    const ids = [gen.next(), gen.next(), gen.next()];

    expect(new Set(ids.map(String)).size).toBe(3);
    for (const id of ids) {
      expect(Id.from(id.toString()).equals(id)).toBe(true);
    }
    expect(ids[0]?.toString()).toBe('01941f29-7c00-7000-8000-000000000001');
    expect(ids[2]?.toString()).toBe('01941f29-7c00-7002-8000-000000000003');
    expect(ids.map(String).sort()).toEqual(ids.map(String));
  });

  it('gives the ids of the production generator on a fixed clock and a sequential random source', () => {
    const production = new UuidV7IdGenerator(
      new FixedClock(),
      new SequentialRandomSource(),
    );
    const gen = new SequentialIdGenerator();

    expect([gen.next(), gen.next()].map(String)).toEqual(
      [production.next(), production.next()].map(String),
    );
  });

  it('encodes the given time in the id timestamp', () => {
    const at = new Date('2025-01-01T00:00:00.000Z');
    const id = new SequentialIdGenerator(at).next();
    expect(id.timestamp().getTime()).toBe(at.getTime());
  });

  it('names the id of a given call without advancing', () => {
    const gen = new SequentialIdGenerator();

    const third = gen.nth(3);

    expect(gen.next().toString()).not.toBe(third.toString());
    expect([gen.next(), gen.next()].map(String)).toEqual([
      gen.nth(2).toString(),
      third.toString(),
    ]);
  });
});

describe('SteppingClock', () => {
  it('moves forward by its step on every read', () => {
    const clock = new SteppingClock(5);
    const start = new FixedClock().now().getTime();

    expect([clock.now(), clock.now(), clock.now()].map(Number)).toEqual([
      start,
      start + 5,
      start + 10,
    ]);
  });
});

describe('SequentialRandomSource', () => {
  it('gives distinct bytes on every call, the call number at the end', () => {
    const random = new SequentialRandomSource();

    expect([random.bytes(3), random.bytes(3), random.bytes(2)]).toEqual([
      Uint8Array.from([0, 0, 1]),
      Uint8Array.from([0, 0, 2]),
      Uint8Array.from([0, 3]),
    ]);
  });

  it('carries a call number past one byte into the byte before', () => {
    const random = new SequentialRandomSource();
    for (let call = 0; call < 255; call += 1) {
      random.bytes(2);
    }

    expect(random.bytes(2)).toEqual(Uint8Array.from([1, 0]));
  });
});
