import { Clock } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { TokensFacade } from '../../application/tokens.facade.ts';
import type { AccessTokenInput } from '../../domain/access-token-input.ts';
import type { CustomerTokenInput } from '../../domain/customer-token-input.ts';

const ACCESS_TTL_MS = 600_000;

/** In-memory access token issuer: the test token is `token-for-<sessionId>`. */
export class InMemoryTokensFacade extends TokensFacade {
  readonly issued: AccessTokenInput[] = [];
  readonly issuedToCustomers: CustomerTokenInput[] = [];

  constructor(private readonly clock: Clock = new FixedClock()) {
    super();
  }

  override async issue(
    input: AccessTokenInput,
  ): Promise<{ accessToken: string; accessExpiresAt: Date }> {
    this.issued.push(input);
    return {
      accessToken: `token-for-${input.sessionId}`,
      accessExpiresAt: new Date(this.clock.now().getTime() + ACCESS_TTL_MS),
    };
  }

  override async issueCustomer(
    input: CustomerTokenInput,
  ): Promise<{ accessToken: string; accessExpiresAt: Date }> {
    this.issuedToCustomers.push(input);
    return {
      accessToken: `customer-token-for-${input.sessionId}`,
      accessExpiresAt: new Date(this.clock.now().getTime() + ACCESS_TTL_MS),
    };
  }
}
