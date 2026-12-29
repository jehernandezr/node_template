import 'dart:async';

import 'package:api/api.dart';
import 'package:contracts/contracts.dart';

import '../shared/constants/verifier_constants.dart';
import '../shared/types/login_challenge.dart';
import 'verifier_repository.dart';

/// Signs a device request for an action, covering the bound values; null
/// when the device has no key or was never registered.
typedef DeviceRequestSigner = Future<DeviceSignatureFields?> Function(
  String action,
  List<String> bound,
);

/// [VerifierRepository] over the device approval routes of `IdentityRoutes`.
///
/// Each request is signed with the device key through [sign]. Approvals are
/// pulled every [interval] while someone listens; the pull already carries
/// the code, so the device shows it without deriving it.
final class ApiVerifierRepository implements VerifierRepository {
  /// Repository over [client] that signs with [sign].
  ApiVerifierRepository({
    required this.client,
    required this.sign,
    this.interval = verifierPullInterval,
    DateTime Function()? clock,
  }) : _clock = clock ?? DateTime.now;

  /// Client of the identity API.
  final ApiClient client;

  /// Signer of the device requests.
  final DeviceRequestSigner sign;

  /// Time between two pulls.
  final Duration interval;

  final DateTime Function() _clock;
  final Map<String, String> _codes = {};

  @override
  Stream<LoginChallenge?> pending() =>
      Stream<LoginChallenge?>.multi((controller) {
        Timer? timer;
        var cancelled = false;
        Future<void> tick() async {
          try {
            final challenge = await _pull();
            if (!cancelled) controller.add(challenge);
          } on Object catch (error, stack) {
            if (!cancelled) controller.addError(error, stack);
          }
          if (!cancelled) timer = Timer(interval, tick);
        }

        unawaited(tick());
        controller.onCancel = () {
          cancelled = true;
          timer?.cancel();
        };
      });

  @override
  Future<void> deny(String challengeId) async {
    final fields = await _signed(IdentityRoutes.denyDeviceApproval.id, [
      challengeId,
    ]);
    await client.send(
      IdentityRoutes.denyDeviceApproval,
      DenyDeviceApprovalRequest(
        challengeId: challengeId,
        deviceId: fields.deviceId,
        timestamp: fields.timestamp,
        nonce: fields.nonce,
        signature: fields.signature,
      ),
    );
    _codes.remove(challengeId);
  }

  @override
  Future<String> autoCode(String challengeId) async =>
      _codes[challengeId] ??
      (throw StateError('$challengeId is not a pulled approval'));

  Future<LoginChallenge?> _pull() async {
    final fields = await sign(IdentityRoutes.pullDeviceApprovals.id, const []);
    if (fields == null) return null;
    final pulled = await client.send(
      IdentityRoutes.pullDeviceApprovals,
      PullDeviceApprovalsRequest(
        deviceId: fields.deviceId,
        timestamp: fields.timestamp,
        nonce: fields.nonce,
        signature: fields.signature,
      ),
    );
    _codes
      ..clear()
      ..addEntries([
        for (final approval in pulled.approvals)
          MapEntry(approval.challengeId, approval.code),
      ]);
    if (pulled.approvals.isEmpty) return null;
    final approval = pulled.approvals.first;
    final context = approval.context;
    return LoginChallenge(
      id: approval.challengeId,
      context: LoginAttemptContext(
        browser: context.browser ?? '',
        os: context.os ?? '',
        city: context.city ?? '',
        ip: context.ip ?? '',
      ),
      validFor: approval.expiresAt.difference(_clock()),
    );
  }

  Future<DeviceSignatureFields> _signed(
    String action,
    List<String> bound,
  ) async =>
      await sign(action, bound) ??
      (throw StateError('This device has no key registered with identity'));

  @override
  void dispose() {}
}
