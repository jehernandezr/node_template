import 'package:shell_core/shell_core.dart';

import 'demo_device_key.dart';
import 'fake_verifier_repository.dart';
import 'verifier_repository.dart';

/// How the verifier repository is created. The device approval routes take
/// requests signed by the device key, which has no native adapter yet, so it
/// only exists in demo mode.
abstract final class VerifierData {
  /// How the verifier repository is created; demo mode only.
  static final RepositoryBinding<VerifierRepository> repository =
      RepositoryBinding<VerifierRepository>.demoOnly(
        demo: (services) => FakeVerifierRepository(const DemoDeviceKey()),
      );
}
