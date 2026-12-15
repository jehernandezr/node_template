import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryFileStorage } from '../in-memory-file-storage.ts';
import { ServedLinks } from '../served-links.ts';
import { runFileStorageContract, ServedLinkFollower } from './utils/index.ts';

runFileStorageContract('InMemoryFileStorage', () => {
  const clock = new FixedClock();
  const links = new ServedLinks('s'.repeat(32), 'http://files.local', clock);
  const storage = new InMemoryFileStorage(links, clock);
  return Promise.resolve({
    storage,
    links: new ServedLinkFollower(links, storage),
  });
});
