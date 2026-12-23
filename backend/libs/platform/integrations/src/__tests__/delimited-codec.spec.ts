import { DelimitedCodec } from '../codecs/delimited-codec.ts';
import { FieldKind } from '../codecs/field-kind.enum.ts';
import { IntegrationErrorCode } from '../errors/integration-error-code.enum.ts';

const fields = [
  { name: 'reference', kind: FieldKind.Text, length: 0 },
  { name: 'amount', kind: FieldKind.Amount, length: 0 },
  { name: 'day', kind: FieldKind.Date, length: 0 },
];

describe('DelimitedCodec', () => {
  const codec = new DelimitedCodec(fields, { delimiter: ';', header: true });

  it('quotes a field with the delimiter, a quote or a line break and reads it back', () => {
    const records = [
      { reference: 'plain', amount: 1_000, day: '2026-03-10' },
      { reference: 'a;b "c"\nd', amount: -25, day: '2026-03-11' },
    ];

    const file = codec.encodeAll(records);

    expect(file).toBe(
      'reference;amount;day\r\nplain;1000;20260310\r\n"a;b ""c""\nd";-25;20260311\r\n',
    );
    expect(codec.decodeAll(file)).toEqual(records);
  });

  it('reads a file without a header and an empty last field', () => {
    const bare = new DelimitedCodec(
      [
        { name: 'reference', kind: FieldKind.Text, length: 0 },
        { name: 'note', kind: FieldKind.Text, length: 0 },
      ],
      { delimiter: ',', header: false },
    );

    expect(bare.decodeAll('one,\ntwo,x')).toEqual([
      { reference: 'one', note: '' },
      { reference: 'two', note: 'x' },
    ]);
  });

  it.each([
    ['another header', 'ref;amount;day\r\n'],
    ['a missing field', 'reference;amount;day\r\nplain;1000\r\n'],
    ['an unclosed quote', 'reference;amount;day\r\n"plain;1000;20260310\r\n'],
    ['a malformed amount', 'reference;amount;day\r\nplain;1.5;20260310\r\n'],
  ])('refuses %s', (_reason, file) => {
    expect(() => codec.decodeAll(file)).toThrow(
      expect.objectContaining({ code: IntegrationErrorCode.MalformedRecord }),
    );
  });
});
