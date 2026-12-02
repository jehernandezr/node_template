import type { TenantMoveSettings } from '@platform/tenant-move';

/** The validated tenant move section, injected by its class into the use cases and jobs that read it. */
export class TenantMoveOptions {
  /**
   * @param values The section `TenantMoveConfig` validated at start-up.
   */
  constructor(readonly values: TenantMoveSettings) {}
}
