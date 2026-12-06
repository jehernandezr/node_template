import { PushSenderKind } from '../../../../shared/enums/push-sender-kind.enum.ts';
import { InMemoryPushSender } from '../in-memory-push-sender.ts';
import { NonePushSender } from '../none-push-sender.ts';
import { PushSenderSelector } from '../push-sender-selector.ts';

describe('PushSenderSelector', () => {
  it.each([
    [PushSenderKind.Memory, InMemoryPushSender],
    [PushSenderKind.None, NonePushSender],
  ])('builds the %s sender', (kind, sender) => {
    expect(
      new PushSenderSelector().select({ NOTIFICATIONS_PUSH_SENDER: kind }),
    ).toBeInstanceOf(sender);
  });
});
