import { Compensation, validateContract } from '@contracts/platform';
import { notificationsContract } from '../contract.ts';
import {
  NotificationsErrorCode,
  NotificationsCall,
} from '../enums/identifiers.enum.ts';
import {
  EmailTemplate,
  NotificationType,
  TemplateParameter,
} from '../enums/notifications.enum.ts';
import {
  EraseNotificationsUserDataCall,
  RestoreNotificationsUserDataCall,
  NotifyUserCall,
  SendEmailCall,
  WithdrawNotificationCall,
} from '../internal/notification.calls.ts';
import {
  NotifyUserInputSchema,
  SendEmailInputSchema,
} from '../schemas/notification.schema.ts';
import { Ids, UuidV4 } from './utils/fixtures.ts';

const calls = Object.values(notificationsContract.calls);
const byId = new Map(calls.map((op) => [op.id, op]));

const user = { userId: Ids.user, homeTenantId: Ids.tenant };

const validEmail = {
  messageId: Ids.item,
  template: EmailTemplate.MfaCode,
  to: 'ana@example.com',
  parameters: [{ name: TemplateParameter.Code, value: '123456' }],
};

describe('notifications internal calls', () => {
  it('uses every NotificationsCall value exactly once', () => {
    const ids = calls.map((op) => op.id);
    expect([...ids].sort()).toEqual(Object.values(NotificationsCall).sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(calls.map((op) => [op.id, op] as const))(
    'makes %s idempotent',
    (_id, op) => {
      expect(op.idempotent).toBe(true);
    },
  );

  it('has only the tenant directory describe and the saga list as read calls', () => {
    expect(calls.filter((op) => !op.mutating).map((op) => op.id)).toEqual([
      NotificationsCall.TenantDirectoryDescribe,
      NotificationsCall.TenantSagasList,
    ]);
  });

  it('compensates the user-data erase with the restore', () => {
    expect(EraseNotificationsUserDataCall.compensatedBy).toBe(
      NotificationsCall.RestoreUserData,
    );
  });

  it('compensates the notification with its withdrawal', () => {
    expect(NotifyUserCall.compensatedBy).toBe(
      NotificationsCall.WithdrawNotification,
    );
  });

  it('declares no compensation for its own calls, with a reason', () => {
    for (const op of [
      SendEmailCall,
      WithdrawNotificationCall,
      RestoreNotificationsUserDataCall,
    ]) {
      expect(op.compensatedBy).toBe(Compensation.None);
      expect(op.compensationReason?.trim().length).toBeGreaterThan(0);
    }
  });

  it('declares no compensation for abort and cleanup, with a reason', () => {
    for (const id of [
      NotificationsCall.TenantMoveAbort,
      NotificationsCall.TenantMoveCleanup,
    ]) {
      expect(byId.get(id)?.compensatedBy).toBe(Compensation.None);
      expect(byId.get(id)?.compensationReason?.trim().length).toBeGreaterThan(
        0,
      );
    }
  });

  it('compensates sync and finalize of the tenant move with the abort', () => {
    expect(byId.get(NotificationsCall.TenantMoveSync)?.compensatedBy).toBe(
      NotificationsCall.TenantMoveAbort,
    );
    expect(byId.get(NotificationsCall.TenantMoveFinalize)?.compensatedBy).toBe(
      NotificationsCall.TenantMoveAbort,
    );
  });

  it('accepts a valid email and rejects the invalid ones', () => {
    expect(validateContract(SendEmailInputSchema, validEmail).ok).toBe(true);
    expect(
      validateContract(SendEmailInputSchema, { ...validEmail, to: 'nope' }).ok,
    ).toBe(false);
    expect(
      validateContract(SendEmailInputSchema, {
        ...validEmail,
        parameters: Array.from({ length: 11 }, () => ({
          name: TemplateParameter.Code,
          value: '1',
        })),
      }).ok,
    ).toBe(false);
    expect(
      validateContract(SendEmailInputSchema, {
        ...validEmail,
        messageId: UuidV4,
      }).ok,
    ).toBe(false);
  });

  it('declares the internal codes on the email send', () => {
    expect(SendEmailCall.errors).toEqual([
      NotificationsErrorCode.EmailRecipientSuppressed,
      NotificationsErrorCode.EmailTemplateUnknown,
      NotificationsErrorCode.EmailTemplateParameterMissing,
    ]);
  });

  it('accepts a valid notify and rejects a user without home tenant', () => {
    const input = {
      notificationId: Ids.item,
      user,
      tenantId: Ids.tenant,
      type: NotificationType.SecurityAlert,
      parameters: [],
    };
    expect(validateContract(NotifyUserInputSchema, input).ok).toBe(true);
    expect(
      validateContract(NotifyUserInputSchema, {
        ...input,
        user: { userId: Ids.user },
      }).ok,
    ).toBe(false);
  });
});
