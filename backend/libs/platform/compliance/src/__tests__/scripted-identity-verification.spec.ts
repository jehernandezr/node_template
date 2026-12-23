import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ComplianceErrorCode } from '../errors/compliance-error-code.enum.ts';
import { ScriptedIdentityVerification } from '../kyc/scripted-identity-verification.ts';
import { VerificationStatus } from '../kyc/verification-status.enum.ts';

const request = {
  subjectRef: 'customer-1',
  name: 'Carolina Méndez',
  documentType: 'CC',
  documentNumber: '52123456',
  country: 'CO',
  returnUrl: 'https://app.example.test/onboarding?step=kyc',
};

describe('ScriptedIdentityVerification', () => {
  it('starts a pending session and sends the customer to the return page with its id', async () => {
    const kyc = new ScriptedIdentityVerification(new SequentialIdGenerator());

    const session = await kyc.start(request);

    expect(session).toMatchObject({
      subjectRef: 'customer-1',
      status: VerificationStatus.Pending,
      reason: null,
    });
    expect(session.redirectUrl).toBe(
      `https://app.example.test/onboarding?step=kyc&verification=${session.id}`,
    );
    await expect(kyc.find(session.id)).resolves.toEqual(session);
  });

  it('gives a session its outcome and closes its page', async () => {
    const kyc = new ScriptedIdentityVerification(new SequentialIdGenerator());
    const session = await kyc.start(request);

    kyc.decide(session.id, VerificationStatus.Rejected, 'document expired');

    await expect(kyc.find(session.id)).resolves.toMatchObject({
      status: VerificationStatus.Rejected,
      redirectUrl: null,
      reason: 'document expired',
    });
  });

  it('refuses a request without a document and an unknown session', async () => {
    const kyc = new ScriptedIdentityVerification(new SequentialIdGenerator());

    await expect(
      kyc.start({ ...request, documentNumber: ' ' }),
    ).rejects.toMatchObject({ code: ComplianceErrorCode.InvalidSubject });
    expect(() =>
      kyc.decide('missing', VerificationStatus.Approved, null),
    ).toThrow(
      expect.objectContaining({
        code: ComplianceErrorCode.UnknownVerification,
      }),
    );
    await expect(kyc.find('missing')).resolves.toBeNull();
  });
});
