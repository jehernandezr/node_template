import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AgreementType } from '@contracts/agreements';
import { ActorGuards } from '@platform/auth';
import { HttpRequestKey, type PipelineRequest } from '@platform/http/nest';
import { AgreementChecker } from '../agreement-checker.ts';
import { REQUIRED_AGREEMENTS } from './requires-agreements-metadata.ts';

/**
 * Rejects with `AGREEMENTS.ACCEPTANCE.REQUIRED` a person whose blocking agreements of the route's types are not
 * accepted. Agreements bind people and their tenants: a service account, a customer or the system passes.
 */
@Injectable()
export class AgreementsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly agreements: AgreementChecker,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const types = this.reflector.get<readonly AgreementType[] | undefined>(
      REQUIRED_AGREEMENTS,
      context.getHandler(),
    );
    const actor = context.switchToHttp().getRequest<PipelineRequest>()[
      HttpRequestKey.Call
    ]?.actor;
    if (
      types === undefined ||
      types.length === 0 ||
      actor === undefined ||
      !ActorGuards.isUser(actor)
    ) {
      return true;
    }
    await this.agreements.enforce(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        homeTenantId: actor.homeTenantId,
        roles: [...actor.roles],
        region: actor.region,
      },
      types,
    );
    return true;
  }
}
