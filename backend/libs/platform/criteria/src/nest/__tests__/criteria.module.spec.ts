import { Test } from '@nestjs/testing';
import { CursorCodec } from '../../cursor-codec.ts';
import { IdCursor } from '../../id-cursor.ts';
import { CriteriaModule } from '../criteria.module.ts';

describe('CriteriaModule', () => {
  it('provides one codec and an IdCursor that reads what it writes', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CriteriaModule],
    }).compile();

    const cursors = moduleRef.get(IdCursor);

    expect(moduleRef.get(CursorCodec)).toBeInstanceOf(CursorCodec);
    expect(cursors.idOf(cursors.after('last-id'))).toBe('last-id');
    await moduleRef.close();
  });

  it('writes unsigned cursors that hold only the id', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CriteriaModule],
    }).compile();

    const token = moduleRef.get(IdCursor).after('last-id');

    expect(
      JSON.parse(Buffer.from(token, 'base64url').toString('utf8')),
    ).toEqual({ v: [], i: 'last-id' });
    await moduleRef.close();
  });
});
