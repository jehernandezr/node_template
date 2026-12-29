import 'package:shell_core/shell_core.dart';

import 'api_verifier_repository.dart';
import 'demo_device_key.dart';
import 'fake_verifier_repository.dart';
import 'verifier_repository.dart';

/// How the verifier repository is created: in memory with the demo key, or
/// over the identity API signed with this device's key.
abstract final class VerifierData {
  /// How the verifier repository is created in each mode.
  static final RepositoryBinding<VerifierRepository> repository =
      RepositoryBinding<VerifierRepository>(
        demo: (services) => FakeVerifierRepository(const DemoDeviceKey()),
        live: (services) => ApiVerifierRepository(
          client: services.api,
          sign: services.signDeviceRequest,
        ),
      );
}
