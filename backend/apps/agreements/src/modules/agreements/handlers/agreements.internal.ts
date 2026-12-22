import { Injectable } from '@nestjs/common';
import {
  CheckPendingAgreementsRpc,
  ListAgreementsRpc,
  PublishAgreementVersionRpc,
  type AgreementList,
  type AgreementVersionView,
  type CheckPendingInput,
  type PendingAgreements,
  type PublishAgreementVersionInput,
} from '@contracts/agreements';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import { ListAgreementsUseCase } from '../application/list-agreements.use-case.ts';
import { PendingAgreementsUseCase } from '../application/pending-agreements.use-case.ts';
import { PublishAgreementVersionUseCase } from '../application/publish-agreement-version.use-case.ts';

/** The internal RPCs of agreements: publishing versions from the backoffice and the pending check of a guard. */
@Injectable()
export class AgreementsInternalHandler {
  constructor(
    private readonly publish: PublishAgreementVersionUseCase,
    private readonly list: ListAgreementsUseCase,
    private readonly pending: PendingAgreementsUseCase,
  ) {}

  /**
   * Appends a version, creating the agreement on its first version.
   * @param input Agreement and version.
   * @returns The published version.
   */
  @InternalHandler(PublishAgreementVersionRpc)
  async publishVersion(
    input: PublishAgreementVersionInput,
  ): Promise<HandlerResult<AgreementVersionView>> {
    return { outcome: RpcOutcome.success(await this.publish.execute(input)) };
  }

  /**
   * Every agreement with its versions.
   * @returns The agreements.
   */
  @InternalHandler(ListAgreementsRpc)
  async listAgreements(): Promise<HandlerResult<AgreementList>> {
    return { outcome: RpcOutcome.success(await this.list.execute()) };
  }

  /**
   * What a person and their active tenant still have to accept.
   * @param input Person, tenant, roles, region and optional types.
   * @returns The pending versions.
   */
  @InternalHandler(CheckPendingAgreementsRpc)
  async checkPending(
    input: CheckPendingInput,
  ): Promise<HandlerResult<PendingAgreements>> {
    return {
      outcome: RpcOutcome.success(
        await this.pending.execute(
          {
            tenantId: input.tenantId,
            userId: input.userId,
            homeTenantId: input.homeTenantId,
            roles: input.roles,
            region: input.region,
          },
          input.types,
        ),
      ),
    };
  }
}
