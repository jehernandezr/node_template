import type { UserRef } from '@contracts/platform';
import type { AcceptanceCode } from '../../../domain/acceptance-code.ts';
import { AcceptanceCodeStore } from '../../../ports/acceptance-code-store.ts';

/** `AcceptanceCodeStore` over a shared map; each `forUser` view sees one person's codes. */
export class InMemoryAcceptanceCodeStore extends AcceptanceCodeStore {
  constructor(
    readonly codes = new Map<string, AcceptanceCode>(),
    private readonly user: UserRef | null = null,
  ) {
    super();
  }

  override forUser(user: UserRef): this {
    return new InMemoryAcceptanceCodeStore(this.codes, user) as this;
  }

  override async add(code: AcceptanceCode): Promise<void> {
    this.codes.set(code.id, code);
  }

  override async find(codeId: string): Promise<AcceptanceCode | null> {
    const code = this.codes.get(codeId);
    return code === undefined || code.userId !== this.user?.userId
      ? null
      : code;
  }

  override async save(code: AcceptanceCode): Promise<void> {
    this.codes.set(code.id, code);
  }

  override async purgeExpired(before: Date): Promise<number> {
    const expired = [...this.codes.values()].filter(
      (code) => code.expiresAt < before,
    );
    expired.forEach((code) => this.codes.delete(code.id));
    return expired.length;
  }
}
