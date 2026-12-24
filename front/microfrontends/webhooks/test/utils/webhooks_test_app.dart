import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mf_webhooks/mf_webhooks.dart';
import 'package:mf_webhooks/src/data/fake_webhooks_repository.dart';
import 'package:mf_webhooks/src/data/webhooks_repository.dart';
import 'package:mf_webhooks/src/l10n/generated/webhooks_localizations.dart';
import 'package:mf_webhooks/src/shared/constants/webhooks_paths.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

/// Harness of the webhooks screens: the real manifest routes over a signed-in
/// session, in the locale given. The manifest's own access rule is the
/// shell's job and is not applied here.
final class WebhooksTestApp {
  const WebhooksTestApp({this.locale = const Locale('es')});

  /// Texts in Spanish, to find widgets by their text.
  static WebhooksLocalizations get es =>
      lookupWebhooksLocalizations(const Locale('es'));

  /// Texts in English.
  static WebhooksLocalizations get en =>
      lookupWebhooksLocalizations(const Locale('en'));

  /// Locale of the app.
  final Locale locale;

  /// App that runs the manifest routes from [location].
  Widget wrap(
    MicrofrontendScope scope, {
    String location = WebhooksPaths.list,
  }) {
    final router = GoRouter(
      initialLocation: location,
      routes: webhooksManifest.buildRoutes(
        DeferredLibraryLoader().page,
        () => scope,
      ),
    );
    return TestApp(locale: locale).wrapRouter(router);
  }

  /// Fixed time of the demo data, so dates on screen do not move.
  static final DateTime now = DateTime.utc(2026, 11, 20, 10);

  /// Demo repository whose clock is [now].
  static FakeWebhooksRepository demo() {
    final repository = FakeWebhooksRepository(
      behavior: DemoBehavior(clock: () => now),
    );
    addTearDown(repository.dispose);
    return repository;
  }

  /// A view tall enough that the whole detail page is built at once.
  static void tallView(WidgetTester tester) {
    tester.view
      ..physicalSize = const Size(1280, 2400)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
  }

  /// Scope of one identity in demo mode. Each call is a new identity.
  static MicrofrontendScope newScope() => TestScope().scope;

  /// Scope whose repository is [repository].
  static MicrofrontendScope scopeWith(WebhooksRepository repository) =>
      TestScope().withRepository<WebhooksRepository>(repository).scope;

  /// Pumps [screen] alone, without the router, with the texts of the
  /// microfrontend installed around it.
  static Future<void> pumpScreen(
    WidgetTester tester,
    Widget screen, {
    Locale locale = const Locale('es'),
  }) => tester.pumpWidget(
    TestApp(locale: locale).wrap(
      DeferredLocalizations(
        delegates: const [WebhooksLocalizations.delegate],
        child: screen,
      ),
    ),
  );

  /// Pumps the app over a scope that holds [repository].
  static Future<void> pump(
    WidgetTester tester,
    WebhooksRepository repository, {
    String location = WebhooksPaths.list,
    Locale locale = const Locale('es'),
  }) => tester.pumpWidget(
    WebhooksTestApp(locale: locale)
        .wrap(scopeWith(repository), location: location),
  );
}
