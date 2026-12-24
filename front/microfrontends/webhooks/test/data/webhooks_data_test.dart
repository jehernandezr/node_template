import 'package:flutter_test/flutter_test.dart';
import 'package:mf_webhooks/src/data/fake_webhooks_repository.dart';
import 'package:mf_webhooks/src/data/webhooks_data.dart';
import 'package:shell_core/shell_core.dart';

import '../utils/webhooks_test_app.dart';

void main() {
  test('a scope returns the same repository in two calls', () async {
    final scope = WebhooksTestApp.newScope();
    addTearDown(scope.dispose);

    final first = scope.repository(WebhooksData.repository);

    expect(identical(first, scope.repository(WebhooksData.repository)), isTrue);
    expect(first, isA<FakeWebhooksRepository>());
  });

  test('disposing the scope releases the repository', () async {
    final scope = WebhooksTestApp.newScope();
    final repository = scope.repository(WebhooksData.repository);

    await scope.dispose();

    expect((repository as FakeWebhooksRepository).isDisposed, isTrue);
  });
}
