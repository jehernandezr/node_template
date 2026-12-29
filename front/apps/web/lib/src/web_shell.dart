import 'package:auth/auth.dart';
import 'package:mf_account/mf_account.dart' show accountManifest;
import 'package:mf_assistant/mf_assistant.dart' show assistantManifest;
import 'package:mf_backoffice/mf_backoffice.dart'
    show backofficeLiveManifest, backofficeManifest;
import 'package:mf_billing/mf_billing.dart' show billingManifest;
import 'package:mf_notifications/mf_notifications.dart'
    show notificationsManifest;
import 'package:mf_organization/mf_organization.dart' show organizationManifest;
import 'package:mf_reports/mf_reports.dart' show reportsManifest;
import 'package:mf_tasks/mf_tasks.dart' show tasksManifest;
import 'package:mf_webhooks/mf_webhooks.dart' show webhooksManifest;
import 'package:shell_core/shell_core.dart';
import 'package:shell_host/shell_host.dart';
import 'package:utils/utils.dart';

import 'pages/web_shell_scaffold.dart';

/// Microfrontends the web shell composes, in registration order. A shell
/// registers only the manifests of its mode, so the backoffice has one per
/// mode.
final List<MicrofrontendManifest> webManifests = [
  accountManifest,
  tasksManifest,
  notificationsManifest,
  reportsManifest,
  assistantManifest,
  billingManifest,
  webhooksManifest,
  organizationManifest,
  backofficeManifest,
  backofficeLiveManifest,
];

/// The web shell: [webManifests] in the [WebShellScaffold] frame.
///
/// With a [connection] (the app runs with `API_BASE_URL`) the shell is live;
/// without one it runs on the demo profiles. Tests may pass their own
/// [manifests] and a [clock].
ShellHost buildWebHost({
  IdentityConnection? connection,
  List<MicrofrontendManifest>? manifests,
  Clock clock = systemClock,
}) => ShellHost(
  platform: AppPlatform.web,
  manifests: manifests ?? webManifests,
  connection: connection,
  clock: clock,
  demoProfiles: const [
    DemoProfile.customer,
    DemoProfile.tenantAdmin,
    DemoProfile.superAdmin,
  ],
  scaffold: (context, host, location, child) =>
      WebShellScaffold(host: host, location: location, child: child),
);
