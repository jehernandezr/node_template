import { Global, Module } from '@nestjs/common';
import { Clock } from '@platform/kernel';
import {
  InMemoryReplayGuard,
  ReplayGuard,
  StandardWebhooksScheme,
  type WebhookSource,
} from '@platform/webhooks';

/** Global in-memory `ReplayGuard` for the test app and the gateway sender its signed route names. */
@Global()
@Module({
  providers: [
    {
      provide: ReplayGuard,
      useFactory: (clock: Clock) => new InMemoryReplayGuard(clock),
      inject: [Clock],
    },
  ],
  exports: [ReplayGuard],
})
export class WebhookDoublesModule {
  static readonly SECRET = `whsec_${Buffer.from('demo gateway secret').toString('base64')}`;
  static readonly SOURCES: readonly WebhookSource[] = [
    {
      name: 'gateway',
      scheme: new StandardWebhooksScheme(),
      secrets: [WebhookDoublesModule.SECRET],
      toleranceSeconds: 300,
    },
  ];
}
