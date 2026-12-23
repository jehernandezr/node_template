import { FieldKind } from '../codecs/field-kind.enum.ts';
import { FixedWidthCodec } from '../codecs/fixed-width-codec.ts';
import { IntegrationErrorCode } from '../errors/integration-error-code.enum.ts';

const codec = new FixedWidthCodec([
  { name: 'kind', kind: FieldKind.Digits, length: 1 },
  { name: 'account', kind: FieldKind.Text, length: 10 },
  { name: 'amount', kind: FieldKind.Amount, length: 8 },
  { name: 'day', kind: FieldKind.Date, length: 8 },
]);

describe('FixedWidthCodec', () => {
  const record = {
    kind: 6,
    account: 'ACC-42',
    amount: -12_345,
    day: '2026-03-10',
  };

  it('writes each field at its position and reads it back', () => {
    const line = codec.encode(record);

    expect(line).toBe('6ACC-42    0012345-20260310');
    expect(codec.decode(line)).toEqual(record);
  });

  it('writes a file in CRLF and reads either ending', () => {
    const file = codec.encodeAll([record, { ...record, amount: 500 }]);

    expect(file.split('\r\n')).toHaveLength(3);
    expect(codec.decodeAll(file.replaceAll('\r\n', '\n'))).toEqual([
      record,
      { ...record, amount: 500 },
    ]);
  });

  it('refuses a value that does not fit its field', () => {
    expect(() =>
      codec.encode({ ...record, account: 'A-VERY-LONG-ACCOUNT' }),
    ).toThrow(
      expect.objectContaining({ code: IntegrationErrorCode.FieldOverflow }),
    );
    expect(() => codec.encode({ ...record, kind: 12 })).toThrow(
      expect.objectContaining({ code: IntegrationErrorCode.FieldOverflow }),
    );
    expect(() => codec.encode({ ...record, day: '10/03/2026' })).toThrow(
      expect.objectContaining({ code: IntegrationErrorCode.FieldOverflow }),
    );
  });

  it('names the line of a record that does not follow the layout', () => {
    const good = codec.encode(record);

    expect(() => codec.decodeAll(`${good}\r\n${good.slice(1)}\r\n`)).toThrow(
      expect.objectContaining({
        code: IntegrationErrorCode.MalformedRecord,
        message: expect.stringContaining('line 2'),
      }),
    );
    expect(() => codec.decode(`X${good.slice(1)}`)).toThrow(
      expect.objectContaining({ code: IntegrationErrorCode.MalformedRecord }),
    );
  });
});
