import { encodeBase32 } from '../base32.ts';

const RFC_4648_VECTORS: Array<[string, string]> = [
  ['', ''],
  ['f', 'MY'],
  ['fo', 'MZXQ'],
  ['foo', 'MZXW6'],
  ['foob', 'MZXW6YQ'],
  ['fooba', 'MZXW6YTB'],
  ['foobar', 'MZXW6YTBOI'],
];

describe('encodeBase32', () => {
  it.each(RFC_4648_VECTORS)(
    'encodes %j like RFC 4648 without padding',
    (text, expected) => {
      expect(encodeBase32(Buffer.from(text))).toBe(expected);
    },
  );
});
