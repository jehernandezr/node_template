import {
  AsyncBloomFilter,
  BloomDefinitionResolver,
  InMemoryBloomFilterFactory,
} from '@platform/bloom';
import { BloomFilterName } from '../../../../../shared/enums/bloom-filter-name.enum.js';
import { BloomBreachedPasswordList } from '../bloom-breached-password-list.js';
import { KnownBreachedPasswordsSource } from '../known-breached-passwords-source.js';

/** Filter that fails the first load, like a Valkey that does not respond at startup. */
class FlakyFilter extends AsyncBloomFilter {
  private failures = 1;

  constructor(private readonly inner: AsyncBloomFilter) {
    super();
  }

  override add(item: string): Promise<void> {
    return this.inner.add(item);
  }

  override async addMany(items: readonly string[]): Promise<void> {
    if (this.failures > 0) {
      this.failures -= 1;
      throw new Error('valkey does not respond');
    }
    await this.inner.addMany(items);
  }

  override mightContain(item: string): Promise<boolean> {
    return this.inner.mightContain(item);
  }
}

/** Filter whose store is down: it takes items but cannot be read. */
class UnreadableFilter extends AsyncBloomFilter {
  override async add(): Promise<void> {}

  override async addMany(): Promise<void> {}

  override mightContain(): Promise<boolean> {
    return Promise.reject(new Error('valkey does not respond'));
  }
}

describe('BloomBreachedPasswordList', () => {
  const filter = () =>
    new InMemoryBloomFilterFactory().create(
      BloomDefinitionResolver.resolve({
        name: BloomFilterName.BreachedPasswords,
        expectedItems: 10_000,
        falsePositiveRate: 0.001,
        rebuildCron: '0 4 * * 0',
      }),
    );

  it('seeds about a thousand common passwords of the minimum length or more', () => {
    const passwords = new KnownBreachedPasswordsSource().passwords();

    expect(passwords.length).toBeGreaterThanOrEqual(1_000);
    expect(passwords.every((password) => [...password].length >= 12)).toBe(
      true,
    );
    expect(passwords).toContain('password2024');
  });

  it('finds known passwords and their usual variants regardless of case', async () => {
    const list = new BloomBreachedPasswordList(
      filter(),
      new KnownBreachedPasswordsSource(),
    );

    await expect(list.contains('Password1234')).resolves.toBe(true);
    await expect(list.contains('Sunshine2024')).resolves.toBe(true);
    await expect(list.contains('a phrase nobody uses 2026')).resolves.toBe(
      false,
    );
  });

  it('answers from the source while the first load fails and loads again on the next query', async () => {
    const flaky = new FlakyFilter(filter());
    const list = new BloomBreachedPasswordList(
      flaky,
      new KnownBreachedPasswordsSource(),
    );

    await expect(list.contains('Password1234')).resolves.toBe(true);
    await expect(list.contains('Password1234')).resolves.toBe(true);
    await expect(flaky.mightContain('password1234')).resolves.toBe(true);
  });

  it('answers from the source when the filter cannot be read', async () => {
    const list = new BloomBreachedPasswordList(
      new UnreadableFilter(),
      new KnownBreachedPasswordsSource(),
    );

    await expect(list.contains('Password1234')).resolves.toBe(true);
    await expect(list.contains('a phrase nobody uses 2026')).resolves.toBe(
      false,
    );
  });

  it('hands the rebuild job its items in batches', () => {
    const source = new KnownBreachedPasswordsSource();
    const batches = [...(source.batches() as Iterable<readonly string[]>)];

    expect(batches.flat()).toEqual(source.passwords());
  });
});
