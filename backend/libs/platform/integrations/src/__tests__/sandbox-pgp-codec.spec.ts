import { IntegrationErrorCode } from '../errors/integration-error-code.enum.ts';
import { SandboxPgpCodec } from '../signing/sandbox-pgp-codec.ts';

describe('SandboxPgpCodec', () => {
  const service = new SandboxPgpCodec('service', 'sandbox-shared');
  const bank = new SandboxPgpCodec('bank', 'sandbox-shared');
  const file = new TextEncoder().encode('ACH batch 001');

  it('opens on the partner side what the service sealed for it', async () => {
    const armored = await service.seal(file, 'bank');

    expect(armored).toContain('-----BEGIN SANDBOX PGP MESSAGE-----');
    await expect(bank.open(armored, 'service')).resolves.toEqual(
      Buffer.from(file),
    );
  });

  it('refuses a message for someone else, from someone else or changed on the way', async () => {
    const armored = await service.seal(file, 'bank');
    const changed = armored.replace(
      Buffer.from(file).toString('base64'),
      Buffer.from('ACH batch 999').toString('base64'),
    );

    for (const attempt of [
      service.open(armored, 'bank'),
      bank.open(armored, 'other'),
      bank.open(changed, 'service'),
      new SandboxPgpCodec('bank', 'other-secret').open(armored, 'service'),
    ]) {
      await expect(attempt).rejects.toMatchObject({
        code: IntegrationErrorCode.InvalidSignature,
      });
    }
  });
});
