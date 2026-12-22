import { FilesLimits } from '../constants/files.constants.ts';
import { CreateUploadIntentRequestSchema } from '../schemas/file.schema.ts';

describe('CreateUploadIntentRequestSchema', () => {
  const sha256 = 'n4bQgYhMfWWaL+qgxVrQFaO/TxsrC4Is0V1sFbDwCgg=';
  const request = (size: number, withSum: boolean) => ({
    fileName: 'video.mp4',
    contentType: 'video/mp4',
    size,
    ...(withSum ? { sha256 } : {}),
  });

  it('takes a checksum on a file that goes up in one link', () => {
    expect(
      CreateUploadIntentRequestSchema.safeParse(
        request(FilesLimits.singleUploadMaxBytes, true),
      ).success,
    ).toBe(true);
  });

  it('refuses a checksum on a file that goes up in parts', () => {
    const parsed = CreateUploadIntentRequestSchema.safeParse(
      request(FilesLimits.singleUploadMaxBytes + 1, true),
    );

    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.path).toEqual(['sha256']);
  });

  it('takes a file up to the largest size without a checksum', () => {
    expect(
      CreateUploadIntentRequestSchema.safeParse(
        request(FilesLimits.maxFileBytes, false),
      ).success,
    ).toBe(true);
    expect(
      CreateUploadIntentRequestSchema.safeParse(
        request(FilesLimits.maxFileBytes + 1, false),
      ).success,
    ).toBe(false);
  });

  it('splits the largest file in no more parts than an intent may list', () => {
    expect(
      Math.ceil(FilesLimits.maxFileBytes / FilesLimits.uploadPartBytes),
    ).toBe(FilesLimits.maxUploadParts);
  });
});
