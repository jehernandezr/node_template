import { IdentityMailerKind } from '../../../shared/enums/identity-mailer-kind.enum.ts';

/** Picks the mailer, or the SMS sender, that `IDENTITY_MAILER` asks for among the ones the module built. */
export class IdentityMailerSelector<T> {
  constructor(
    private readonly memory: T,
    private readonly console: T,
    private readonly notifications: T,
  ) {}

  /**
   * The adapter of the configured kind.
   * @param kind Configured mailer kind.
   * @returns The adapter to inject.
   */
  select(kind: IdentityMailerKind): T {
    switch (kind) {
      case IdentityMailerKind.Memory:
        return this.memory;
      case IdentityMailerKind.Console:
        return this.console;
      case IdentityMailerKind.Notifications:
        return this.notifications;
    }
  }
}
