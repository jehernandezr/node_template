import { Hashes } from '../hashes.ts';

describe('Hashes', () => {
  it.each([
    ['', 0x811c9dc5, '811c9dc5'],
    ['a', 0xe40c292c, 'e40c292c'],
    ['foobar', 0xbf9cf968, 'bf9cf968'],
  ])('hashes %p', (input, expected, hex) => {
    expect(Hashes.fnv1a32(input)).toBe(expected);
    expect(Hashes.fnv1a32Hex(input)).toBe(hex);
  });

  it('hashes the UTF-8 bytes of the string', () => {
    const text = 'ñandú 🦤';
    expect(Hashes.fnv1a32(text)).toBe(
      Hashes.fnv1a32(new TextEncoder().encode(text)),
    );
    expect(Hashes.fnv1a32('ñ')).not.toBe(Hashes.fnv1a32('n'));
  });

  it.each(['x', 'hello world', 'tenant:42', '\u0000'])(
    'returns an unsigned 32-bit integer for %p',
    (input) => {
      const hash = Hashes.fnv1a32(input);
      expect(Number.isInteger(hash)).toBe(true);
      expect(hash).toBeGreaterThanOrEqual(0);
      expect(hash).toBeLessThan(2 ** 32);
    },
  );

  it('pads the hex form to 8 characters', () => {
    expect(Hashes.fnv1a32Hex(new Uint8Array([0x00]))).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe('Hashes.murmur3', () => {
  it('matches the reference vectors', () => {
    expect(Hashes.murmur3('')).toBe(0);
    expect(Hashes.murmur3('ab')).toBe(0x9bbfd75f);
    expect(Hashes.murmur3('hello')).toBe(0x248bfa47);
    expect(
      Hashes.murmur3('The quick brown fox jumps over the lazy dog', 0x9747b28c),
    ).toBe(0x2fa826cd);
  });

  it('changes with the seed', () => {
    expect(Hashes.murmur3('item', 1)).not.toBe(Hashes.murmur3('item', 2));
  });
});

describe('Hashes.mix32', () => {
  it('spreads close inputs far apart', () => {
    expect(Hashes.mix32(0)).toBe(0);
    expect(Math.abs(Hashes.mix32(1) - Hashes.mix32(2))).toBeGreaterThan(
      2 ** 24,
    );
  });
});
