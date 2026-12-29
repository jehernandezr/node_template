import 'package:contracts/contracts.dart';

/// Second factors that the flows of this package can complete with a code.
/// A passkey second factor is not offered: a passkey signs in on its own,
/// with `SignInFlow.signInWithPasskey`.
const Set<MfaFactor> codeMfaMethods = {
  MfaFactor.deviceOtp,
  MfaFactor.emailOtp,
  MfaFactor.totp,
  MfaFactor.recoveryCode,
};
