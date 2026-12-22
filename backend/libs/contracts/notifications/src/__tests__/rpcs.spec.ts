import { Compensation, validateContract } from '@contracts/platform';
import { notificationsContract } from '../contract.ts';
import {
  NotificationsErrorCode,
  NotificationsRpc,
} from '../enums/identifiers.enum.ts';
import {
  EmailTemplate,
  NotificationType,
  TemplateParameter,
} from '../enums/notifications.enum.ts';
import {
  EraseNotificationsUserDataRpc,
  RestoreNotificationsUserDataRpc,
  NotifyUserRpc,
  SendEmailRpc,
  SendSmsRpc,
  WithdrawNotificationRpc,
} from '../internal/notification.rpcs.ts';
import {
  NotifyUserInputSchema,
  SendEmailInputSchema,
} from '../schemas/notification.schema.ts';
import { Ids, UuidV4 } from './utils/fixtures.ts';

const calls = Object.values(notificationsContract.rpcs);
const byId = new Map(calls.map((op) => [op.id, op]));

const user = { userId: Ids.user, homeTenantId: Ids.tenant };

const validEmail = {
  messageId: Ids.item,
  template: EmailTemplate.MfaCode,
  to: 'ana@example.com',
  parameters: [{ name: TemplateParameter.Code, value: '123456' }],
};

describe('notifications internal RPCs', () => {
  it('uses every NotificationsRpc value exactly once', () => {
    const ids = calls.map((op) => op.id);
    expect([...ids].sort()).toEqual(Object.values(NotificationsRpc).sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(
    calls
      .filter((op) => op.id !== NotificationsRpc.SendSms)
      .map((op) => [op.id, op] as const),
  )('makes %s idempotent', (_id, op) => {
    expect(op.idempotent).toBe(true);
  });

  it('never retries an SMS, so a slow provider does not send the same code twice', () => {
    expect(SendSmsRpc.idempotent).toBe(false);
  });

  it('has only the tenant directory describe, the job reads and the flag list as read calls', () => {
    expect(calls.filter((op) => !op.mutating).map((op) => op.id)).toEqual([
      NotificationsRpc.ScheduledJobsList,
      NotificationsRpc.ScheduledJobRuns,
      NotificationsRpc.LongJobsList,
      NotificationsRpc.FeatureFlagsList,
      NotificationsRpc.TenantDirectoryDescribe,
    ]);
  });

  it('compensates the user-data erase with the restore', () => {
    expect(EraseNotificationsUserDataRpc.compensatedBy).toBe(
      NotificationsRpc.RestoreUserData,
    );
  });

  it('compensates the notification with its withdrawal', () => {
    expect(NotifyUserRpc.compensatedBy).toBe(
      NotificationsRpc.WithdrawNotification,
    );
  });

  it('declares no compensation for its own RPCs, with a reason', () => {
    for (const op of [
      SendEmailRpc,
      WithdrawNotificationRpc,
      RestoreNotificationsUserDataRpc,
    ]) {
      expect(op.compensatedBy).toBe(Compensation.None);
      expect(op.compensationReason?.trim().length).toBeGreaterThan(0);
    }
  });

  it('declares no compensation for abort and cleanup, with a reason', () => {
    for (const id of [
      NotificationsRpc.TenantMoveAbort,
      NotificationsRpc.TenantMoveCleanup,
    ]) {
      expect(byId.get(id)?.compensatedBy).toBe(Compensation.None);
      expect(byId.get(id)?.compensationReason?.trim().length).toBeGreaterThan(
        0,
      );
    }
  });

  it('compensates sync and finalize of the tenant move with the abort', () => {
    expect(byId.get(NotificationsRpc.TenantMoveSync)?.compensatedBy).toBe(
      NotificationsRpc.TenantMoveAbort,
    );
    expect(byId.get(NotificationsRpc.TenantMoveFinalize)?.compensatedBy).toBe(
      NotificationsRpc.TenantMoveAbort,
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
    expect(SendEmailRpc.errors).toEqual([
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
