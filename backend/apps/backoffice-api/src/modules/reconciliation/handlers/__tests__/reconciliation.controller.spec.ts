import {
  AuthMethodReference,
  PlatformRole,
  TokenAudience,
} from '@contracts/identity';
import type { ServiceReconciliationExceptions } from '@contracts/backoffice-api';
import type {
  ReconcilePaymentsInput,
  ReconcilePaymentsResult,
} from '@contracts/billing';
import type { ReconciliationExceptionChange } from '@contracts/platform';
import type { UserActor } from '@platform/auth';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ActorType } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';
import { ReconciliationUseCase } from '../../application/reconciliation.use-case.ts';
import { ServiceReconciliation } from '../../ports/service-reconciliation.ts';
import { ReconciliationController } from '../reconciliation.controller.ts';

const ids = new SequentialIdGenerator();
const OPERATOR = ids.next().toString();

const FINANCE: UserActor = {
  kind: ActorType.User,
  userId: OPERATOR,
  tenantId: ids.next().toString(),
  homeTenantId: ids.next().toString(),
  sessionId: ids.next().toString(),
  audience: TokenAudience.Backoffice,
  authMethods: [AuthMethodReference.Passkey],
  authTime: 1_767_225_600,
  roles: [],
  platformRoles: [PlatformRole.Finance],
  permissionVersion: '1.1',
  region: 'eu',
  sessionExpiresAt: 1_767_229_200,
  tokenId: 'jti-1',
};

/** Billing with no open exceptions, applying every change it is asked for. */
class RecordingReconciliation extends ServiceReconciliation {
  readonly assigned: [string, string, string][] = [];
  readonly resolved: [string, string, string, string][] = [];

  override async exceptions(): Promise<ServiceReconciliationExceptions[]> {
    return [{ service: 'billing', available: true, exceptions: [] }];
  }

  override async assign(
    service: string,
    exceptionId: string,
    ownerId: string,
  ): Promise<ReconciliationExceptionChange> {
    this.assigned.push([service, exceptionId, ownerId]);
    return { exceptionId, changed: true };
  }

  override async resolve(
    service: string,
    exceptionId: string,
    resolvedBy: string,
    resolution: string,
  ): Promise<ReconciliationExceptionChange> {
    this.resolved.push([service, exceptionId, resolvedBy, resolution]);
    return { exceptionId, changed: true };
  }

  override async reconcilePayments(
    report: ReconcilePaymentsInput,
  ): Promise<ReconcilePaymentsResult> {
    return {
      matched: report.lines.length,
      unmatchedInvoices: 0,
      unmatchedLines: 0,
      opened: 0,
      closed: 0,
    };
  }
}

describe('ReconciliationController', () => {
  const setup = () => {
    const services = new RecordingReconciliation();
    const logger = new RecordingLogger();
    const controller = new ReconciliationController(
      new ReconciliationUseCase(services, logger),
    );
    return { services, logger, controller };
  };

  it('lists the open exceptions of every service that reconciles', async () => {
    const { controller } = setup();

    await expect(controller.listReconciliationExceptions()).resolves.toEqual({
      services: [{ service: 'billing', available: true, exceptions: [] }],
    });
  });

  it('assigns an exception and logs the operator', async () => {
    const { services, logger, controller } = setup();

    const result = await controller.assignReconciliationException(
      { service: 'billing', exceptionId: 'exc-1', ownerId: 'ana' },
      FINANCE,
    );

    expect(result).toEqual({ exceptionId: 'exc-1', changed: true });
    expect(services.assigned).toEqual([['billing', 'exc-1', 'ana']]);
    expect(logger.entries.at(-1)?.fields).toMatchObject({
      ownerId: 'ana',
      operatorId: OPERATOR,
    });
  });

  it('resolves an exception in the name of the operator', async () => {
    const { services, controller } = setup();

    await controller.resolveReconciliationException(
      {
        service: 'billing',
        exceptionId: 'exc-1',
        resolution: 'Bank fee booked by hand.',
      },
      FINANCE,
    );

    expect(services.resolved).toEqual([
      ['billing', 'exc-1', OPERATOR, 'Bank fee booked by hand.'],
    ]);
  });

  it('runs the payment reconciliation and logs the operator who sent the report', async () => {
    const { logger, controller } = setup();

    const result = await controller.reconcileBillingPayments(
      {
        tenantId: ids.next().toString(),
        run: 'settlement-2026-12-28',
        from: '2026-12-28T00:00:00.000Z',
        to: '2026-12-29T00:00:00.000Z',
        lines: [],
      },
      FINANCE,
    );

    expect(result).toMatchObject({ matched: 0, opened: 0 });
    expect(logger.entries.at(-1)?.fields).toMatchObject({
      run: 'settlement-2026-12-28',
      operatorId: OPERATOR,
    });
  });
});
