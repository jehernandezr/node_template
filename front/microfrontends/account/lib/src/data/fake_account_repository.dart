import 'package:contracts/contracts.dart';
import 'package:shell_core/shell_core.dart';

import '../shared/enums/account_enums.dart';
import '../shared/types/account_types.dart';
import 'account_repository.dart';

/// In-memory repository with sample data for the demo mode, which serves
/// every operation. Latency, programmed failures and the clock come from
/// [DemoBehavior].
class FakeAccountRepository implements AccountRepository {
  /// Demo repository with sample data and the failures of `DemoBehavior`.
  FakeAccountRepository({
    DemoBehavior? behavior,
    AccountProfile? profile,
    List<SessionSummary>? sessions,
    List<DeviceSummary>? devices,
    MfaStatus? mfa,
    List<Passkey>? passkeys,
    List<Agreement>? pendingAgreements,
    List<AgreementAcceptance>? acceptedAgreements,
  }) : this._(
         behavior ?? DemoBehavior(),
         profile,
         sessions,
         devices,
         mfa,
         passkeys,
         pendingAgreements,
         acceptedAgreements,
       );

  FakeAccountRepository._(
    this._behavior,
    AccountProfile? profile,
    List<SessionSummary>? sessions,
    List<DeviceSummary>? devices,
    MfaStatus? mfa,
    List<Passkey>? passkeys,
    List<Agreement>? pendingAgreements,
    List<AgreementAcceptance>? acceptedAgreements,
  ) : _profile = profile ?? _sampleProfile(),
      _sessions = List.of(sessions ?? _sampleSessions(_behavior.now())),
      _devices = List.of(devices ?? _sampleDevices(_behavior.now())),
      _factors = List.of(
        mfa?.factors ?? const [MfaFactor.totp, MfaFactor.recoveryCode],
      ),
      _passkeys = List.of(passkeys ?? _samplePasskeys(_behavior.now())),
      _pending = List.of(pendingAgreements ?? _samplePending(_behavior.now())),
      _accepted = List.of(
        acceptedAgreements ?? _sampleAccepted(_behavior.now()),
      );

  /// Ids of the sample sessions: the current one, iPhone and Pixel.
  static const List<String> sampleSessionIds = [
    '0193f1c2-0000-7000-8000-000000000001',
    '0193f1c2-0000-7000-8000-000000000002',
    '0193f1c2-0000-7000-8000-000000000003',
  ];

  /// Id of the code the demo emails to accept an agreement.
  static const String sampleCodeId = 'code-demo';

  /// The code the demo accepts for an agreement or a new email, as if it had
  /// been emailed.
  static const String sampleCode = '123456';

  /// Secret of the demo authenticator app.
  static const String sampleTotpSecret = 'JBSWY3DPEHPK3PXP';

  /// Ids of the sample devices: iPhone and Pixel.
  static const List<String> sampleDeviceIds = [
    '0193f1c2-0000-7000-8000-0000000000d1',
    '0193f1c2-0000-7000-8000-0000000000d2',
  ];

  final DemoBehavior _behavior;
  AccountProfile _profile;
  String? _requestedEmail;
  final List<SessionSummary> _sessions;
  final List<DeviceSummary> _devices;
  final List<MfaFactor> _factors;
  final List<Passkey> _passkeys;
  final List<Agreement> _pending;
  final List<AgreementAcceptance> _accepted;

  @override
  bool get canRegisterPasskey => true;

  /// Whether the scope already released this repository.
  bool get isDisposed => _behavior.isDisposed;

  @override
  void dispose() => _behavior.dispose();

  Future<T> _respond<T>(T Function() compute, AccountOperation operation) =>
      _behavior.respond(compute, operation: operation);

  @override
  Future<AccountProfile> loadProfile() =>
      _respond(() => _profile, AccountOperation.loadProfile);

  @override
  Future<void> updateName(String name) => _respond<void>(
    () => _profile = _profile.copyWith(name: name),
    AccountOperation.updateName,
  );

  @override
  Future<void> requestEmailChange(String email) => _respond<void>(
    () => _requestedEmail = email,
    AccountOperation.requestEmailChange,
  );

