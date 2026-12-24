import 'package:contracts/contracts.dart' show MfaRules;
import 'package:shell_core/shell_core.dart';

/// Maximum age of the second factor to manage endpoints, the step-up window
/// of the contract. Endpoints receive tenant data, so an older factor sends
/// the user to the shell's step-up page.
const Duration webhooksMfaMaxAge = Duration(
  minutes: MfaRules.stepUpMaxAgeMinutes,
);

/// Access to the webhooks microfrontend. The interface only hides what a
/// session cannot use; the API checks every request again.
abstract final class WebhooksAccess {
  /// Rule of the whole microfrontend: the `webhooks:manage` permission, the
  /// plan feature and a recent second factor.
  static final AccessRule manage = AccessRule.all([
    AccessRule.permissions([Permission.webhooksManage]),
    AccessRule.planFeature(PlanFeature.webhooks),
    AccessRule.mfa(webhooksMfaMaxAge),
  ]);
}
