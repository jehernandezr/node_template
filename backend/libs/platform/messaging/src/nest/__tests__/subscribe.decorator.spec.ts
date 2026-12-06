import { Subscribe } from '../subscribe.decorator.ts';
import { SubscribeMetadata } from '../subscribe-metadata.ts';
import { UserRegisteredV1 } from './utils/index.ts';

class DecoratedConsumer {
  @Subscribe(UserRegisteredV1)
  handle(): void {}

  plain(): void {}
}

describe('Subscribe', () => {
  it('stores the contract on the decorated method', () => {
    expect(
      SubscribeMetadata.contractOf(DecoratedConsumer.prototype.handle),
    ).toBe(UserRegisteredV1);
  });

  it.each([
    ['an undecorated method', DecoratedConsumer.prototype.plain],
    ['a value that is not a function', 'user-registered'],
    ['an undefined value', undefined],
  ])('returns undefined for %s', (_label, value) => {
    expect(SubscribeMetadata.contractOf(value)).toBeUndefined();
  });
});
