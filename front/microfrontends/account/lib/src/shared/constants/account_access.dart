import 'package:shell_core/shell_core.dart';

import 'account_constants.dart';

/// Access rules of the account microfrontend.
abstract final class AccountAccess {
  /// A recent second factor, required by the sensitive actions and the
  /// security route.
  static final AccessRule stepUp = AccessRule.mfa(accountStepUpMaxAge);
}
