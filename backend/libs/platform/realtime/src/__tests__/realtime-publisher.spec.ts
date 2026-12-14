import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryPresenceTracker } from '../presence/in-memory-presence-tracker.ts';
import { RealtimePublisher } from '../realtime-publisher.ts';
import { InMemoryRealtimeStream } from '../stream/in-memory-realtime-stream.ts';
import {
  UnavailablePresenceTracker,
  UnavailableRealtimeStream,
} from './utils/index.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

describe('RealtimePublisher', () => {
  it('appends the frame to the user stream', async () => {
    const stream = new InMemoryRealtimeStream();
    const publisher = new RealtimePublisher(
      stream,
      new InMemoryPresenceTracker(new FixedClock()),
      new RecordingLogger(),
    );

    await expect(
      publisher.publish('user-1', { type: 'notification', data: {} }),
    ).resolves.toEqual(expect.any(String));
  });

  it('drops the frame without failing the caller when the stream store is down', async () => {
    const publisher = new RealtimePublisher(
      new UnavailableRealtimeStream(),
      new InMemoryPresenceTracker(new FixedClock()),
      new RecordingLogger(),
    );

    await expect(
      publisher.publish('user-1', { type: 'notification', data: {} }),
    ).resolves.toBeNull();
  });

  it('counts the user as offline when presence cannot be read', async () => {
    const publisher = new RealtimePublisher(
      new InMemoryRealtimeStream(),
      new UnavailablePresenceTracker(),
      new RecordingLogger(),
    );

    await expect(publisher.isOnline('user-1')).resolves.toBe(false);
  });
});
