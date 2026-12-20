import {
  NotificationsErrorCode,
  SendSmsRpc,
  SmsTemplate,
  type SendSmsInput,
  type SendSmsResult,
} from '@contracts/notifications';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { NotificationsUnavailableError } from '../../../../shared/errors/notifications-unavailable.error.ts';
import { NotificationsIdentitySmsSender } from '../notifications-identity-sms-sender.ts';

const PHONE = '+573001234567';
const BROKEN = '+573009999999';

/** Fake notifications: stores each requested SMS and refuses the broken number. */
class RecordingSendSmsHandler extends RpcHandler<typeof SendSmsRpc> {
  readonly received: SendSmsInput[] = [];

  override async handle(
    input: SendSmsInput,
  ): Promise<HandlerResult<SendSmsResult>> {
    if (input.to === BROKEN) {
      return {
        outcome: RpcOutcome.businessError(
          NotificationsErrorCode.EmailTemplateUnknown,
        ),
      };
    }
    this.received.push(input);
    return { outcome: RpcOutcome.success({}) };
  }
}

const setup = () => {
  const ids = new SequentialIdGenerator();
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: [SendSmsRpc],
  });
  const notifications = new RecordingSendSmsHandler();
  api.router.register(SendSmsRpc, notifications);
  return {
    notifications,
    sender: new NotificationsIdentitySmsSender(api.client, ids),
  };
};

describe('NotificationsIdentitySmsSender', () => {
  it('asks notifications for the SMS with its template, language and code', async () => {
    const { sender, notifications } = setup();

    await sender.send({
      template: SmsTemplate.SignInCode,
      to: PHONE,
      locale: 'es-CO',
      code: '123456',
    });

    expect(notifications.received).toEqual([
      {
        template: SmsTemplate.SignInCode,
        to: PHONE,
        locale: 'es-CO',
        code: '123456',
      },
    ]);
  });

  it('fails with NotificationsUnavailableError when notifications does not send it', async () => {
    const { sender } = setup();

    await expect(
      sender.send({
        template: SmsTemplate.PhoneVerification,
        to: BROKEN,
        locale: 'en',
        code: '123456',
      }),
    ).rejects.toBeInstanceOf(NotificationsUnavailableError);
  });
});
