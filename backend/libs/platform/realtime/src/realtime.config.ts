import { DurationMs } from '@platform/kernel';
import {
  ConfigSection,
  envDuration,
  envList,
  envNumber,
} from '@platform/config';
import { z } from 'zod';
import { RealtimeAuthKind } from './realtime-auth-kind.enum.ts';
import { RealtimeTransportKind } from './realtime-transport-kind.enum.ts';

export const realtimeConfigSchema = z.object({
  REALTIME_TRANSPORTS: envList()
    .pipe(z.array(z.enum(RealtimeTransportKind)).min(1))
    .default([RealtimeTransportKind.Sse, RealtimeTransportKind.SocketIo]),
  REALTIME_AUTH: z.enum(RealtimeAuthKind).default(RealtimeAuthKind.Bearer),
  /** Heartbeat of each connection: below the 60 s CloudFront origin read timeout in front of the real-time ALB. */
  REALTIME_HEARTBEAT: envDuration().default(20 * DurationMs.Second),
  /** Frames that each user's stream retains for resuming. */
  REALTIME_STREAM_RETAINED: envNumber({ min: 10 }).default(1000),
  /** Lifetime of a user's stream without new frames: covers a reconnection after hours without network. */
  REALTIME_STREAM_TTL: envDuration().default(24 * DurationMs.Hour),
  /**
   * Connections one instance holds open. Past it, a new stream is refused with 503 `PLATFORM.RESILIENCE.OVERLOADED`
   * and `Retry-After`, and the client reconnects to another instance; `0` turns the limit off.
   */
  REALTIME_MAX_CONNECTIONS: envNumber({ min: 0 }).default(10000),
});

export type RealtimeSettings = z.output<typeof realtimeConfigSchema>;

export const RealtimeConfig = new ConfigSection<RealtimeSettings>(
  'realtime',
  realtimeConfigSchema,
);
