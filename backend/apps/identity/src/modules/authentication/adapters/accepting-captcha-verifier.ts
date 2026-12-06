import { CaptchaVerifier } from '../ports/captcha-verifier.ts';

/** `CaptchaVerifier` without a provider: approves every response, including a missing one. */
export class AcceptingCaptchaVerifier extends CaptchaVerifier {
  override async verify(): Promise<boolean> {
    return true;
  }
}
