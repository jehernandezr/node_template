import { FileRejection, FileStatus } from '@contracts/files';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { FileRecord } from '../file-record.ts';

describe('FileRecord', () => {
  const ids = new SequentialIdGenerator();
  const clock = new FixedClock();
  const author = {
    userId: ids.next().toString(),
    homeTenantId: ids.next().toString(),
  };

  function pending(): FileRecord {
    return FileRecord.create({
      id: ids.next().toString(),
      fileName: 'march.pdf',
      contentType: 'application/pdf',
      size: 2048,
      createdBy: author,
      now: clock.now(),
    });
  }

  it('starts pending and keys its bytes under the tenant', () => {
    const record = pending();

    expect(record.status).toBe(FileStatus.PendingUpload);
    expect(record.storageKey('t1')).toBe(`t1/${record.id}`);
  });

  it('waits for its malware scan when the upload has the declared size and type', () => {
    const record = pending();

    expect(
      record.complete({ size: 2048, contentType: 'application/pdf' }),
    ).toBe(true);

    expect(record.status).toBe(FileStatus.Scanning);
    expect(record.snapshot().readyAt).toBeUndefined();
  });

  it('becomes ready once the scan finds the bytes clean', () => {
    const record = pending();
    record.complete({ size: 2048, contentType: 'application/pdf' });

    expect(record.settleScan(true, clock.now())).toBe(true);

    expect(record.snapshot()).toMatchObject({
      status: FileStatus.Ready,
      readyAt: clock.now(),
    });
    expect(record.rejection).toBeNull();
  });

  it('is rejected for malware when the scan does not find the bytes clean', () => {
    const record = pending();
    record.complete({ size: 2048, contentType: 'application/pdf' });

    record.settleScan(false, clock.now());

    expect(record.status).toBe(FileStatus.Rejected);
    expect(record.rejection).toBe(FileRejection.Malware);
    expect(record.settleScan(true, clock.now())).toBe(false);
  });

  it.each([
    [{ size: 2047, contentType: 'application/pdf' }],
    [{ size: 2048, contentType: 'image/png' }],
  ])('is rejected when the upload differs: %j', (uploaded) => {
    const record = pending();

    record.complete(uploaded);

    expect(record.status).toBe(FileStatus.Rejected);
    expect(record.rejection).toBe(FileRejection.Mismatch);
    expect(record.snapshot().readyAt).toBeUndefined();
  });

  it('does not change once accepted or rejected', () => {
    const record = pending();
    record.complete({ size: 1, contentType: 'application/pdf' });

    expect(
      record.complete({ size: 2048, contentType: 'application/pdf' }),
    ).toBe(false);
    expect(record.status).toBe(FileStatus.Rejected);
  });
});
