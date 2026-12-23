import { PlatformErrorCode } from '@contracts/platform';
import {
  Eventually,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RecordingLogger } from '@platform/observability/test-utils';
import { InMemoryAuthState } from '@platform/auth/test-utils';
import { AuthStateStreamRevocations } from '../auth/auth-state-stream-revocations.ts';
import type { StreamPrincipal } from '../auth/stream-principal.ts';
import { StreamRejection } from '../auth/stream-rejection.ts';
import { StreamRejectionStatus } from '../auth/stream-rejection-status.enum.ts';
import { TopicAuthorizer } from '../auth/topic-authorizer.ts';
import { InMemoryPresenceTracker } from '../presence/in-memory-presence-tracker.ts';
import { RealtimePublisher } from '../realtime-publisher.ts';
import { RealtimeConnections } from '../session/realtime-connections.ts';
import { InMemoryRealtimeStream } from '../stream/in-memory-realtime-stream.ts';
import { RealtimeTopics } from '../stream/realtime-topics.ts';
import { RealtimeTestAuth, RecordingSink } from './utils/index.ts';

const HEARTBEAT_MS = 60_000;

const principal: StreamPrincipal = {
  userId: RealtimeTestAuth.USER_ID,
  tenantId: RealtimeTestAuth.TENANT_ID,
  homeTenantId: RealtimeTestAuth.HOME_TENANT_ID,
  sessionId: RealtimeTestAuth.SESSION_ID,
  sessionExpiresAt: 4_102_444_800,
};

/** Lets a principal follow only the topics on its list. */
class ListedTopics extends TopicAuthorizer {
  constructor(private readonly allowed: readonly string[]) {
    super();
  }

  override async canFollow(
    _principal: StreamPrincipal,
    topic: string,
  ): Promise<boolean> {
    return this.allowed.includes(topic);
  }
}

const setup = (authorizer?: TopicAuthorizer) => {
  const stream = new InMemoryRealtimeStream();
  const presence = new InMemoryPresenceTracker(new FixedClock());
  const connections = new RealtimeConnections(
    stream,
    presence,
    new AuthStateStreamRevocations(new InMemoryAuthState()),
    new SequentialIdGenerator(),
    new FixedClock(),
    new RecordingLogger(),
    HEARTBEAT_MS,
    0,
    authorizer,
  );
  const publisher = new RealtimePublisher(
    stream,
    presence,
    new RecordingLogger(),
  );
  return { connections, publisher };
};

describe('RealtimeTopics', () => {
  it('reads a comma separated list without repeats', () => {
    expect(RealtimeTopics.parse('showtime:42,chat.room-1,showtime:42')).toEqual(
      ['showtime:42', 'chat.room-1'],
    );
    expect(RealtimeTopics.parse(['seats_7'])).toEqual(['seats_7']);
    expect(RealtimeTopics.parse(undefined)).toEqual([]);
    expect(RealtimeTopics.parse('')).toEqual([]);
  });

  it('refuses malformed names and lists over the limit', () => {
    expect(RealtimeTopics.parse('Upper')).toBeNull();
    expect(RealtimeTopics.parse('a,,b')).toBeNull();
    expect(RealtimeTopics.parse([7])).toBeNull();
    expect(
      RealtimeTopics.parse(
        Array.from(
          { length: RealtimeTopics.MAX_PER_CONNECTION + 1 },
          (_, index) => `t${index}`,
        ),
      ),
    ).toBeNull();
  });

  it('keeps each topic inside its tenant', () => {
    expect(RealtimeTopics.channelOf('tenant-a', 'seats')).not.toBe(
      RealtimeTopics.channelOf('tenant-b', 'seats'),
    );
  });
});

describe('RealtimeConnections topics', () => {
  it('rejects a malformed topic list with 400', async () => {
    const { connections } = setup();

    const result = await connections.topicsFor(principal, 'Bad Topic');

    expect(result).toBeInstanceOf(StreamRejection);
    expect(result).toMatchObject({
      status: StreamRejectionStatus.Invalid,
      code: PlatformErrorCode.ValidationInvalidFormat,
    });
  });

  it('rejects a topic the authorizer refuses with 403', async () => {
    const { connections } = setup(new ListedTopics(['seats']));

    const result = await connections.topicsFor(principal, 'seats,admin');

    expect(result).toMatchObject({
      status: StreamRejectionStatus.Forbidden,
      code: PlatformErrorCode.AuthForbidden,
    });
  });

  it('delivers broadcasts of a followed topic of the tenant, marked with the topic', async () => {
    const { connections, publisher } = setup();
    const sink = new RecordingSink();
    const topics = await connections.topicsFor(principal, 'seats');
    if (topics instanceof StreamRejection) {
      throw new Error('topics rejected');
    }
    const connection = await connections.connect(
      principal,
      sink,
      undefined,
      topics,
    );

    await publisher.broadcast(principal.tenantId, 'seats', {
      type: 'seat.held',
      data: { seat: 'A1' },
    });
    await publisher.broadcast('another-tenant', 'seats', {
      type: 'seat.held',
      data: { seat: 'B2' },
    });
    await publisher.broadcast(principal.tenantId, 'other', {
      type: 'seat.held',
      data: { seat: 'C3' },
    });

    await Eventually.until(() => sink.sent.length >= 1);
    expect(sink.sent[0]).toMatchObject({
      type: 'seat.held',
      topic: 'seats',
      data: { seat: 'A1' },
    });
    await connection.close();
  });
});
