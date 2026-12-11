import { PlatformRole } from '@contracts/identity';
import { ConsoleAccess } from '../console-access.ts';
import { ConsolePanel } from '../console-panel.enum.ts';

describe('ConsoleAccess', () => {
  it.each([
    [PlatformRole.SuperAdmin, Object.values(ConsolePanel)],
    [PlatformRole.ReadOnly, Object.values(ConsolePanel)],
    [PlatformRole.Support, [ConsolePanel.Placements, ConsolePanel.Sagas]],
    [PlatformRole.Finance, [ConsolePanel.Billing]],
  ])('shows %s its panels', (role, panels) => {
    expect([...ConsoleAccess.panelsFor([role])].sort()).toEqual(
      [...panels].sort(),
    );
  });

  it('joins the panels of several roles', () => {
    expect(
      [
        ...ConsoleAccess.panelsFor([
          PlatformRole.Support,
          PlatformRole.Finance,
        ]),
      ].sort(),
    ).toEqual(Object.values(ConsolePanel).sort());
  });

  it('shows nothing without a platform role', () => {
    expect(ConsoleAccess.panelsFor([]).size).toBe(0);
  });
});
