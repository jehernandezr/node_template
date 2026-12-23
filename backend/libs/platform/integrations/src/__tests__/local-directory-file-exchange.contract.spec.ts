import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LocalDirectoryFileExchange } from '../exchange/local-directory-file-exchange.ts';
import { runFileExchangeContract } from './utils/index.ts';

const roots: string[] = [];

afterAll(async () => {
  await Promise.all(
    roots.map((root) => rm(root, { recursive: true, force: true })),
  );
});

runFileExchangeContract('LocalDirectoryFileExchange', async () => {
  const root = await mkdtemp(join(tmpdir(), 'exchange-'));
  roots.push(root);
  return new LocalDirectoryFileExchange(root);
});
