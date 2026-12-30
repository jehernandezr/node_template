import { InvalidFileRequestError } from '../../errors/invalid-file-request.error.ts';
import { FileKeys } from '../../file-keys.ts';
import type { FileStorage } from '../../file-storage.ts';
import type { RegionFileCopier } from '../../region-file-copier.ts';

/** The copier under test, the storage of its own region and the storage of the other region it knows. */
export interface RegionFileCopierSubject {
  readonly copier: RegionFileCopier;
  readonly home: FileStorage;
  readonly away: FileStorage;
  readonly awayRegion: string;
}

/** Gives a subject on empty storages for each test. */
export type RegionFileCopierFactory = () => Promise<RegionFileCopierSubject>;

/** What every `RegionFileCopier` satisfies, whether S3 or memory. */
export function runRegionFileCopierContract(
  name: string,
  factory: RegionFileCopierFactory,
): void {
  describe(`${name} (RegionFileCopier contract)`, () => {
    let subject: RegionFileCopierSubject;
    const statement = new TextEncoder().encode('statement for march');
    const photo = new TextEncoder().encode('a photo of the receipt');

    beforeEach(async () => {
      subject = await factory();
      await subject.home.put(
        't1/a.pdf',
        statement,
        'application/pdf',
        FileKeys.sha256Of(statement),
      );
      await subject.home.put('t1/b.png', photo, 'image/png');
      await subject.home.put('t2/c.png', photo, 'image/png');
    });

    it('copies every object under the prefix with its type, size and checksum, and nothing else', async () => {
      const copied = await subject.copier.copy('t1/', subject.awayRegion);

      expect(copied).toBe(2);
      await expect(subject.away.head('t1/a.pdf')).resolves.toEqual({
        key: 't1/a.pdf',
        size: statement.length,
        contentType: 'application/pdf',
        sha256: FileKeys.sha256Of(statement),
      });
      await expect(subject.away.head('t1/b.png')).resolves.toMatchObject({
        size: photo.length,
        contentType: 'image/png',
      });
      await expect(subject.away.head('t2/c.png')).resolves.toBeNull();
      await expect(subject.home.head('t1/a.pdf')).resolves.not.toBeNull();
    });

    it('skips what the other region already holds, so a stopped copy resumes', async () => {
      await subject.away.put('t1/b.png', photo, 'image/png');

      const first = await subject.copier.copy('t1/', subject.awayRegion);
      const again = await subject.copier.copy('t1/', subject.awayRegion);

      expect(first).toBe(1);
      expect(again).toBe(0);
    });

    it('removes every object under the prefix in the other region or in its own', async () => {
      await subject.copier.copy('t1/', subject.awayRegion);

      const away = await subject.copier.remove('t1/', subject.awayRegion);
      const home = await subject.copier.remove('t1/', 'home');

      expect([away, home]).toEqual([2, 2]);
      await expect(subject.away.head('t1/a.pdf')).resolves.toBeNull();
      await expect(subject.home.head('t1/b.png')).resolves.toBeNull();
      await expect(subject.home.head('t2/c.png')).resolves.not.toBeNull();
    });

    it('leaves the kept keys under the prefix in place', async () => {
      const removed = await subject.copier.remove(
        't1/',
        'home',
        new Set(['t1/a.pdf']),
      );

      expect(removed).toBe(1);
      await expect(subject.home.head('t1/a.pdf')).resolves.not.toBeNull();
      await expect(subject.home.head('t1/b.png')).resolves.toBeNull();
    });

    it('refuses a prefix that does not end in / and a region it does not know', async () => {
      await expect(
        subject.copier.copy('t1', subject.awayRegion),
      ).rejects.toBeInstanceOf(InvalidFileRequestError);
      await expect(subject.copier.copy('t1/', 'mars')).rejects.toBeInstanceOf(
        InvalidFileRequestError,
      );
    });
  });
}
