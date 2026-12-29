import { defineServiceContract } from '@contracts/platform';
import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryReplayGuard } from '@platform/webhooks';
import { HttpProviders } from '../http.providers.ts';
import { WebhookDoublesModule } from './utils/index.ts';

const contract = defineServiceContract({
  service: 'demo',
  description: 'Empty contract.',
  routes: {},
});

describe('HttpProviders.signatureVerifier', () => {
  it('needs a ReplayGuard only when the service declares webhook senders', () => {
    const clock = new FixedClock();

    expect(
      HttpProviders.signatureVerifier([], null, clock).knows('gateway'),
    ).toBe(false);
    expect(() =>
      HttpProviders.signatureVerifier(
        WebhookDoublesModule.SOURCES,
        null,
        clock,
      ),
    ).toThrow('need a ReplayGuard');
    expect(
      HttpProviders.signatureVerifier(
        WebhookDoublesModule.SOURCES,
        new InMemoryReplayGuard(clock),
        clock,
      ).knows('gateway'),
    ).toBe(true);
  });

  it('builds the senders from the factory with its injected values', () => {
    const options = {
      contract,
      webhookSources: {
        inject: ['secret'],
        useFactory: (secret: string) =>
          WebhookDoublesModule.SOURCES.map((source) => ({
            ...source,
            secrets: [secret],
          })),
      },
    };

    const [source] = HttpProviders.sourcesOf(options, [
      WebhookDoublesModule.SECRET,
    ] as never[]);

    expect(source?.secrets).toEqual([WebhookDoublesModule.SECRET]);
    expect(HttpProviders.sourcesOf({ contract }, [])).toEqual([]);
  });
});
