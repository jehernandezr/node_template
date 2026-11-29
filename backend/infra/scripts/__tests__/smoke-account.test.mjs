import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SmokeAccountGenerator } from '../smoke-account.mjs';

describe('SmokeAccountGenerator', () => {
  it('uses the mailbox simulator, a long password and a Base32 TOTP secret of 160 bits', () => {
    const account = new SmokeAccountGenerator().generate();

    assert.equal(account.email, 'success@simulator.amazonses.com');
    assert.ok(account.password.length >= 32);
    assert.match(account.totpSecret, /^[A-Z2-7]{32}$/);
  });

  it('encodes the random bytes in RFC 4648 Base32', () => {
    const account = new SmokeAccountGenerator((size) =>
      Buffer.alloc(size, 0xff),
    ).generate();

    assert.equal(account.totpSecret, '7'.repeat(32));
    assert.equal(
      account.password,
      Buffer.alloc(24, 0xff).toString('base64url'),
    );
  });

  it('writes new values on every call', () => {
    const generator = new SmokeAccountGenerator();

    assert.notDeepEqual(generator.generate(), generator.generate());
  });
});
