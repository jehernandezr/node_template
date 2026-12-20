/** What a code sent by SMS to a customer is for. */
export enum CustomerPhoneCodePurpose {
  /** Proves the signed-in customer holds a phone they want to add. */
  Verification = 'verification',
  /** Signs a customer in with the phone they verified. */
  SignIn = 'sign-in',
}
