import {
  FixedClock,
  FixedRandomSource,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { AuthMethodReference, ClientPlatform } from '@contracts/identity';
import { DurationMs } from '@platform/kernel';
import { SecretGenerator } from '../../../../shared/security/secret-generator.ts';
import { HmacSecretHasher } from '../../../../shared/security/hmac-secret-hasher.ts';
import { InMemoryTokensFacade } from '../../../tokens/__tests__/utils/index.ts';
import { Session } from '../../domain/session.ts';
import { SessionToken } from '../../domain/session-token.ts';
import { SessionTokenIssuer } from '../session-token-issuer.ts';

const ids = new SequentialIdGenerator();
const HOME_TENANT_ID = ids.next().toString();

const START = new FixedClock().now();

class IssuerHarness {
  readonly issuer = new SessionTokenIssuer(
    new InMemoryTokensFacade(),
    new SecretGenerator(new FixedRandomSource()),
    new HmacSecretHasher(['test', 'secret', 'key'].join('-')),
  );

  aSession(): Session {
    return Session.open({
      id: ids.next().toString(),
      userId: ids.next().toString(),
      homeTenantId: HOME_TENANT_ID,
      activeTenantId: HOME_TENANT_ID,
      deviceName: 'web',
      platform: ClientPlatform.Web,
      tokenSalt: this.issuer.newSalt(),
      generation: Session.FIRST_GENERATION,
      amr: [AuthMethodReference.Password],
      authTime: START,
      idleExpiresAt: new Date(START.getTime() + DurationMs.Day),
      absoluteExpiresAt: new Date(START.getTime() + 30 * DurationMs.Day),
      lastRefreshAt: START,
      ip: '203.0.113.5',
    });
  }

  tokenOf(session: Session): SessionToken {
    const token = SessionToken.parse(this.issuer.sessionToken(session));
    if (token === null) {
      throw new Error('The issuer built a malformed session token');
    }
    return token;
  }
}

describe('SessionTokenIssuer', () => {
  describe('when it checks a presented secret', () => {
    it('verifies an old generation after the session rotated', () => {
      const harness = new IssuerHarness();
      const session = harness.aSession();
      const first = harness.tokenOf(session);

      session.rotate(START, 5_000, DurationMs.Day);
      session.rotate(START, 5_000, DurationMs.Day);

      expect(harness.issuer.matches(session, 1, first.secret)).toBe(true);
      expect(harness.tokenOf(session).generation).toBe(3);
    });

    it('rejects a secret presented for another generation', () => {
      const harness = new IssuerHarness();
      const session = harness.aSession();
      const first = harness.tokenOf(session);
      session.rotate(START, 5_000, DurationMs.Day);

      expect(harness.issuer.matches(session, 2, first.secret)).toBe(false);
    });

    it('rejects a forged secret and the secret of another session', () => {
      const harness = new IssuerHarness();
      const session = harness.aSession();
      const other = harness.tokenOf(harness.aSession());

      expect(harness.issuer.matches(session, 1, Buffer.alloc(32, 7))).toBe(
        false,
      );
      expect(harness.issuer.matches(session, 1, other.secret)).toBe(false);
    });
  });
});