  @override
  Future<void> confirmEmailChange(String code) => _respond<void>(() {
    final email = _requestedEmail;
    if (email == null || code != sampleCode) {
      throw CodeRejectedException(email ?? _profile.email);
    }
    _profile = _profile.copyWith(email: email);
    _requestedEmail = null;
  }, AccountOperation.confirmEmailChange);

  @override
  Future<void> changePassword({
    required String current,
    required String next,
  }) => _respond<void>(() {}, AccountOperation.changePassword);

  @override
  Future<List<SessionSummary>> listSessions() =>
      _respond(() => List.of(_sessions), AccountOperation.listSessions);

  @override
  Future<void> revokeSession(String sessionId) => _respond<void>(
    () => _sessions.removeWhere((session) => session.id == sessionId),
    AccountOperation.revokeSession,
  );

  @override
  Future<int> revokeOtherSessions() => _respond<int>(() {
    final before = _sessions.length;
    _sessions.removeWhere((session) => !session.current);
    return before - _sessions.length;
  }, AccountOperation.revokeOtherSessions);

  @override
  Future<List<DeviceSummary>> listDevices() =>
      _respond(() => List.of(_devices), AccountOperation.listDevices);

  @override
  Future<void> removeDeviceTrust(String deviceId) => _respond<void>(
    () => _devices.removeWhere((device) => device.id == deviceId),
    AccountOperation.removeDeviceTrust,
  );

  @override
  Future<SecurityOverview> loadSecurity() => _respond(
    () => SecurityOverview(
      mfa: MfaStatus(List.of(_factors)),
      passkeys: List.of(_passkeys),
    ),
    AccountOperation.loadSecurity,
  );

  @override
  Future<TotpEnrollment> startTotpEnrollment() => _respond(
    () => const TotpEnrollment(
      secret: sampleTotpSecret,
      otpauthUri: 'otpauth://totp/Demo:ana?secret=$sampleTotpSecret',
    ),
    AccountOperation.startTotpEnrollment,
  );

  @override
  Future<List<String>> confirmTotpEnrollment(String code) => _respond(() {
    if (code != sampleCode) throw const CodeRejectedException('totp');
    _factors.add(MfaFactor.totp);
    return _recoveryCodes();
  }, AccountOperation.confirmTotpEnrollment);

  @override
  Future<void> removeTotp() => _respond<void>(
    () => _factors.remove(MfaFactor.totp),
    AccountOperation.removeTotp,
  );

  @override
  Future<void> deleteAccount() =>
      _respond<void>(() {}, AccountOperation.deleteAccount);

  @override
  Future<void> addPasskey() => _respond<void>(() {
    final next = _passkeys.length + 1;
    _passkeys.add(
      Passkey(
        id: 'pk-$next',
        name: 'Nueva passkey $next',
        createdAt: _behavior.now(),
      ),
    );
  }, AccountOperation.addPasskey);

  @override
  Future<List<String>> regenerateRecoveryCodes() =>
      _respond(_recoveryCodes, AccountOperation.regenerateRecoveryCodes);

  static List<String> _recoveryCodes() =>
      List.generate(8, (index) => 'AB${100 + index}-CD${200 + index}');

  @override
  Future<List<Agreement>> listPendingAgreements() =>
      _respond(() => List.of(_pending), AccountOperation.listPendingAgreements);

  @override
  Future<List<AgreementAcceptance>> listAcceptedAgreements() => _respond(
    () => List.of(_accepted),
    AccountOperation.listAcceptedAgreements,
  );

  @override
  Future<String> sendAgreementCode(Agreement agreement) => _respond(() {
    _pendingOf(agreement.id);
    return sampleCodeId;
  }, AccountOperation.sendAgreementCode);

  @override
  Future<void> acceptAgreement(Agreement agreement, {AgreementCode? code}) =>
      _respond<void>(() {
        final pending = _pendingOf(agreement.id);
        if (pending.method == AgreementMethod.code &&
            code != (codeId: sampleCodeId, code: sampleCode)) {
          throw CodeRejectedException(agreement.id);
        }
        _pending.remove(pending);
        _accepted.insert(
          0,
          AgreementAcceptance(
            agreementId: pending.id,
            title: pending.title,
            version: pending.version,
            acceptedAt: _behavior.now(),
            revocable: pending.revocable,
            forTenant: pending.forTenant,
          ),
        );
      }, AccountOperation.acceptAgreement);

