import { BillingErrorCode, UsageMetric } from '@contracts/billing';
import {
  EraseFilesUserDataRpc,
  StoreDocumentRpc,
  FileStatus,
  RestoreFilesUserDataRpc,
  FilesErrorCode,
  FilesEvent,
  FilesTenantDirectoryRpcs,
  type FileLink,
  type StoredFileView,
  type UploadIntent,
} from '@contracts/files';
import { FileKeys, type SignedUrl } from '@platform/files';
import { Clock, DurationMs, IdGenerator } from '@platform/kernel';
import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { UsageCounterStore } from '@platform/metering';
import { UserErasures } from '@platform/persistence';
import { RpcOutcomeKind } from '@platform/primitives';
import { TenantIsolationCoverage } from '@platform/service/test-utils';
import { TenantDirectoryRehearsal } from '@platform/tenant-move/test-utils';
import { FileRecord } from '../modules/files/domain/file-record.ts';
import { ReportStorageUsageJob } from '../modules/files/handlers/report-storage-usage.job.ts';
import { PurgeErasedUploadersJob } from '../modules/files/handlers/purge-erased-uploaders.job.ts';
import { FilesDefaults } from '../shared/constants/files-defaults.constants.ts';
import { FileMaintenance } from '../modules/files/ports/file-maintenance.ts';
import { FilesTestApp } from './utils/index.ts';

const ids = new SequentialIdGenerator();

const ANA = ids.next().toString();
const BEA = ids.next().toString();
const CONTENT = new TextEncoder().encode('quarterly statement');
const PDF = 'application/pdf';

const signed = (link: FileLink | undefined): SignedUrl => {
  if (link === undefined) {
    throw new Error('the intent has no single upload link');
  }
  return {
    url: link.url,
    method: link.method,
    headers: Object.fromEntries(
      link.headers.map((header) => [header.name, header.value]),
    ),
    expiresAt: new Date(link.expiresAt),
  };
};

