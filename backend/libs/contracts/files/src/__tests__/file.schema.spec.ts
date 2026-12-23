import { FilesLimits } from '../constants/files.constants.ts';
import { RecordClass } from '../enums/files.enum.ts';
import {
  CreateUploadIntentRequestSchema,
  StoreDocumentInputSchema,
} from '../schemas/file.schema.ts';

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

describe('StoreDocumentInputSchema', () => {
  const document = {
    tenantId: '0190f2a4-7b3c-7d4e-8f00-000000000001',
    createdBy: {
      userId: '0190f2a4-7b3c-7d4e-8f00-000000000002',
      homeTenantId: '0190f2a4-7b3c-7d4e-8f00-000000000001',
    },
    fileName: 'invoices-2026-11.json',
    contentType: 'application/json',
    contentBase64: 'e30=',
  };

  it('takes the lock in days or by kind of record', () => {
    expect(
      StoreDocumentInputSchema.safeParse({ ...document, lockDays: 30 }).success,
    ).toBe(true);
    expect(
      StoreDocumentInputSchema.safeParse({
        ...document,
        recordClass: RecordClass.AccountingSupport,
      }).success,
    ).toBe(true);
  });

  it('refuses a document with both locks or with none', () => {
    expect(StoreDocumentInputSchema.safeParse(document).success).toBe(false);
    expect(
      StoreDocumentInputSchema.safeParse({
        ...document,
        lockDays: 30,
        recordClass: RecordClass.TaxRecord,
      }).success,
    ).toBe(false);
  });
});
