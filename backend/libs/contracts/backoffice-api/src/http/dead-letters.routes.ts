import {
  Access,
  DeadLetteredMessagesSchema,
  DeadLetterQueueListSchema,
  DeadLetterRedriveSchema,
  defineRoute,
  EmptySchema,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { PlatformRole, SessionGuardErrors } from '@contracts/identity';
import { BackofficeApiRoute } from '../enums/identifiers.enum.ts';
import {
  DeadLetterQueueRequestSchema,
  RedriveDeadLetterQueueRequestSchema,
} from '../schemas/dead-letters.schema.ts';

const READERS = [
  PlatformRole.SuperAdmin,
  PlatformRole.Support,
  PlatformRole.ReadOnly,
];

/** `GET /v1/dead-letter-queues`: the dead-letter queues of the region with their approximate message counts. */
export const ListDeadLetterQueuesRoute = defineRoute({
  id: BackofficeApiRoute.ListDeadLetterQueues,
  method: HttpMethod.Get,
  path: '/v1/dead-letter-queues',
  request: EmptySchema,
  response: DeadLetterQueueListSchema,
  errors: [...SessionGuardErrors, PlatformErrorCode.AuthForbidden],
  access: Access.authenticated({ platformRoles: READERS }),
  description: 'Lists the dead-letter queues with their message counts.',
});

/**
 * `GET /v1/dead-letter-queues/{queue}/messages`: the first messages of a queue with the error each landed with. They
 * stay in the queue; reading them raises their receive count.
 */
export const ListDeadLetteredMessagesRoute = defineRoute({
  id: BackofficeApiRoute.ListDeadLetteredMessages,
  method: HttpMethod.Get,
  path: '/v1/dead-letter-queues/{queue}/messages',
  request: DeadLetterQueueRequestSchema,
  response: DeadLetteredMessagesSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.ResourceNotFound,
  ],
  access: Access.authenticated({ platformRoles: READERS }),
  description: 'Reads the first messages held in a dead-letter queue.',
});

/**
 * `POST /v1/dead-letter-queues/{queue}/redrive`: moves every message of a queue back to its source queue. The
 * operator and the reason go to the log. Only a super admin or support redrives.
 */
export const RedriveDeadLetterQueueRoute = defineRoute({
  id: BackofficeApiRoute.RedriveDeadLetterQueue,
  method: HttpMethod.Post,
  path: '/v1/dead-letter-queues/{queue}/redrive',
  request: RedriveDeadLetterQueueRequestSchema,
  response: DeadLetterRedriveSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.ResourceNotFound,
  ],
  access: Access.authenticated({
    platformRoles: [PlatformRole.SuperAdmin, PlatformRole.Support],
  }),
  description: 'Moves the messages of a dead-letter queue back to its source.',
});
