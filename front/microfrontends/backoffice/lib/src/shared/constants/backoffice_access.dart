/// Who can use each part of the backoffice.
///
/// The manifest and the screens share these rules. The interface only hides
/// what a session cannot use; the API checks every request again.
library;

import 'package:contracts/contracts.dart' show MfaRules;
import 'package:shell_core/shell_core.dart';

/// Maximum age of the second factor to enter the backoffice, the step-up
/// window of the contract (`MfaRules.stepUpMaxAgeMinutes`). An older one sends
/// the user to the shell's step-up page.
const Duration backofficeMfaMaxAge = Duration(
  minutes: MfaRules.stepUpMaxAgeMinutes,
);

/// Roles that apply saga actions and redrive dead-letter queues.
const List<PlatformRole> backofficeOperatorRoles = [
  PlatformRole.superAdmin,
  PlatformRole.support,
];

/// Roles that read sagas and dead-letter queues. `finance` is not here: it
/// only sees the billing side (overview and tenants, with their plan).
const List<PlatformRole> backofficeOperationsReaderRoles = [
  PlatformRole.superAdmin,
  PlatformRole.support,
  PlatformRole.readOnly,
];

/// Access rules of the backoffice.
abstract final class BackofficeAccess {
  /// Access of the whole microfrontend: any platform role with a recent
  /// second factor.
  static final AccessRule microfrontend = AccessRule.all([
    AccessRule.platformRoles(PlatformRole.values),
    AccessRule.mfa(backofficeMfaMaxAge),
  ]);

  /// Reading sagas and dead-letter queues (lists and details).
  static final AccessRule operationsRead = AccessRule.platformRoles(
    backofficeOperationsReaderRoles,
  );

  /// Saga actions (retry, compensate, resolve) and dead-letter redrive.
  static final AccessRule operationsWrite = AccessRule.platformRoles(
    backofficeOperatorRoles,
  );

  /// Starting a manual run of a scheduled job: only a super admin.
  static final AccessRule jobRun = AccessRule.platformRoles(const [
    PlatformRole.superAdmin,
  ]);

  /// Cancelling a long job: only a super admin.
  static final AccessRule longJobCancel = AccessRule.platformRoles(const [
    PlatformRole.superAdmin,
  ]);

  /// Publishing a version of an agreement: only a super admin.
  static final AccessRule agreementPublish = AccessRule.platformRoles(const [
    PlatformRole.superAdmin,
  ]);

  /// Storing or removing a feature flag rule: only a super admin.
  static final AccessRule flagChange = AccessRule.platformRoles(const [
    PlatformRole.superAdmin,
  ]);

  /// Assigning and resolving a reconciliation exception: a super admin or
  /// finance.
  static final AccessRule reconciliationWork = AccessRule.platformRoles(const [
    PlatformRole.superAdmin,
    PlatformRole.finance,
  ]);

  /// Moving a company to another shard group or closing it for good: only a
  /// super admin.
  static final AccessRule companyLifecycle = AccessRule.platformRoles(const [
    PlatformRole.superAdmin,
  ]);
}
