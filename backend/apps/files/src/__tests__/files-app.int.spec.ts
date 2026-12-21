import {
  FileStatus,
  FilesErrorCode,
  FilesEvent,
  FilesTenantDirectoryRpcs,
  type FileLink,
  type StoredFileView,
  type UploadIntent,
} from '@contracts/files';
import type { SignedUrl } from '@platform/files';
import { IdGenerator } from '@platform/kernel';
import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RpcOutcomeKind } from '@platform/primitives';
import { TenantIsolationCoverage } from '@platform/service/test-utils';
import { TenantDirectoryRehearsal } from '@platform/tenant-move/test-utils';
import { FileRecord } from '../modules/files/domain/file-record.ts';
import { AbandonedUploads } from '../modules/files/ports/abandoned-uploads.ts';
import { FilesTestApp } from './utils/index.ts';

const ids = new SequentialIdGenerator();

const ANA = ids.next().toString();
const BEA = ids.next().toString();
const CONTENT = new TextEncoder().encode('quarterly statement');
const PDF = 'application/pdf';

const signed = (link: FileLink): SignedUrl => ({
  url: link.url,
  method: link.method,
  headers: Object.fromEntries(
    link.headers.map((header) => [header.name, header.value]),
  ),
  expiresAt: new Date(link.expiresAt),
});

new ContainerRuntime(process.env).describeIfAvailable(
  'files on two shards',
  () => {
    jest.setTimeout(300_000);
    const app = new FilesTestApp();

    beforeAll(async () => {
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

      const keys = await app.get(AbandonedUploads).expire(cutoff);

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
