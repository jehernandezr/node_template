import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { CriteriaErrorCode } from '../errors/criteria-error-code.enum.ts';
import { CursorCodec } from '../cursor-codec.ts';
import { IdCursor } from '../id-cursor.ts';

const ids = new SequentialIdGenerator();

const ID = ids.next().toString();

describe('IdCursor', () => {
  it('reads back the id of the cursor it wrote', () => {
    const cursors = new IdCursor(new CursorCodec());

    expect(cursors.idOf(cursors.after(ID))).toBe(ID);
  });

  it('writes nothing but the id into the token', () => {
    const token = new IdCursor(new CursorCodec()).after(ID);

    expect(
      JSON.parse(Buffer.from(token, 'base64url').toString('utf8')),
    ).toEqual({ v: [], i: ID });
  });

  it('has no id for the first page', () => {
    expect(new IdCursor(new CursorCodec()).idOf(undefined)).toBeNull();
  });

  it('rejects a cursor signed with another secret', () => {
    const issued = new IdCursor(new CursorCodec('first-signing-value')).after(
      ID,
    );

    expect(() =>
      new IdCursor(new CursorCodec('second-signing-value')).idOf(issued),
    ).toThrow(
      expect.objectContaining({ code: CriteriaErrorCode.InvalidValue }),
    );
  });

  it('rejects a malformed cursor', () => {
    expect(() => new IdCursor(new CursorCodec()).idOf('%%')).toThrow(
      expect.objectContaining({ code: CriteriaErrorCode.InvalidValue }),
    );
  });
});
