import { AuthMethodReference, ClientPlatform } from '@contracts/identity';
import { SystemRandomSource, DurationMs } from '@platform/kernel';
import { SecretGenerator } from '../../../../shared/security/secret-generator.js';
import { HmacSecretHasher } from '../../../../shared/security/hmac-secret-hasher.js';
import { InMemoryTokensFacade } from '../../../tokens/__tests__/utils/index.js';
import { Session } from '../../domain/session.js';
import { SessionToken } from '../../domain/session-token.js';
import { SessionTokenIssuer } from '../session-token-issuer.js';

const START = new Date('2026-11-16T10:00:00.000Z');

class IssuerHarness {
  readonly issuer = new SessionTokenIssuer(
    new InMemoryTokensFacade(),
    new SecretGenerator(new SystemRandomSource()),
    new HmacSecretHasher(['test', 'secret', 'key'].join('-')),
  );

  aSession(): Session {
    return Session.open({
      id: '01941f29-7c00-7000-8000-000000000001',
      userId: '01941f29-7c00-7000-8000-000000000002',
      homeTenantId: '01941f29-7c00-7000-8000-000000000003',
      activeTenantId: '01941f29-7c00-7000-8000-000000000003',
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
    if (token === undefined) {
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
