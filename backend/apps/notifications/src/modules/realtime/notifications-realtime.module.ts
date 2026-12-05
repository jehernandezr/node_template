import { Module } from '@nestjs/common';
import {
  ValkeyPresenceTracker,
  ValkeyRealtimeStream,
} from '@platform/adapters-valkey';
import { ValkeyRealtimeModule } from '@platform/adapters-valkey/nest';
import { RealtimeModule } from '@platform/realtime/nest';
import { RealtimeFacade } from './application/realtime.facade.js';
import { StreamRealtimeFacade } from './application/stream-realtime.facade.js';

/** Streaming routes: SSE outside the contract, like `/health`, and the Socket.IO namespace. */
export const NotificationsStreamEndpoints = {
  ssePath: '/v1/notifications/stream',
  socketNamespace: '/notifications',
} as const;

/**
 * Real time for notifications: every process publishes to the per-user stream and serves the
 * connections that reach it. The `realtime` component deploys the same image apart from the API.
 */
@Module({
  imports: [
    ValkeyRealtimeModule,
    RealtimeModule.forRoot({
      ...NotificationsStreamEndpoints,
      stream: ValkeyRealtimeStream,
      presence: ValkeyPresenceTracker,
      serveConnections: () => true,
    }),
  ],
  providers: [{ provide: RealtimeFacade, useClass: StreamRealtimeFacade }],
  exports: [RealtimeFacade],
})
export class NotificationsRealtimeModule {}
