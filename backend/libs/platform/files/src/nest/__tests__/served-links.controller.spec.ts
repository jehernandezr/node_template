import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { FileKeys } from '../../file-keys.ts';
import { FileStorage } from '../../file-storage.ts';
import { InMemoryFileStorage } from '../../in-memory-file-storage.ts';
import { ServedLinks } from '../../served-links.ts';
import type { SignedUrl } from '../../signed-url.ts';
import {
  type LinkFollower,
  RebasedLinkFollower,
} from '../../__tests__/utils/index.ts';
import { ServedLinksController } from '../served-links.controller.ts';

describe('ServedLinksController', () => {
  const origin = 'http://files.test';
  const clock = new FixedClock();
  const bytes = new TextEncoder().encode('receipt');
  const links = new ServedLinks('s'.repeat(32), origin, clock);
  let storage: InMemoryFileStorage;
  let app: INestApplication;
  let follower: LinkFollower;

  async function setUp(served = true): Promise<void> {
    storage = new InMemoryFileStorage(links, clock);
    const module = await Test.createTestingModule({
      controllers: [ServedLinksController],
      providers: [
        { provide: ServedLinks, useValue: served ? links : null },
        { provide: FileStorage, useValue: storage },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address();
    const port =
      typeof address === 'object' && address !== null ? address.port : 0;
    follower = new RebasedLinkFollower(origin, `http://127.0.0.1:${port}`);
  }

  afterEach(async () => {
    await app.close();
  });

  function upload(size = bytes.length): Promise<SignedUrl> {
    return storage.createUploadUrl('t1/a', {
      contentType: 'text/plain',
      size,
      expiresInMs: DurationMs.Minute,
    });
  }

  it('stores an upload with the signed type and size, and serves it back', async () => {
    await setUp();

    const stored = await follower.follow(await upload(), bytes);
    const link = await storage.createDownloadUrl('t1/a', {
      expiresInMs: DurationMs.Minute,
      downloadName: 'recibo.txt',
    });
    const downloaded = await follower.follow(link);

    expect(stored.status).toBe(204);
    expect(downloaded.status).toBe(200);
    expect(Buffer.from(downloaded.body)).toEqual(Buffer.from(bytes));
    expect(downloaded.headers['content-type']).toBe('text/plain');
    expect(downloaded.headers['content-disposition']).toContain(
      'filename="recibo.txt"',
    );
  });

  it.each([
    ['another type', { 'content-type': 'image/png' }, bytes],
    ['more bytes', {}, new Uint8Array(bytes.length + 1)],
    ['fewer bytes', {}, new Uint8Array(bytes.length - 1)],
  ])('refuses an upload with %s', async (_label, headers, body) => {
    await setUp();

    const response = await follower.follow(await upload(), body, headers);

    expect(response.status).toBeGreaterThanOrEqual(400);
    await expect(storage.head('t1/a')).resolves.toBeNull();
  });

  it('stores an upload that carries its signed checksum and refuses one without it or with other bytes', async () => {
    await setUp();
    const signed = () =>
      storage.createUploadUrl('t1/a', {
        contentType: 'text/plain',
        size: bytes.length,
        expiresInMs: DurationMs.Minute,
        sha256: FileKeys.sha256Of(bytes),
      });

    const withoutHeader = await follower.follow(await signed(), bytes, {
      [ServedLinks.CHECKSUM_HEADER]: '',
    });
    const otherBytes = await follower.follow(
      await signed(),
      new TextEncoder().encode('RECEIPT'),
    );
    const before = await storage.head('t1/a');
    const stored = await follower.follow(await signed(), bytes);

    expect(withoutHeader.status).toBeGreaterThanOrEqual(400);
    expect(otherBytes.status).toBeGreaterThanOrEqual(400);
    expect(before).toBeNull();
    expect(stored.status).toBe(204);
    await expect(storage.head('t1/a')).resolves.toMatchObject({
      sha256: FileKeys.sha256Of(bytes),
    });
  });

  it('refuses a forged token, a download token used to upload and an expired link', async () => {
    await setUp();
    const link = await upload();
    const forged = { ...link, url: `${link.url}x` };
    const download = await storage.createDownloadUrl('t1/a', {
      expiresInMs: DurationMs.Minute,
    });

    const responses = [
      await follower.follow(forged, bytes),
      await follower.follow({ ...download, method: 'PUT' }, bytes, {
        'content-type': 'text/plain',
      }),
    ];
    clock.advance(DurationMs.Minute);
    responses.push(await follower.follow(link, bytes));

    expect(responses.map((response) => response.status >= 400)).toEqual([
      true,
      true,
      true,
    ]);
    await expect(storage.head('t1/a')).resolves.toBeNull();
  });

  it('serves no link when the storage presigns its own', async () => {
    await setUp(false);

    const response = await follower.follow(await upload(), bytes);

    expect(response.status).toBeGreaterThanOrEqual(400);
    await expect(storage.head('t1/a')).resolves.toBeNull();
  });
});
