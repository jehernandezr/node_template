import { Test } from '@nestjs/testing';
import { AccessTokenVerifier, AuthStateReader } from '@platform/auth';
import { ConfigModule } from '@platform/config/nest';
import { Clock, IdGenerator } from '@platform/kernel';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { LoggerPort } from '@platform/observability';
import { Global, Module } from '@nestjs/common';
import { RealtimePublisher } from '../../realtime-publisher.ts';
import { RealtimeStream } from '../../stream/realtime-stream.ts';
import { RealtimeTestAuth } from '../../__tests__/utils/index.ts';
import { RealtimeModule } from '../realtime.module.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const auth = RealtimeTestAuth.create();

@Global()
@Module({
  providers: [
    { provide: Clock, useFactory: async () => (await auth).clock },
    { provide: IdGenerator, useValue: new SequentialIdGenerator() },
    { provide: LoggerPort, useValue: new RecordingLogger() },
    {
      provide: AccessTokenVerifier,
      useFactory: async () => (await auth).verifier,
    },
    {
      provide: AuthStateReader,
      useFactory: async () => (await auth).state,
    },
  ],
  exports: [
    Clock,
    IdGenerator,
    LoggerPort,
    AccessTokenVerifier,
    AuthStateReader,
  ],
})
class PlatformStubsModule {}

describe('RealtimeModule', () => {
  it('publishes into the in-process stream when no adapter is given', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ env: {} }),
        PlatformStubsModule,
        RealtimeModule.forRoot({
          ssePath: '/v1/notifications/stream',
          socketNamespace: '/notifications',
          serveConnections: () => false,
        }),
      ],
    }).compile();

    await moduleRef
      .get(RealtimePublisher)
      .publish('user-ana', { type: 'notification', data: { n: 1 } });

    await expect(
      moduleRef.get(RealtimeStream).readAfter('user-ana', null, 10),
    ).resolves.toMatchObject([{ type: 'notification', data: { n: 1 } }]);
    await moduleRef.close();
  });
});