new ContainerRuntime(process.env).describeIfAvailable(
  'files on two shards',
  () => {
    jest.setTimeout(300_000);
    const app = new FilesTestApp();

    beforeAll(async () => {
      app.billing.limit(FilesTestApp.TENANT_B, UsageMetric.StorageGb, 1);
      await app.start();
    });

    afterAll(async () => {
      await app.stop();
    });

    const shardRows = (shard: 0 | 1, sql: string) =>
      app.servers.shards()[shard].rows<Record<string, unknown>>(sql);

    const intentIn = async (
      tenantId: string,
      userId: string,
      size = CONTENT.byteLength,
    ): Promise<UploadIntent> => {
      const client = await app.clientOf({ userId, tenantId });
      const response = await client.post('/v1/files/upload-intents', {
        body: { fileName: 'statement.pdf', contentType: PDF, size },
      });
      expect(response.status).toBe(201);
      return response.body as UploadIntent;
    };

    const uploadedIn = async (
      tenantId: string,
      userId: string,
    ): Promise<StoredFileView> => {
      const intent = await intentIn(tenantId, userId);
      const put = await app.links().follow(signed(intent.upload), CONTENT);
      expect(put.status).toBe(204);
      const client = await app.clientOf({ userId, tenantId });
      const completed = await client.post(
        `/v1/files/${intent.file.id}/complete`,
      );
      expect(completed.status).toBe(200);
      return completed.body as StoredFileView;
    };

    it('gives every table with tenant rows on its shards row security or an exemption', async () => {
      const coverage = new TenantIsolationCoverage();

      for (const shard of app.servers.shards()) {
        await expect(coverage.gaps(shard)).resolves.toEqual([]);
      }
    });

    it('uploads through the served link, completes the file and downloads the same bytes', async () => {
      const file = await uploadedIn(FilesTestApp.TENANT_A, ANA);
      const client = await app.clientOf({
        userId: ANA,
        tenantId: FilesTestApp.TENANT_A,
      });

      const read = await client.get(`/v1/files/${file.id}`);
      const link = await client.get(`/v1/files/${file.id}/download-link`);
      const downloaded = await app
        .links()
        .follow(signed(link.body as FileLink));

      expect(file).toMatchObject({
        status: FileStatus.Ready,
        contentType: PDF,
        size: CONTENT.byteLength,
      });
      expect(read.body).toEqual(file);
      expect(link.status).toBe(200);
      expect(downloaded.status).toBe(200);
      expect(downloaded.body).toEqual(CONTENT);
      expect(downloaded.headers['content-disposition']).toContain(
        'statement.pdf',
      );
      await expect(
        shardRows(
          0,
          `SELECT envelope->>'type' AS type FROM outbox WHERE envelope->'data'->>'fileId' = '${file.id}'`,
        ),
      ).resolves.toEqual([{ type: FilesEvent.FileReady }]);
    });

    it('keeps the files of each tenant in its shard and out of reach of the other tenant', async () => {
      const inB = await uploadedIn(FilesTestApp.TENANT_B, BEA);
      const fromA = await app.clientOf({
        userId: ANA,
        tenantId: FilesTestApp.TENANT_A,
      });

      const read = await fromA.get(`/v1/files/${inB.id}`);

      expect(read.status).toBe(404);
      expect(read.body).toMatchObject({ code: FilesErrorCode.FileNotFound });
      await expect(
        shardRows(1, `SELECT id FROM files WHERE id = '${inB.id}'`),
      ).resolves.toEqual([{ id: inB.id }]);
      await expect(
        shardRows(0, `SELECT id FROM files WHERE id = '${inB.id}'`),
      ).resolves.toEqual([]);
    });

    it('checks the checksum an intent gives on the served upload and shows it on the file', async () => {
      const sha256 = FileKeys.sha256Of(CONTENT);
      const client = await app.clientOf({
        userId: ANA,
        tenantId: FilesTestApp.TENANT_A,
      });
      const created = await client.post('/v1/files/upload-intents', {
        body: {
          fileName: 'statement.pdf',
          contentType: PDF,
          size: CONTENT.byteLength,
          sha256,
        },
      });
      const intent = created.body as UploadIntent;

      const wrong = await app
        .links()
        .follow(
          signed(intent.upload),
          new TextEncoder().encode('QUARTERLY STATEMENT'),
        );
      const put = await app.links().follow(signed(intent.upload), CONTENT);
      const completed = await client.post(
        `/v1/files/${intent.file.id}/complete`,
      );

      expect(created.status).toBe(201);
      expect(wrong.status).toBeGreaterThanOrEqual(400);
      expect(put.status).toBe(204);
      expect(completed.body).toMatchObject({
        status: FileStatus.Ready,
        sha256,
      });
    });

    it('refuses a download link before the upload is complete and a completion without bytes', async () => {
      const intent = await intentIn(FilesTestApp.TENANT_A, ANA);
      const client = await app.clientOf({
        userId: ANA,
        tenantId: FilesTestApp.TENANT_A,
      });

      const link = await client.get(
        `/v1/files/${intent.file.id}/download-link`,
      );
      const completed = await client.post(
        `/v1/files/${intent.file.id}/complete`,
      );

      expect(link.status).toBe(409);
      expect(link.body).toMatchObject({ code: FilesErrorCode.FileNotReady });
      expect(completed.status).toBe(409);
      expect(completed.body).toMatchObject({
        code: FilesErrorCode.UploadMissing,
      });
    });

    it('lets the served link refuse more bytes than were announced', async () => {
      const intent = await intentIn(FilesTestApp.TENANT_A, ANA);

      const put = await app
        .links()
        .follow(signed(intent.upload), new Uint8Array(CONTENT.byteLength + 1));

      expect(put.status).toBe(413);
    });

    it('deletes the file and its bytes and publishes the deletion', async () => {
      const file = await uploadedIn(FilesTestApp.TENANT_A, ANA);
      const client = await app.clientOf({
        userId: ANA,
        tenantId: FilesTestApp.TENANT_A,
      });
      const link = (await client.get(`/v1/files/${file.id}/download-link`))
        .body as FileLink;

      const deleted = await client.delete(`/v1/files/${file.id}`);
      const read = await client.get(`/v1/files/${file.id}`);
      const downloaded = await app.links().follow(signed(link));

      expect(deleted.status).toBe(204);
      expect(read.status).toBe(404);
      expect(downloaded.status).toBe(404);
      await expect(
        shardRows(
          0,
          `SELECT envelope->>'type' AS type FROM outbox WHERE envelope->'data'->>'fileId' = '${file.id}' ORDER BY envelope->>'type'`,
        ),
      ).resolves.toEqual([
        { type: FilesEvent.FileDeleted },
        { type: FilesEvent.FileReady },
      ]);
    });

    it('expires the pending intents of every shard older than the cutoff and keeps the completed files', async () => {
      const pendingA = await intentIn(FilesTestApp.TENANT_A, ANA);
      const pendingB = await intentIn(FilesTestApp.TENANT_B, BEA);
      const ready = await uploadedIn(FilesTestApp.TENANT_A, ANA);
      const cutoff = new Date(Date.parse(ready.createdAt) + 1);

      const keys = (await app.get(FileMaintenance).expireAbandoned(cutoff)).map(
        (abandoned) => abandoned.key,
      );

      expect(keys).toEqual(
        expect.arrayContaining([
          FileRecord.storageKeyOf(FilesTestApp.TENANT_A, pendingA.file.id),
          FileRecord.storageKeyOf(FilesTestApp.TENANT_B, pendingB.file.id),
        ]),
      );
      expect(keys).not.toContain(
        FileRecord.storageKeyOf(FilesTestApp.TENANT_A, ready.id),
      );
      const clientA = await app.clientOf({
        userId: ANA,
        tenantId: FilesTestApp.TENANT_A,
      });
      await expect(
        clientA.get(`/v1/files/${pendingA.file.id}`),
      ).resolves.toMatchObject({ status: 404 });
      await expect(clientA.get(`/v1/files/${ready.id}`)).resolves.toMatchObject(
        { status: 200 },
      );
    });

    it('stores a document of another service ready and locked, and refuses to delete it', async () => {
      const outcome = await app.internal().invoke(StoreDocumentRpc, {
        tenantId: FilesTestApp.TENANT_B,
        createdBy: { userId: BEA, homeTenantId: FilesTestApp.TENANT_B },
        fileName: 'evidence.pdf',
        contentType: PDF,
        contentBase64: Buffer.from(CONTENT).toString('base64'),
        lockDays: 30,
      });
      if (outcome.kind !== RpcOutcomeKind.Success) {
        throw new Error(`store failed: ${JSON.stringify(outcome)}`);
      }
      const stored = outcome.value as StoredFileView;
      const client = await app.clientOf({
        userId: BEA,
        tenantId: FilesTestApp.TENANT_B,
      });

      const read = await client.get(`/v1/files/${stored.id}`);
      const deleted = await client.delete(`/v1/files/${stored.id}`);
      const [row] = await shardRows(
        1,
        `SELECT locked_until = delete_after AS retained FROM files WHERE id = '${stored.id}'`,
      );

      expect(read.body).toMatchObject({
        status: FileStatus.Ready,
        size: CONTENT.byteLength,
        lockedUntil: stored.lockedUntil,
      });
      expect(deleted.status).toBe(409);
      expect(deleted.body).toMatchObject({ code: FilesErrorCode.FileLocked });
      expect(row).toEqual({ retained: true });
    });

    it('hides an erased uploader until the purge, shows it again on restore and anonymizes it after the grace period', async () => {
      const erased = ids.next().toString();
      const user = { userId: erased, homeTenantId: FilesTestApp.TENANT_A };
      const file = await uploadedIn(FilesTestApp.TENANT_A, erased);
      const client = await app.clientOf({
        userId: ANA,
        tenantId: FilesTestApp.TENANT_A,
      });

      const first = await app
        .internal()
        .invoke(EraseFilesUserDataRpc, { user });
      const again = await app
        .internal()
        .invoke(EraseFilesUserDataRpc, { user });
      const hidden = (await client.get(`/v1/files/${file.id}`)).body;
      const restored = await app
        .internal()
        .invoke(RestoreFilesUserDataRpc, { user });
      const shown = (await client.get(`/v1/files/${file.id}`)).body;

      expect(first).toMatchObject({
        kind: RpcOutcomeKind.Success,
        value: { userId: erased },
      });
      expect(again).toEqual(first);
      expect(hidden).toMatchObject({ createdBy: FilesDefaults.erasedUploader });
      expect(restored).toMatchObject({ value: { restored: true } });
      expect(shown).toMatchObject({ createdBy: user });

      await app
        .get(UserErasures)
        .mark(
          user,
          new Date(app.get(Clock).now().getTime() - 365 * DurationMs.Day),
        );
      await app.get(PurgeErasedUploadersJob).run();

      await expect(
        shardRows(
          0,
          `SELECT created_by, created_by_home_tenant_id, updated_by FROM files WHERE id = '${file.id}'`,
        ),
      ).resolves.toEqual([
        {
          created_by: FilesDefaults.erasedUploader.userId,
          created_by_home_tenant_id: FilesDefaults.erasedUploader.homeTenantId,
          updated_by: FilesDefaults.erasedUploader.userId,
        },
      ]);
      await expect(
        shardRows(
          0,
          `SELECT user_id FROM user_erasures WHERE user_id = '${erased}'`,
        ),
      ).resolves.toEqual([]);
    });

    it('refuses an intent past the storage of the plan and reports the storage of each tenant', async () => {
      const client = await app.clientOf({
        userId: BEA,
        tenantId: FilesTestApp.TENANT_B,
      });
      const intentOf = (size: number) =>
        client.post('/v1/files/upload-intents', {
          body: {
            fileName: 'archive.zip',
            contentType: 'application/zip',
            size,
          },
        });
      const hundredMib = 100 * 1024 * 1024;
      for (let i = 0; i < 9; i += 1) {
        expect((await intentOf(hundredMib)).status).toBe(201);
      }

      const refused = await intentOf(hundredMib);
      await app.get(ReportStorageUsageJob).run();
      const windows = await app
        .get(UsageCounterStore)
        .pending(new Date(app.get(Clock).now().getTime() + DurationMs.Hour));

      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({
        code: BillingErrorCode.QuotaExceeded,
      });
      expect(windows.flatMap((window) => window.counts)).toEqual(
        expect.arrayContaining([
          {
            tenantId: FilesTestApp.TENANT_A,
            metric: UsageMetric.StorageGb,
            quantity: 1,
          },
        ]),
      );
    });

    it('lists the files of every shard whose retention ended', async () => {
      const client = await app.clientOf({
        userId: BEA,
        tenantId: FilesTestApp.TENANT_B,
      });
      const created = await client.post('/v1/files/upload-intents', {
        body: {
          fileName: 'statement.pdf',
          contentType: PDF,
          size: CONTENT.byteLength,
          retentionDays: 1,
        },
      });
      const intent = created.body as UploadIntent;
      const deleteAfter = Date.parse(intent.file.deleteAfter ?? '');

      const before = await app
        .get(FileMaintenance)
        .retainedUntil(new Date(deleteAfter), 100);
      const after = await app
        .get(FileMaintenance)
        .retainedUntil(new Date(deleteAfter + 1), 100);

      expect(created.status).toBe(201);
      expect(before).not.toContainEqual({
        tenantId: FilesTestApp.TENANT_B,
        fileId: intent.file.id,
      });
      expect(after).toContainEqual({
        tenantId: FilesTestApp.TENANT_B,
        fileId: intent.file.id,
      });
    });

    it('places a tenant onboarded by identity in the shard of its group once and takes it out when the onboarding is undone', async () => {
      const rehearsal = new TenantDirectoryRehearsal(
        FilesTenantDirectoryRpcs,
        app.internal(),
        app.servers,
        app.get(IdGenerator),
      );

      const report = await rehearsal.rehearse();

      expect(report.placements).toEqual([
        { kind: RpcOutcomeKind.Success, value: { tenantId: report.tenantId } },
        { kind: RpcOutcomeKind.Success, value: { tenantId: report.tenantId } },
      ]);
      expect(report.removals).toEqual([
        { kind: RpcOutcomeKind.Success, value: { tenantId: report.tenantId } },
        { kind: RpcOutcomeKind.Success, value: { tenantId: report.tenantId } },
      ]);
      expect(report.rowsAfterRemoval).toEqual([]);
    });
  },
);
