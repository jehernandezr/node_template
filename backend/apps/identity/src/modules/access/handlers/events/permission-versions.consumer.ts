import { Injectable } from '@nestjs/common';
import {
  PermissionsChangedEvent,
  type PermissionsChangedPayload,
} from '@contracts/identity';
import { Subscribe } from '@platform/messaging/nest';
import { AccessFacade } from '../../application/access.facade.js';

/**
 * Replays the permission versions of identity into the shared auth state (queue `identity-auth-state`). The use
 * cases already write them right after the commit; this consumer is the durable path when that write is lost to a
 * Valkey outage or a crash. A replay is idempotent and never moves a version back, so the order of the events does
 * not matter.
 */
@Injectable()
export class PermissionVersionsConsumer {
  constructor(private readonly access: AccessFacade) {}

  /**
   * Copies a new permission version into the shared state.
   * @param data Published permission change.
   */
  @Subscribe(PermissionsChangedEvent)
  async onPermissionsChanged(data: PermissionsChangedPayload): Promise<void> {
    await this.access.replayPermissionVersion(data);
  }
}
