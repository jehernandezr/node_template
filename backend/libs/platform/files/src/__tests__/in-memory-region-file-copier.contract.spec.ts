import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryFileStorage } from '../in-memory-file-storage.ts';
import { InMemoryRegionFileCopier } from '../in-memory-region-file-copier.ts';
import { ServedLinks } from '../served-links.ts';
import { runRegionFileCopierContract } from './utils/index.ts';

runRegionFileCopierContract('InMemoryRegionFileCopier', () => {
  const clock = new FixedClock();
  const links = new ServedLinks('s'.repeat(32), 'http://files.local', clock);
  const home = new InMemoryFileStorage(links, clock);
  const away = new InMemoryFileStorage(links, clock);
  return Promise.resolve({
    copier: new InMemoryRegionFileCopier(
      'home',
      new Map([
        ['home', home],
        ['co', away],
      ]),
    ),
    home,
    away,
    awayRegion: 'co',
  });
});
