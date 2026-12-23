import { IntegrationErrorCode } from '../../errors/integration-error-code.enum.ts';
import type { FileExchange } from '../../exchange/file-exchange.ts';

/** Creates the adapter under test, empty. */
export type FileExchangeFactory = () => FileExchange | Promise<FileExchange>;

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

/** What every `FileExchange` satisfies, local or over S3. */
export function runFileExchangeContract(
  name: string,
  factory: FileExchangeFactory,
): void {
  describe(`${name} (FileExchange contract)`, () => {
    it('writes a file, reads it back and lists it in its folder only', async () => {
      const exchange = await factory();

      await exchange.put('outbox/ach-001.txt', bytes('batch 1'));
      await exchange.put('outbox/nested/skip.txt', bytes('deeper'));
      await exchange.put('inbox/answer.txt', bytes('answer'));

      await expect(exchange.get('outbox/ach-001.txt')).resolves.toEqual(
        bytes('batch 1'),
      );
      const listed = await exchange.list('outbox');
      expect(listed.map((file) => [file.path, file.size])).toEqual([
        ['outbox/ach-001.txt', 7],
      ]);
      await expect(exchange.list('empty')).resolves.toEqual([]);
    });

    it('moves a processed file to the archive and replaces a file on put', async () => {
      const exchange = await factory();
      await exchange.put('inbox/answer.txt', bytes('first'));
      await exchange.put('inbox/answer.txt', bytes('second'));

      await exchange.move('inbox/answer.txt', 'archive/answer.txt');

      await expect(exchange.list('inbox')).resolves.toEqual([]);
      await expect(exchange.get('archive/answer.txt')).resolves.toEqual(
        bytes('second'),
      );
      await expect(
        exchange.move('inbox/answer.txt', 'archive/again.txt'),
      ).rejects.toMatchObject({ code: IntegrationErrorCode.FileNotFound });
    });

    it('removes a file, and a missing one quietly', async () => {
      const exchange = await factory();
      await exchange.put('outbox/sent.txt', bytes('sent'));

      await exchange.remove('outbox/sent.txt');
      await exchange.remove('outbox/sent.txt');

      await expect(exchange.get('outbox/sent.txt')).rejects.toMatchObject({
        code: IntegrationErrorCode.FileNotFound,
      });
    });

    it('refuses a path that leaves the exchange', async () => {
      const exchange = await factory();

      await expect(
        exchange.put('../escape.txt', bytes('x')),
      ).rejects.toMatchObject({ code: IntegrationErrorCode.PathOutsideRoot });
      await expect(exchange.get('/etc/passwd')).rejects.toMatchObject({
        code: IntegrationErrorCode.PathOutsideRoot,
      });
    });
  });
}