  @override
  Future<void> withdrawAgreement(AgreementAcceptance acceptance) =>
      _respond<void>(() {
        final index = _accepted.indexWhere(
          (a) => a.agreementId == acceptance.agreementId && a.withdrawable,
        );
        if (index == -1) {
          throw StateError(
            '${acceptance.agreementId} has no consent to withdraw',
          );
        }
        _accepted[index] = _accepted[index].withdrawnAt(_behavior.now());
      }, AccountOperation.withdrawAgreement);

  @override
  Future<Uri> fileLink(String fileId) => _respond(
    () => Uri.parse('https://files.example.com/demo/$fileId'),
    AccountOperation.fileLink,
  );

  Agreement _pendingOf(String agreementId) => _pending.firstWhere(
    (agreement) => agreement.id == agreementId,
    orElse: () => throw AgreementNotPendingException(agreementId),
  );

  static AccountProfile _sampleProfile() => const AccountProfile(
    name: 'Ana Pérez',
    email: 'ana@ejemplo.com',
    tenantName: 'Organización demo',
  );

  static List<SessionSummary> _sampleSessions(DateTime now) => [
    SessionSummary(
      id: sampleSessionIds[0],
      deviceName: 'Chrome en MacBook',
      platform: ClientPlatform.web,
      lastSeenAt: now,
      current: true,
    ),
    SessionSummary(
      id: sampleSessionIds[1],
      deviceName: 'Safari en iPhone',
      platform: ClientPlatform.ios,
      lastSeenAt: now.subtract(const Duration(hours: 2)),
      current: false,
    ),
    SessionSummary(
      id: sampleSessionIds[2],
      deviceName: 'App en Pixel 8',
      platform: ClientPlatform.android,
      lastSeenAt: now.subtract(const Duration(days: 2)),
      current: false,
    ),
  ];

  static List<DeviceSummary> _sampleDevices(DateTime now) => [
    DeviceSummary(
      id: sampleDeviceIds[0],
      name: 'Safari en iPhone',
      platform: ClientPlatform.ios,
      lastSeenAt: now.subtract(const Duration(hours: 2)),
      trustedUntil: now.add(const Duration(days: 30)),
      verifier: true,
    ),
    DeviceSummary(
      id: sampleDeviceIds[1],
      name: 'App en Pixel 8',
      platform: ClientPlatform.android,
      lastSeenAt: now.subtract(const Duration(days: 2)),
      trustedUntil: now.add(const Duration(days: 7)),
      verifier: false,
    ),
  ];

  static List<Passkey> _samplePasskeys(DateTime now) => [
    Passkey(
      id: 'pk-0',
      name: 'Passkey de MacBook',
      createdAt: now.subtract(const Duration(days: 30)),
    ),
  ];

  static List<Agreement> _samplePending(DateTime now) => [
    Agreement(
      id: 'ag-privacy',
      title: 'Política de privacidad',
      version: '2',
      versionId: 'v-privacy-2',
      sha256: 'demo-privacy',
      required: true,
      graceUntil: now.add(const Duration(days: 14)),
      fileId: 'file-privacy-2',
    ),
    const Agreement(
      id: 'ag-marketing',
      title: 'Consentimiento de marketing',
      version: '1',
      versionId: 'v-marketing-1',
      sha256: 'demo-marketing',
      required: false,
      method: AgreementMethod.code,
      revocable: true,
      fileId: 'file-marketing-1',
    ),
  ];

  static List<AgreementAcceptance> _sampleAccepted(DateTime now) => [
    AgreementAcceptance(
      agreementId: 'ag-terms',
      title: 'Términos de servicio',
      version: '3',
      acceptedAt: now.subtract(const Duration(days: 120)),
      evidenceFileId: 'file-terms-evidence',
    ),
    AgreementAcceptance(
      agreementId: 'ag-analytics',
      title: 'Consentimiento de analítica',
      version: '1',
      acceptedAt: now.subtract(const Duration(days: 30)),
      revocable: true,
      evidenceFileId: 'file-analytics-evidence',
    ),
  ];
}
