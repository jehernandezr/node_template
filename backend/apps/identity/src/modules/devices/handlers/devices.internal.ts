import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { CallOutcome } from '@platform/primitives';
import {
  ListPushTargetsCall,
  type ListPushTargetsInput,
  type PushTargets,
} from '@contracts/identity';
import { ListPushTargetsUseCase } from '../application/use-cases/list-push-targets.use-case.js';

/** Internal call notifications calls to find the push targets of a user. */
@Injectable()
export class DevicesInternalHandler {
  constructor(private readonly pushTargets: ListPushTargetsUseCase) {}

  /**
   * Internal call that lists the push targets of a user.
   * @param input User to read.
   * @returns Its push targets.
   */
  @InternalHandler(ListPushTargetsCall)
  async listPushTargets(
    input: ListPushTargetsInput,
  ): Promise<HandlerResult<PushTargets>> {
    return {
      outcome: CallOutcome.success(await this.pushTargets.execute(input.user)),
    };
  }
}
