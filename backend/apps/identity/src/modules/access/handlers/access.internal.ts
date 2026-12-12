import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import {
  GetUserAccessRpc,
  ListMembersByPermissionRpc,
  type GetUserAccessInput,
  type ListMembersByPermissionInput,
  type UserAccess,
  type UserRefPage,
} from '@contracts/identity';
import { AccessResolver } from '../application/access-resolver.ts';
import { ListMembersByPermissionUseCase } from '../application/list-members-by-permission.use-case.ts';

/** Internal RPCs other services call to read a user's access and the members with a permission. */
@Injectable()
export class AccessInternalHandler {
  constructor(
    private readonly resolver: AccessResolver,
    private readonly membersByPermission: ListMembersByPermissionUseCase,
  ) {}

  /**
   * Internal RPC that returns the access of a user in a tenant.
   * @param input User and tenant.
   * @returns The access, or the business error.
   */
  @InternalHandler(GetUserAccessRpc)
  async getUserAccess(
    input: GetUserAccessInput,
  ): Promise<HandlerResult<UserAccess>> {
    return {
      outcome: RpcOutcome.success(
        await this.resolver.resolve(input.userId, input.tenantId),
      ),
    };
  }

  /**
   * Internal RPC that lists the members of a tenant that hold a permission.
   * @param input Tenant, permission and cursor.
   * @returns One page of members.
   */
  @InternalHandler(ListMembersByPermissionRpc)
  async listMembersByPermission(
    input: ListMembersByPermissionInput,
  ): Promise<HandlerResult<UserRefPage>> {
    return {
      outcome: RpcOutcome.success(
        await this.membersByPermission.execute(input),
      ),
    };
  }
}
