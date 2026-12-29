import 'package:auth/auth.dart';

/// [PasskeyPort] that answers a fixed credential, or cancels when
/// [cancels], and records the options it was given.
final class FakePasskeyPort implements PasskeyPort {
  /// Authenticator answering [credential], or closing its prompt when
  /// [cancels].
  FakePasskeyPort({this.credential = 'Y3JlZGVudGlhbA', this.cancels = false});

  /// Credential every ceremony answers.
  final String credential;

  /// Whether every ceremony ends as a closed prompt.
  final bool cancels;

  /// Options of each ceremony, in order.
  final List<String> options = [];

  @override
  Future<String> create(String optionsJson) => _answer(optionsJson);

  @override
  Future<String> get(String optionsJson) => _answer(optionsJson);

  Future<String> _answer(String optionsJson) async {
    options.add(optionsJson);
    if (cancels) throw const PasskeyCancelledException();
    return credential;
  }
}
