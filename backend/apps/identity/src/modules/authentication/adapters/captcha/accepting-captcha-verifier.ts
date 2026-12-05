import { CaptchaVerifier } from '../../domain/ports/captcha-verifier.js';

/** `CaptchaVerifier` without a provider: approves every response, including a missing one. */
export class AcceptingCaptchaVerifier extends CaptchaVerifier {
  override async verify(): Promise<boolean> {
    return true;
  }
}
