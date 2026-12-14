import { FixedClock } from '@platform/kernel/test-utils';

import { InMemoryPresenceTracker } from '../../presence/in-memory-presence-tracker.ts';
import { InMemoryRealtimeStream } from '../../stream/in-memory-realtime-stream.ts';

/** A stream whose store is down: every append fails. */
export class UnavailableRealtimeStream extends InMemoryRealtimeStream {
  override append(): Promise<string> {
    return Promise.reject(new Error('stream store down'));
  }
}

/** A presence tracker whose store is down: every read fails. */
export class UnavailablePresenceTracker extends InMemoryPresenceTracker {
  constructor() {
    super(new FixedClock());
  }

  override isOnline(): Promise<boolean> {
    return Promise.reject(new Error('presence store down'));
  }
}
