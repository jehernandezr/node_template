import {
  AuthMethodReference,
  PlatformRole,
  TokenAudience,
} from '@contracts/identity';
import type { DeadLetteredMessage } from '@contracts/platform';
import type { UserActor } from '@platform/auth';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { InMemoryDeadLetterQueues } from '@platform/messaging';
import { ActorType } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';
import { DeadLetterQueueNotFoundError } from '../../../../shared/errors/dead-letter-queue-not-found.error.ts';
import { DeadLettersUseCase } from '../../application/dead-letters.use-case.ts';
import { DeadLettersController } from '../dead-letters.controller.ts';

const ids = new SequentialIdGenerator();
const OPERATOR = ids.next().toString();

const SUPPORT: UserActor = {
  kind: ActorType.User,
  userId: OPERATOR,
  tenantId: ids.next().toString(),
  homeTenantId: ids.next().toString(),
  sessionId: ids.next().toString(),
  audience: TokenAudience.Backoffice,
  authMethods: [AuthMethodReference.Passkey],
  authTime: 1_767_225_600,
  roles: [],
  platformRoles: [PlatformRole.Support],
  permissionVersion: '1.1',
  region: 'eu',
  sessionExpiresAt: 1_767_229_200,
  tokenId: 'jti-1',
};

const MESSAGE: DeadLetteredMessage = {
  messageId: 'm-1',
  type: 'billing.invoice.issued.v1',
  error: 'Timeout',
  errorCode: 'PLATFORM.DEPENDENCY.UNAVAILABLE',
  receiveCount: 5,
  sentAt: '2026-12-28T10:00:00.000Z',
};

describe('DeadLettersController', () => {
  const setup = () => {
    const queues = new InMemoryDeadLetterQueues().hold('billing', MESSAGE);
    const logger = new RecordingLogger();
    const controller = new DeadLettersController(
      new DeadLettersUseCase(queues, logger),
    );
    return { logger, controller };
  };

  it('lists the queues with their message counts', async () => {
    const { controller } = setup();

    await expect(controller.listDeadLetterQueues()).resolves.toEqual({
      queues: [{ queue: 'billing', messages: 1 }],
    });
  });

  it('reads the first messages of a queue', async () => {
    const { controller } = setup();

    await expect(
      controller.listDeadLetteredMessages({ queue: 'billing' }),
    ).resolves.toEqual({ queue: 'billing', messages: [MESSAGE] });
  });

  it('redrives a queue and logs the operator and the reason', async () => {
    const { logger, controller } = setup();

    const result = await controller.redriveDeadLetterQueue(
      { queue: 'billing', reason: 'Provider back up.' },
      SUPPORT,
    );

    expect(result).toEqual({ queue: 'billing', moved: 1 });
    expect(logger.infos.at(-1)?.fields).toMatchObject({
      queue: 'billing',
      operatorId: OPERATOR,
      reason: 'Provider back up.',
    });
    await expect(controller.listDeadLetterQueues()).resolves.toEqual({
      queues: [{ queue: 'billing', messages: 0 }],
    });
  });

  it('answers not found for a queue that does not exist', async () => {
    const { controller } = setup();

    await expect(
      controller.listDeadLetteredMessages({ queue: 'ghost' }),
    ).rejects.toBeInstanceOf(DeadLetterQueueNotFoundError);
    await expect(
      controller.redriveDeadLetterQueue(
        { queue: 'ghost', reason: 'x' },
        SUPPORT,
      ),
    ).rejects.toBeInstanceOf(DeadLetterQueueNotFoundError);
  });
});
