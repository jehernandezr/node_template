import { Controller, Get } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AgreementType, AgreementsErrorCode } from '@contracts/agreements';
import type { Actor } from '@platform/auth';
import { TestActors } from '@platform/auth/test-utils';
import { HttpRequestKey } from '@platform/http/nest';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { InMemoryAgreementChecker } from '../../__tests__/utils/index.ts';
import { AgreementsGuard } from '../agreements.guard.ts';
import { RequiresAgreements } from '../requires-agreements.decorator.ts';

const ids = new SequentialIdGenerator();
const TENANT = ids.next().toString();

@Controller()
class ReportsController {
  @Get('shared')
  @RequiresAgreements(AgreementType.DataProcessingConsent)
  shared(): string {
    return 'ok';
  }

  @Get('open')
  open(): string {
    return 'ok';
  }
}

const user = TestActors.user(TENANT);

describe('AgreementsGuard', () => {
  const agreements = new InMemoryAgreementChecker();
  agreements.leavePending(user.userId, {
    key: 'data-sharing',
    type: AgreementType.DataProcessingConsent,
    blocking: true,
  });
  const guard = new AgreementsGuard(new Reflector(), agreements);

  const contextFor = (handler: keyof ReportsController, actor: Actor) => ({
    getHandler: () => ReportsController.prototype[handler],
    switchToHttp: () => ({
      getRequest: () => ({ [HttpRequestKey.Call]: { actor } }),
    }),
  });

  it('rejects a person with a blocking agreement of the route pending', async () => {
    await expect(
      guard.canActivate(contextFor('shared', user) as never),
    ).rejects.toMatchObject({ code: AgreementsErrorCode.AcceptanceRequired });
    expect(agreements.asked.at(-1)).toEqual({
      tenantId: user.tenantId,
      userId: user.userId,
      homeTenantId: user.homeTenantId,
      roles: user.roles,
      region: user.region,
    });
  });

  it('lets a service account through: agreements bind people', async () => {
    await expect(
      guard.canActivate(
        contextFor('shared', TestActors.serviceAccount(TENANT)) as never,
      ),
    ).resolves.toBe(true);
  });

  it('lets through a route without agreements', async () => {
    await expect(
      guard.canActivate(contextFor('open', user) as never),
    ).resolves.toBe(true);
  });
});
