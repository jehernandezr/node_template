import {
  DiscoveryModule,
  DiscoveryService,
  MetadataScanner,
} from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ProviderMethodScanner } from '../provider-method-scanner.ts';

/** A provider with two methods, registered under its class and again under an alias. */
class Greeter {
  greet(): string {
    return 'hello';
  }

  wave(): string {
    return 'wave';
  }
}

/** Token of the alias of `Greeter`. */
abstract class GreeterAlias {}

describe('ProviderMethodScanner', () => {
  it('visits each method of each provider instance once, even under several tokens', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [Greeter, { provide: GreeterAlias, useExisting: Greeter }],
    }).compile();
    const visits: string[] = [];

    new ProviderMethodScanner(
      moduleRef.get(DiscoveryService),
      new MetadataScanner(),
    ).scan((instance, name) => {
      if (instance instanceof Greeter) {
        visits.push(name);
      }
    });

    expect(visits.sort()).toEqual(['greet', 'wave']);
  });
});
