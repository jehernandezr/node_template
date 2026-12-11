import { PlatformRole } from '@contracts/identity';
import { ConsolePanel } from './console-panel.enum.ts';

/**
 * Which panels of the company console each platform role sees: support reads placement and sagas, finance reads
 * billing, and super admins and read-only operators read everything.
 */
export class ConsoleAccess {
  private static readonly PANELS: Readonly<
    Record<PlatformRole, readonly ConsolePanel[]>
  > = {
    [PlatformRole.SuperAdmin]: Object.values(ConsolePanel),
    [PlatformRole.ReadOnly]: Object.values(ConsolePanel),
    [PlatformRole.Support]: [ConsolePanel.Placements, ConsolePanel.Sagas],
    [PlatformRole.Finance]: [ConsolePanel.Billing],
  };

  /**
   * The panels a set of platform roles sees.
   * @param roles Platform roles of the operator.
   * @returns The union of the panels of each role.
   */
  static panelsFor(roles: readonly PlatformRole[]): ReadonlySet<ConsolePanel> {
    return new Set(roles.flatMap((role) => ConsoleAccess.PANELS[role]));
  }
}
