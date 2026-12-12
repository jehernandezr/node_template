import { randomBytes, randomUUID } from 'node:crypto';
import { ListInvoicesRoute } from '@contracts/billing';
import {
  ConfirmEmailVerificationRoute,
  CreateTenantRoute,
  MfaFactor,
  RequestMfaChallengeRoute,
  SignInRoute,
  SignInStatus,
  SignUpRoute,
  SwitchTenantRoute,
  VerifyMfaRoute,
} from '@contracts/identity';
import { TenantSagaStatus } from '@contracts/platform';
import { GetSagaRoute, type SagaSummary } from '@contracts/sagas';
import {
  AppNotificationSchema,
  NotificationFrameType,
  NotificationType,
} from '@contracts/notifications';
import { CreateTaskRoute, GetTaskRoute, TaskStatus } from '@contracts/tasks';
import { ContractClient } from '../contract-client.ts';
import { MailboxFactory } from '../mailbox-factory.ts';
import { MailedCode } from '../mailed-code.ts';
import { MailedCodeKind } from '../mailed-code-kind.enum.ts';
import { NewDevice } from '../new-device.ts';
import { PollingWait } from '../polling-wait.ts';
import { SmokeSettings } from '../smoke-settings.ts';
import type { SseEvent } from '../sse-frame-parser.ts';
import { SseStream } from '../sse-stream.ts';

describe('deploy smoke over the public API, in order, as an account it signs up', () => {
  const MAIL_TIMEOUT_MS = 90_000;
  const SAGA_TIMEOUT_MS = 90_000;
  const SAGA_POLL_MS = 1_000;
  const NOTICE_TIMEOUT_MS = 30_000;
  const CLOCK_SKEW_MS = 5_000;
  const PASSWORD_BYTES = 24;
  const STREAM_PATH = '/v1/notifications/stream';
  const UNFINISHED_SAGA: ReadonlySet<TenantSagaStatus> = new Set([
    TenantSagaStatus.Running,
    TenantSagaStatus.Suspended,
    TenantSagaStatus.Compensating,
  ]);

  jest.setTimeout(300_000);

  const settings = SmokeSettings.from(process.env);
  const api = new ContractClient(settings.baseUrl);
  const mailbox = new MailboxFactory().open(settings);
  const email = mailbox.newAddress();
  const password = randomBytes(PASSWORD_BYTES).toString('base64url');
  let homeToken = '';
  let tenantToken = '';
  let signedInAt = 0;

  afterAll(() => mailbox.close());

  it('signs up a new account and confirms its email with the code of the verification email', async () => {
    await api.call(SignUpRoute, {
      email,
      password,
      displayName: 'Deploy smoke',
      locale: 'en',
    });
    const verification = await mailbox.waitFor(
      email,
      MailedCode.carriedBy(MailedCodeKind.EmailVerification),
      MAIL_TIMEOUT_MS,
    );

    await expect(
      api.call(ConfirmEmailVerificationRoute, {
        token: MailedCode.of(MailedCodeKind.EmailVerification, verification),
      }),
    ).resolves.toBeUndefined();
  });

  it('signs in from a new device and answers the MFA challenge with the emailed code', async () => {
    signedInAt = Date.now();
    const signIn = await api.call(SignInRoute, { email, password });
    const mfaToken = signIn.mfa?.mfaToken ?? '';
    const challenge = await api.call(RequestMfaChallengeRoute, {
      mfaToken,
      method: MfaFactor.EmailOtp,
    });
    const mfaEmail = await mailbox.waitFor(
      email,
      MailedCode.carriedBy(MailedCodeKind.MfaCode),
      MAIL_TIMEOUT_MS,
    );
    const verified = await api.call(VerifyMfaRoute, {
      mfaToken,
      challengeId: challenge.challengeId,
      code: MailedCode.of(MailedCodeKind.MfaCode, mfaEmail),
      devicePublicKey: new NewDevice().publicKey,
    });
    homeToken = verified.tokens?.accessToken ?? '';

    expect(signIn.status).toBe(SignInStatus.MfaRequired);
    expect(signIn.mfa?.methods).toContain(MfaFactor.EmailOtp);
    expect(verified.status).toBe(SignInStatus.Authenticated);
    expect(homeToken).not.toBe('');
  });

  it('opens an organization tenant, waits for its onboarding saga and switches the session into it', async () => {
    const created = await api.call(
      CreateTenantRoute,
      { slug: `smoke-${randomUUID()}`, name: 'Deploy smoke' },
      homeToken,
    );
    const saga = await new PollingWait(SAGA_POLL_MS).until<SagaSummary>(
      async () => {
        const read = await api.find(
          GetSagaRoute,
          { sagaId: created.sagaId },
          homeToken,
        );
        return read === null || UNFINISHED_SAGA.has(read.status) ? null : read;
      },
      SAGA_TIMEOUT_MS,
      `The end of saga ${created.sagaId}`,
    );
    expect(saga).toMatchObject({ status: TenantSagaStatus.Completed });

    const switched = await api.call(
      SwitchTenantRoute,
      { tenantId: created.tenantId },
      homeToken,
    );
    tenantToken = switched.accessToken;

    expect(tenantToken).not.toBe('');
  });

  it('creates a task and reads it back', async () => {
    const title = `Deploy smoke ${new Date(signedInAt).toISOString()}`;

    const created = await api.call(CreateTaskRoute, { title }, tenantToken);
    const read = await api.call(
      GetTaskRoute,
      { taskId: created.id },
      tenantToken,
    );

    expect(read).toMatchObject({
      id: created.id,
      title,
      status: TaskStatus.Open,
    });
  });

  it('receives the security notice of its new device on the SSE stream', async () => {
    const since = signedInAt - CLOCK_SKEW_MS;
    const isNotice = (frame: SseEvent): boolean => {
      if (frame.event !== NotificationFrameType.Notification) return false;
      const notice = AppNotificationSchema.safeParse(frame.data);
      return (
        notice.success &&
        notice.data.type === NotificationType.SecurityAlert &&
        Date.parse(notice.data.createdAt) >= since
      );
    };
    const stream = await SseStream.open(
      api.url(STREAM_PATH),
      homeToken,
      SseStream.resumeIdAt(since),
    );

    try {
      await expect(
        stream.waitFor(isNotice, NOTICE_TIMEOUT_MS),
      ).resolves.toMatchObject({ event: NotificationFrameType.Notification });
    } finally {
      stream.close();
    }
  });

  it('lists the invoices of the new tenant as the contract describes them', async () => {
    const page = await api.call(ListInvoicesRoute, {}, tenantToken);

    expect(Array.isArray(page.items)).toBe(true);
  });
});
