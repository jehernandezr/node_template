import {
  FileRejection,
  FilesErrorCode,
  FilesEvent,
  FileStatus,
  RecordClass,
  FilesLimits,
  type UploadIntent,
} from '@contracts/files';
import { BillingErrorCode, UsageMetric } from '@contracts/billing';
import { FileKeys, MalwareVerdict } from '@platform/files';
import { DurationMs } from '@platform/kernel';
import { FilesHarness } from '../../__tests__/utils/index.ts';

describe('file flow', () => {
  const bytes = new TextEncoder().encode('%PDF-1.7 statement');

  async function intent(
    harness: FilesHarness,
    size = bytes.length,
  ): Promise<UploadIntent> {
    return harness.inTenant(FilesHarness.TENANT, () =>
      harness.createIntent.execute({
        tenantId: FilesHarness.TENANT,
        actor: FilesHarness.ANA,
        fileName: 'statement march.pdf',
        contentType: 'application/pdf',
        size,
      }),
    );
  }

  it('registers a pending file and a PUT link bound to its type and size', async () => {
    const harness = new FilesHarness();

    const created = await intent(harness);

    expect(created.file).toMatchObject({
      fileName: 'statement march.pdf',
      status: FileStatus.PendingUpload,
      size: bytes.length,
      createdBy: FilesHarness.ANA,
    });
    expect(created.upload).toMatchObject({
      method: 'PUT',
      headers: [{ name: 'content-type', value: 'application/pdf' }],
    });
    expect(harness.bus.messages).toEqual([]);
  });

  it('accepts the uploaded bytes, publishes FileReady once and signs a download', async () => {
    const harness = new FilesHarness();
    const created = await intent(harness);
    await harness.client.follow(FilesHarness.signed(created.upload), bytes);

    const ready = await harness.inTenant(FilesHarness.TENANT, () =>
      harness.complete.execute(harness.command(created.file.id)),
    );
    const again = await harness.inTenant(FilesHarness.TENANT, () =>
      harness.complete.execute(harness.command(created.file.id)),
    );
    const link = await harness.inTenant(FilesHarness.TENANT, () =>
      harness.downloadLink.execute(harness.command(created.file.id)),
    );
    const downloaded = await harness.client.follow(FilesHarness.signed(link));

    expect(ready.status).toBe(FileStatus.Ready);
    expect(again).toEqual(ready);
    expect(harness.bus.messages).toEqual([
      {
        type: FilesEvent.FileReady,
        tenantId: FilesHarness.TENANT,
        data: expect.objectContaining({
          fileId: created.file.id,
          size: bytes.length,
          createdBy: FilesHarness.ANA,
        }),
      },
    ]);
    expect(Buffer.from(downloaded.body)).toEqual(Buffer.from(bytes));
    expect(downloaded.headers['content-disposition']).toContain(
      'filename="statement march.pdf"',
    );
  });

  it('answers UPLOAD.MISSING until something is uploaded', async () => {
    const harness = new FilesHarness();
    const created = await intent(harness);

    await expect(
      harness.inTenant(FilesHarness.TENANT, () =>
        harness.complete.execute(harness.command(created.file.id)),
      ),
    ).rejects.toMatchObject({ code: FilesErrorCode.UploadMissing });
  });

  it('rejects a file whose stored bytes differ and deletes them', async () => {
    const harness = new FilesHarness();
    const created = await intent(harness);
    const key = `${FilesHarness.TENANT}/${created.file.id}`;
    await harness.storage.put(
      key,
      new Uint8Array([1, 2, 3]),
      'application/pdf',
    );

    await expect(
      harness.inTenant(FilesHarness.TENANT, () =>
        harness.complete.execute(harness.command(created.file.id)),
      ),
    ).rejects.toMatchObject({ code: FilesErrorCode.UploadMismatch });

    await expect(harness.storage.head(key)).resolves.toBeNull();
    await expect(
      harness.inTenant(FilesHarness.TENANT, () =>
        harness.get.execute(created.file.id),
      ),
    ).resolves.toMatchObject({ status: FileStatus.Rejected });
    await expect(
      harness.inTenant(FilesHarness.TENANT, () =>
        harness.downloadLink.execute(harness.command(created.file.id)),
      ),
    ).rejects.toMatchObject({ code: FilesErrorCode.FileNotReady });
  });

  describe('when the storage reports the object', () => {
    it('accepts the upload the client never completed, once, and publishes FileReady', async () => {
      const harness = new FilesHarness();
      const created = await intent(harness);
      await harness.client.follow(FilesHarness.signed(created.upload), bytes);
      const object = {
        key: `${FilesHarness.TENANT}/${created.file.id}`,
        size: bytes.length,
      };

      const status = await harness.completeStored.execute(object);
      const again = await harness.completeStored.execute(object);
      const completed = await harness.inTenant(FilesHarness.TENANT, () =>
        harness.complete.execute(harness.command(created.file.id)),
      );

      expect(status).toBe(FileStatus.Ready);
      expect(again).toBe(FileStatus.Ready);
      expect(completed.status).toBe(FileStatus.Ready);
      expect(harness.bus.messages.map((message) => message.type)).toEqual([
        FilesEvent.FileReady,
      ]);
    });

    it('rejects bytes that differ without failing the delivery', async () => {
      const harness = new FilesHarness();
      const created = await intent(harness);
      const key = `${FilesHarness.TENANT}/${created.file.id}`;
      await harness.storage.put(
        key,
        new Uint8Array([1, 2, 3]),
        'application/pdf',
      );

      const status = await harness.completeStored.execute({ key, size: 3 });

      expect(status).toBe(FileStatus.Rejected);
      await expect(harness.storage.head(key)).resolves.toBeNull();
    });

    it('ignores an object under a key that names no file of files', async () => {
      const harness = new FilesHarness();
      const created = await intent(harness);

      const results = await Promise.all(
        [
          `${FilesHarness.TENANT}/${created.file.id}/extra`,
          `${FilesHarness.TENANT}/not-an-id`,
          created.file.id,
        ].map((key) => harness.completeStored.execute({ key, size: 1 })),
      );

      expect(results).toEqual([null, null, null]);
      await expect(
        harness.inTenant(FilesHarness.TENANT, () =>
          harness.get.execute(created.file.id),
        ),
      ).resolves.toMatchObject({ status: FileStatus.PendingUpload });
    });

    it('leaves a pending file pending while its object is not there', async () => {
      const harness = new FilesHarness();
      const created = await intent(harness);

      const status = await harness.completeStored.execute({
        key: `${FilesHarness.TENANT}/${created.file.id}`,
        size: bytes.length,
      });

      expect(status).toBe(FileStatus.PendingUpload);
    });
  });

  it('deletes the record and the bytes and publishes FileDeleted', async () => {
    const harness = new FilesHarness();
    const created = await intent(harness);
    const key = `${FilesHarness.TENANT}/${created.file.id}`;
    await harness.storage.put(key, bytes, 'application/pdf');

    await harness.inTenant(FilesHarness.TENANT, () =>
      harness.remove.execute(harness.command(created.file.id)),
    );

    await expect(harness.storage.head(key)).resolves.toBeNull();
    expect(harness.bus.messages.at(-1)).toMatchObject({
      type: FilesEvent.FileDeleted,
      data: { fileId: created.file.id },
    });
    await expect(
      harness.inTenant(FilesHarness.TENANT, () =>
        harness.get.execute(created.file.id),
      ),
    ).rejects.toMatchObject({ code: FilesErrorCode.FileNotFound });
  });

  it('does not show a file to another tenant', async () => {
    const harness = new FilesHarness();
    const created = await intent(harness);

    await expect(
      harness.inTenant(FilesHarness.OTHER_TENANT, () =>
        harness.get.execute(created.file.id),
      ),
    ).rejects.toMatchObject({ code: FilesErrorCode.FileNotFound });
  });

  it('expires the intents nobody completed a day after their link, with their bytes, and keeps the rest', async () => {
    const harness = new FilesHarness();
    const abandoned = await intent(harness);
    const abandonedKey = `${FilesHarness.TENANT}/${abandoned.file.id}`;
    await harness.storage.put(abandonedKey, bytes, 'application/pdf');
    const ready = await intent(harness);
    await harness.client.follow(FilesHarness.signed(ready.upload), bytes);
    await harness.inTenant(FilesHarness.TENANT, () =>
      harness.complete.execute(harness.command(ready.file.id)),
    );
    harness.clock.advance(FilesLimits.uploadLinkSeconds * DurationMs.Second);
    const recent = await intent(harness);

    harness.clock.advance(DurationMs.Day + DurationMs.Second);
    const expired = await harness.expireAbandoned.execute();

    expect(expired).toBe(1);
    await expect(harness.storage.head(abandonedKey)).resolves.toBeNull();
    await expect(
      harness.inTenant(FilesHarness.TENANT, () =>
        harness.get.execute(abandoned.file.id),
      ),
    ).rejects.toMatchObject({ code: FilesErrorCode.FileNotFound });
    for (const kept of [ready.file.id, recent.file.id]) {
      await expect(
        harness.inTenant(FilesHarness.TENANT, () => harness.get.execute(kept)),
      ).resolves.toMatchObject({ id: kept });
    }
  });

  it('accepts an upload that carries the checksum of its intent and rejects bytes stored without it', async () => {
    const harness = new FilesHarness();
    const sha256 = FileKeys.sha256Of(bytes);
    const withSum = await harness.inTenant(FilesHarness.TENANT, () =>
      harness.createIntent.execute({
        tenantId: FilesHarness.TENANT,
        actor: FilesHarness.ANA,
        fileName: 'statement.pdf',
        contentType: 'application/pdf',
        size: bytes.length,
        sha256,
      }),
    );
    const bypassed = await harness.inTenant(FilesHarness.TENANT, () =>
      harness.createIntent.execute({
        tenantId: FilesHarness.TENANT,
        actor: FilesHarness.ANA,
        fileName: 'statement.pdf',
        contentType: 'application/pdf',
        size: bytes.length,
        sha256,
      }),
    );
    await harness.client.follow(FilesHarness.signed(withSum.upload), bytes);
    await harness.storage.put(
      `${FilesHarness.TENANT}/${bypassed.file.id}`,
      bytes,
      'application/pdf',
    );

    const ready = await harness.inTenant(FilesHarness.TENANT, () =>
      harness.complete.execute(harness.command(withSum.file.id)),
    );

    expect(withSum.upload?.headers).toContainEqual({
      name: 'x-amz-checksum-sha256',
      value: sha256,
    });
    expect(ready).toMatchObject({ status: FileStatus.Ready, sha256 });
    await expect(
      harness.inTenant(FilesHarness.TENANT, () =>
        harness.complete.execute(harness.command(bypassed.file.id)),
      ),
    ).rejects.toMatchObject({ code: FilesErrorCode.UploadMismatch });
  });

  it('refuses an intent that does not fit in the storage of the plan, counting the pending ones', async () => {
    const harness = new FilesHarness();
    harness.quotas.set(FilesHarness.TENANT, UsageMetric.StorageGb, 1, 0);
    const large = (size: number) =>
      harness.inTenant(FilesHarness.TENANT, () =>
        harness.createIntent.execute({
          tenantId: FilesHarness.TENANT,
          actor: FilesHarness.ANA,
          fileName: 'archive.zip',
          contentType: 'application/zip',
          size,
        }),
      );

    await large(600_000_000);

    await expect(large(400_000_001)).rejects.toMatchObject({
      code: BillingErrorCode.QuotaExceeded,
      details: { metric: UsageMetric.StorageGb, limit: 1, used: 1 },
    });
    await expect(large(400_000_000)).resolves.toMatchObject({
      file: { status: FileStatus.PendingUpload },
    });
  });

  it('reports the storage of the ready files of each tenant in whole gigabytes', async () => {
    const harness = new FilesHarness();
    const created = await intent(harness);
    await harness.client.follow(FilesHarness.signed(created.upload), bytes);
    await harness.inTenant(FilesHarness.TENANT, () =>
      harness.complete.execute(harness.command(created.file.id)),
    );
    await intent(harness);

    const reported = await harness.reportStorage.execute();

    expect(reported).toBe(1);
    expect(harness.usage.recorded).toEqual([
      {
        tenantId: FilesHarness.TENANT,
        metric: UsageMetric.StorageGb,
        quantity: 1,
      },
    ]);
  });

  it('deletes a file once its retention ends, with FileDeleted and its bytes, and keeps the others', async () => {
    const harness = new FilesHarness();
    const retained = await harness.inTenant(FilesHarness.TENANT, () =>
      harness.createIntent.execute({
        tenantId: FilesHarness.TENANT,
        actor: FilesHarness.ANA,
        fileName: 'statement.pdf',
        contentType: 'application/pdf',
        size: bytes.length,
        retentionDays: 30,
      }),
    );
    const kept = await intent(harness);
    const key = `${FilesHarness.TENANT}/${retained.file.id}`;
    await harness.storage.put(key, bytes, 'application/pdf');

    harness.clock.advance(29 * DurationMs.Day);
    const early = await harness.deleteRetained.execute();
    harness.clock.advance(DurationMs.Day + DurationMs.Second);
    const due = await harness.deleteRetained.execute();

    expect(retained.file.deleteAfter).toBeDefined();
    expect([early, due]).toEqual([0, 1]);
    await expect(harness.storage.head(key)).resolves.toBeNull();
    expect(harness.bus.messages.at(-1)).toMatchObject({
      type: FilesEvent.FileDeleted,
      data: { fileId: retained.file.id },
    });
    await expect(
      harness.inTenant(FilesHarness.TENANT, () =>
        harness.get.execute(kept.file.id),
      ),
    ).resolves.toMatchObject({ id: kept.file.id });
  });

  describe('a document another service stores', () => {
    const store = (harness: FilesHarness) =>
      harness.inTenant(FilesHarness.TENANT, () =>
        harness.storeDocument.execute({
          tenantId: FilesHarness.TENANT,
          createdBy: FilesHarness.ANA,
          fileName: 'evidence.pdf',
          contentType: 'application/pdf',
          contentBase64: Buffer.from(bytes).toString('base64'),
          lockDays: 30,
        }),
      );

    it('is ready at once, locked in the storage and announced with FileReady', async () => {
      const harness = new FilesHarness();

      const stored = await store(harness);
      const key = FileKeys.key(`${FilesHarness.TENANT}/${stored.id}`);
      const lockedUntil = new Date(
        harness.clock.now().getTime() + 30 * DurationMs.Day,
      ).toISOString();

      expect(stored).toMatchObject({
        status: FileStatus.Ready,
        size: bytes.length,
        sha256: FileKeys.sha256Of(bytes),
        lockedUntil,
        deleteAfter: lockedUntil,
        createdBy: FilesHarness.ANA,
      });
      expect(harness.storage.lockedUntil(key)?.toISOString()).toBe(lockedUntil);
      expect(harness.bus.messages).toEqual([
        expect.objectContaining({
          type: FilesEvent.FileReady,
          data: expect.objectContaining({ fileId: stored.id }),
        }),
      ]);
    });

    it('keeps an accounting support locked ten calendar years and shows its kind of record', async () => {
      const harness = new FilesHarness();
      const now = harness.clock.now();

      const stored = await harness.inTenant(FilesHarness.TENANT, () =>
        harness.storeDocument.execute({
          tenantId: FilesHarness.TENANT,
          createdBy: FilesHarness.ANA,
          fileName: 'invoices-2026-11.json',
          contentType: 'application/json',
          contentBase64: Buffer.from(bytes).toString('base64'),
          recordClass: RecordClass.AccountingSupport,
        }),
      );
      const tenYears = new Date(now.getTime());
      tenYears.setUTCFullYear(now.getUTCFullYear() + 10);

      expect(stored).toMatchObject({
        recordClass: RecordClass.AccountingSupport,
        lockedUntil: tenYears.toISOString(),
        deleteAfter: tenYears.toISOString(),
      });
    });

    it('stays with an index of the locked files when the tenant is erased, and the rest of its bytes go', async () => {
      const harness = new FilesHarness();
      const stored = await store(harness);
      const tenant = FilesHarness.TENANT;
      await harness.storage.put(`${tenant}/draft`, bytes, 'application/pdf');
      await harness.storage.put(
        `${FilesHarness.OTHER_TENANT}/draft`,
        bytes,
        'application/pdf',
      );

      const deleted = await harness.eraseTenant.execute(tenant);
      const again = await harness.eraseTenant.execute(tenant);
      const index = await harness.storage.get(
        `${tenant}/retained-records.json`,
      );
      const listed = JSON.parse(
        Buffer.concat((await index?.body.toArray()) ?? []).toString('utf8'),
      ) as { files: { key: string; lockedUntil: string }[] };

      expect([deleted, again]).toEqual([1, 0]);
      expect(harness.storage.keys(`${tenant}/`).sort()).toEqual(
        [`${tenant}/${stored.id}`, `${tenant}/retained-records.json`].sort(),
      );
      expect(
        harness.storage.keys(`${FilesHarness.OTHER_TENANT}/`),
      ).toHaveLength(1);
      expect(listed.files).toEqual([
        expect.objectContaining({
          key: `${tenant}/${stored.id}`,
          lockedUntil: stored.lockedUntil,
        }),
      ]);
      expect(
        harness.storage
          .lockedUntil(`${tenant}/retained-records.json`)
          ?.toISOString(),
      ).toBe(stored.lockedUntil);
    });

    it('cannot be deleted until its lock ends, when its retention deletes it', async () => {
      const harness = new FilesHarness();
      const stored = await store(harness);

      await expect(
        harness.inTenant(FilesHarness.TENANT, () =>
          harness.remove.execute(harness.command(stored.id)),
        ),
      ).rejects.toMatchObject({ code: FilesErrorCode.FileLocked });
      harness.clock.advance(30 * DurationMs.Day - DurationMs.Second);
      const early = await harness.deleteRetained.execute();
      harness.clock.advance(2 * DurationMs.Second);
      const due = await harness.deleteRetained.execute();

      expect([early, due]).toEqual([0, 1]);
      await expect(
        harness.storage.head(`${FilesHarness.TENANT}/${stored.id}`),
      ).resolves.toBeNull();
    });
  });

  describe('a file above the single upload limit', () => {
    const size = FilesLimits.singleUploadMaxBytes + 1;
    const fullPart = new Uint8Array(FilesLimits.uploadPartBytes);

    const pendingUploadOf = async (
      harness: FilesHarness,
      fileId: string,
    ): Promise<string> => {
      const record = await harness.inTenant(FilesHarness.TENANT, () =>
        harness.records.find(fileId),
      );
      const uploadId = record?.multipartUploadId ?? null;
      if (uploadId === null) {
        throw new Error('the file has no multipart upload');
      }
      return uploadId;
    };

    it('gets one link per part instead of a single upload link', async () => {
      const harness = new FilesHarness();

      const created = await intent(harness, size);

      expect(created.upload).toBeUndefined();
      expect(created.parts).toHaveLength(
        Math.ceil(size / FilesLimits.uploadPartBytes),
      );
      expect(created.parts?.every((part) => part.method === 'PUT')).toBe(true);
    });

    it('stays pending while a part is missing and is accepted once every part is joined', async () => {
      const harness = new FilesHarness();
      const created = await intent(harness, size);
      const parts = created.parts ?? [];
      const last = parts.length - 1;
      for (const [index, part] of parts.entries()) {
        if (index !== last) {
          await harness.client.follow(FilesHarness.signed(part), fullPart);
        }
      }

      await expect(
        harness.inTenant(FilesHarness.TENANT, () =>
          harness.complete.execute(harness.command(created.file.id)),
        ),
      ).rejects.toMatchObject({ code: FilesErrorCode.UploadMissing });
      await harness.client.follow(
        FilesHarness.signed(parts[last]),
        new Uint8Array(size - last * FilesLimits.uploadPartBytes),
      );
      const ready = await harness.inTenant(FilesHarness.TENANT, () =>
        harness.complete.execute(harness.command(created.file.id)),
      );

      expect(ready).toMatchObject({ status: FileStatus.Ready, size });
      await expect(
        harness.storage.head(`${FilesHarness.TENANT}/${created.file.id}`),
      ).resolves.toMatchObject({ size });
    });

    it('drops the parts of a pending file that is deleted', async () => {
      const harness = new FilesHarness();
      const created = await intent(harness, size);
      const uploadId = await pendingUploadOf(harness, created.file.id);
      await harness.client.follow(
        FilesHarness.signed(created.parts?.[0]),
        fullPart,
      );

      await harness.inTenant(FilesHarness.TENANT, () =>
        harness.remove.execute(harness.command(created.file.id)),
      );

      await expect(
        harness.storage.completeMultipartUpload(
          `${FilesHarness.TENANT}/${created.file.id}`,
          uploadId,
          1,
        ),
      ).resolves.toBe(false);
    });

    it('drops the parts of an intent nobody completed when it expires', async () => {
      const harness = new FilesHarness();
      const created = await intent(harness, size);
      const uploadId = await pendingUploadOf(harness, created.file.id);
      await harness.client.follow(
        FilesHarness.signed(created.parts?.[0]),
        fullPart,
      );

      harness.clock.advance(
        FilesLimits.uploadLinkSeconds * DurationMs.Second +
          DurationMs.Day +
          DurationMs.Second,
      );
      await expect(harness.expireAbandoned.execute()).resolves.toBe(1);

      await expect(
        harness.storage.completeMultipartUpload(
          `${FilesHarness.TENANT}/${created.file.id}`,
          uploadId,
          1,
        ),
      ).resolves.toBe(false);
    });
  });

  describe('with a malware scan that takes its time', () => {
    const uploadedIntent = async (harness: FilesHarness) => {
      const created = await intent(harness);
      await harness.client.follow(FilesHarness.signed(created.upload), bytes);
      return created;
    };
    const keyOf = (fileId: string) => `${FilesHarness.TENANT}/${fileId}`;

    it('leaves the file scanning, without FileReady or a download, until the scan finds it clean', async () => {
      const harness = new FilesHarness();
      const created = await uploadedIntent(harness);
      harness.scanner.set(keyOf(created.file.id), MalwareVerdict.Pending);

      const scanning = await harness.inTenant(FilesHarness.TENANT, () =>
        harness.complete.execute(harness.command(created.file.id)),
      );
      const still = await harness.resolveScans.execute();

      expect(scanning.status).toBe(FileStatus.Scanning);
      expect(still).toBe(1);
      expect(harness.bus.messages).toEqual([]);
      await expect(
        harness.inTenant(FilesHarness.TENANT, () =>
          harness.downloadLink.execute(harness.command(created.file.id)),
        ),
      ).rejects.toMatchObject({ code: FilesErrorCode.FileNotReady });

      harness.scanner.set(keyOf(created.file.id), MalwareVerdict.Clean);
      await harness.resolveScans.execute();

      await expect(
        harness.inTenant(FilesHarness.TENANT, () =>
          harness.get.execute(created.file.id),
        ),
      ).resolves.toMatchObject({ status: FileStatus.Ready });
      expect(harness.bus.messages.map((message) => message.type)).toEqual([
        FilesEvent.FileReady,
      ]);
    });

    it.each([[MalwareVerdict.Infected], [MalwareVerdict.Unscannable]])(
      'rejects a file the scan finds %s and deletes its bytes',
      async (verdict) => {
        const harness = new FilesHarness();
        const created = await uploadedIntent(harness);
        harness.scanner.set(keyOf(created.file.id), MalwareVerdict.Pending);
        await harness.inTenant(FilesHarness.TENANT, () =>
          harness.complete.execute(harness.command(created.file.id)),
        );

        harness.scanner.set(keyOf(created.file.id), verdict);
        await harness.resolveScans.execute();

        await expect(
          harness.inTenant(FilesHarness.TENANT, () =>
            harness.get.execute(created.file.id),
          ),
        ).resolves.toMatchObject({
          status: FileStatus.Rejected,
          rejection: FileRejection.Malware,
        });
        await expect(
          harness.inTenant(FilesHarness.TENANT, () =>
            harness.complete.execute(harness.command(created.file.id)),
          ),
        ).rejects.toMatchObject({ code: FilesErrorCode.UploadMalware });
        await expect(
          harness.storage.head(keyOf(created.file.id)),
        ).resolves.toBeNull();
        expect(harness.bus.messages).toEqual([]);
      },
    );

    it('rejects at completion a file whose scan already found a threat', async () => {
      const harness = new FilesHarness();
      const created = await uploadedIntent(harness);
      harness.scanner.set(keyOf(created.file.id), MalwareVerdict.Infected);

      await expect(
        harness.inTenant(FilesHarness.TENANT, () =>
          harness.complete.execute(harness.command(created.file.id)),
        ),
      ).rejects.toMatchObject({ code: FilesErrorCode.UploadMalware });
    });
  });
});
