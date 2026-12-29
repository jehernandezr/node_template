import 'package:flutter/widgets.dart' show Key, Locale, ValueKey;
import 'package:flutter_test/flutter_test.dart';
import 'package:i18n/i18n.dart';
import 'package:mf_organization/src/data/fake_organization_repository.dart';
import 'package:mf_organization/src/screens/screens.dart';
import 'package:mf_organization/src/shared/constants/organization_paths.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/organization_test_app.dart';

final _es = OrganizationTestApp.es;

Future<AppLocalizations> _shared() =>
    AppLocalizations.delegate.load(const Locale('es'));

void main() {
  group(MembersScreen, () {
    testWidgets('shows the members with their groups and the links', (
      tester,
    ) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        MembersScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
      );
      expect(find.byType(LoadingView), findsOneWidget);
      await tester.pumpAndSettle();
      expect(find.text('Luis Gómez'), findsOneWidget);
      expect(
        find.text(_es.groupsLine('Administradores, Miembros')),
        findsOneWidget,
      );
      expect(find.text(_es.invitationsTitle), findsOneWidget);
      expect(find.text(_es.settingsTitle), findsOneWidget);
    });

    testWidgets('a reader sees no actions or links', (tester) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        MembersScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
        session: SessionBuilder().withPermissions([
          Permission.identityMembersRead,
        ]).build(),
      );
      await tester.pumpAndSettle();
      expect(find.byTooltip(_es.memberRemove), findsNothing);
      expect(find.text(_es.invitationsTitle), findsNothing);
    });

    testWidgets('removing a member asks for a step-up and a confirmation', (
      tester,
    ) async {
      var stepUps = 0;
      await OrganizationTestApp.pumpScreen(
        tester,
        MembersScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async {
            stepUps++;
            return true;
          },
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(_es.memberRemove).last);
      await tester.pumpAndSettle();
      expect(find.text(_es.memberRemoveMessage('Marta Ruiz')), findsOneWidget);
      await tester.tap(find.widgetWithText(AppButton, _es.memberRemove));
      await tester.pumpAndSettle();
      expect(stepUps, 1);
      expect(find.text('Marta Ruiz'), findsNothing);
      expect(find.text(_es.memberRemoved), findsOneWidget);
    });

    testWidgets('changes the groups of a member', (tester) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        MembersScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(_es.memberEditGroups).last);
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(ValueKey(FakeOrganizationRepository.sampleGroupIds[1])),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(AppButton, _es.memberEditGroups));
      await tester.pumpAndSettle();
      expect(
        find.text(_es.groupsLine('Administradores, Miembros')),
        findsNWidgets(2),
      );
    });

    testWidgets('meets the accessibility guidelines', (tester) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        MembersScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
      );
      await tester.pumpAndSettle();
      await expectAccessible(tester);
    });
  });

  group(InvitationsScreen, () {
    testWidgets('invites an email into a group after a step-up', (
      tester,
    ) async {
      var stepUps = 0;
      await OrganizationTestApp.pumpScreen(
        tester,
        InvitationsScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async {
            stepUps++;
            return true;
          },
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('nuevo@ejemplo.com'), findsOneWidget);
      await tester.tap(find.widgetWithText(AppButton, _es.invite));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('membership-email')),
        'otra@ejemplo.com',
      );
      await tester.tap(
        find.byKey(ValueKey(FakeOrganizationRepository.sampleGroupIds[2])),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(AppButton, _es.invite).last);
      await tester.pumpAndSettle();
      expect(stepUps, 1);
      expect(find.text('otra@ejemplo.com'), findsOneWidget);
      expect(find.text(_es.invitationSent), findsOneWidget);
    });

    testWidgets('revokes a pending invitation', (tester) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        InvitationsScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(_es.invitationRevoke));
      await tester.pumpAndSettle();
      expect(find.text(_es.invitationRevoke), findsNothing);
      expect(find.textContaining(_es.invitationRevokedStatus), findsOneWidget);
    });
  });

  group(SettingsScreen, () {
    testWidgets('renames the organization', (tester) async {
      final shared = await _shared();
      await OrganizationTestApp.pumpScreen(
        tester,
        SettingsScreen(repository: FakeOrganizationRepository()),
      );
      await tester.pumpAndSettle();
      expect(find.text('Organización demo'), findsOneWidget);
      await tester.tap(find.text(_es.settingsRename));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('tenant-name')), 'Acme');
      await tester.pumpAndSettle();
      await tester.tap(find.text(shared.actionSave));
      await tester.pumpAndSettle();
      expect(find.text('Acme'), findsOneWidget);
      expect(find.text(_es.settingsRenamed), findsOneWidget);
    });
  });

  testWidgets('the manifest routes reach every screen', (tester) async {
    final scope = OrganizationTestApp.newScope();
    addTearDown(scope.dispose);
    for (final location in [
      OrganizationPaths.members,
      OrganizationPaths.invitations,
      OrganizationPaths.settings,
    ]) {
      await tester.pumpWidget(
        OrganizationTestApp.routed(scope, location: location),
      );
      for (var step = 0; step < 3; step++) {
        await tester.pump(organizationDemoDelay);
      }
      await tester.pumpAndSettle();
      expect(find.byType(ErrorView), findsNothing, reason: location);
    }
  });
}
