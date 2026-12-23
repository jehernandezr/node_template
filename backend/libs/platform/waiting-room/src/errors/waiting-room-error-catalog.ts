import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { WaitingRoomErrorCode } from './waiting-room-error-code.enum.ts';

/** Catalog of the `@platform/waiting-room` codes: a visitor sees them, so all are public. */
export const waitingRoomErrorCatalog = defineErrorCatalog(
  WaitingRoomErrorCode,
  {
    [WaitingRoomErrorCode.InvalidTicket]: ErrorSpecs.pub(
      401,
      false,
      'The queue ticket was not issued by this room or was altered.',
    ),
    [WaitingRoomErrorCode.InvalidPass]: ErrorSpecs.pub(
      403,
      false,
      'The admission pass was not issued by this room or was altered.',
    ),
    [WaitingRoomErrorCode.PassExpired]: ErrorSpecs.pub(
      403,
      false,
      'The admission pass expired; the visitor checks the queue again for a new one.',
    ),
  },
);
