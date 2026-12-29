import 'package:api/api.dart';
import 'package:contracts/contracts.dart';

import '../shared/constants/account_constants.dart';
import '../shared/enums/account_enums.dart';
import '../shared/types/account_types.dart';
import 'account_repository.dart';

/// Repository over the `identity` and `agreements` APIs.
///
/// The account uses the generated [IdentityRoutes] and agreements the
/// generated [AgreementsRoutes], with [ApiClient], which validates each
/// request before calling over HTTP. A passkey is made by [createPasskey],
/// the platform's WebAuthn; without it [canRegisterPasskey] is false and
/// [addPasskey] throws [UnsupportedError].
class ApiAccountRepository implements AccountRepository {
  /// Repository over the identity and agreements APIs through [client],
  /// making passkeys with [createPasskey] when the platform has them.
  ApiAccountRepository({required this.client, this.createPasskey});

  /// Client that calls the identity and agreements APIs.
  final ApiClient client;

  /// Makes a passkey from WebAuthn creation options and returns the
  /// credential as JSON; null when the platform has no passkeys.
  final Future<String> Function(String optionsJson)? createPasskey;

  @override
  bool get canRegisterPasskey => createPasskey != null;

  /// Walks the pages of a listing until they run out or the limit is reached.
  Future<List<T>> _collect<T>(
    Future<({List<T> items, String? next})> Function(PageQuery query) fetch,
  ) async {
    final all = <T>[];
    String? after;
    for (var page = 0; page < accountMaxPages; page++) {
      final result = await fetch(
        PageQuery(limit: accountPageSize, after: after),
      );
      all.addAll(result.items);
      after = result.next;
      if (after == null) break;
    }
    return all;
  }

  @override
  Future<List<SessionSummary>> listSessions() => _collect((query) async {
    final page = await client.send(IdentityRoutes.listSessions, query);
    return (items: page.items, next: page.nextCursor);
  });

  @override
  Future<void> revokeSession(String sessionId) => client.send(
    IdentityRoutes.revokeSession,
    RevokeSessionRequest(sessionId: sessionId),
  );

  @override
  Future<int> revokeOtherSessions() async {
    final result = await client.send(
      IdentityRoutes.revokeOtherSessions,
      const Empty(),
    );
    return result.revoked;
  }

  @override
  Future<List<DeviceSummary>> listDevices() => _collect((query) async {
    final page = await client.send(IdentityRoutes.listDevices, query);
    return (items: page.items, next: page.nextCursor);
  });

  @override
  Future<void> removeDeviceTrust(String deviceId) => client.send(
    IdentityRoutes.untrustDevice,
    UntrustDeviceRequest(deviceId: deviceId),
  );

  @override
  Future<AccountProfile> loadProfile() async {
    final profile = await client.send(IdentityRoutes.getProfile, const Empty());
    final tenant = await client.send(IdentityRoutes.getTenant, const Empty());
    return AccountProfile(
      name: profile.displayName,
      email: profile.email,
      tenantName: tenant.name,
    );
  }

  @override
  Future<void> updateName(String name) => client.send(
    IdentityRoutes.updateProfile,
    UpdateProfileRequest(displayName: name),
  );

  @override
  Future<void> requestEmailChange(String email) => client.send(
    IdentityRoutes.requestEmailChange,
    EmailChangeRequest(newEmail: email),
  );

  @override
  Future<void> confirmEmailChange(String code) => client.send(
    IdentityRoutes.confirmEmailChange,
    EmailChangeConfirmRequest(token: code),
  );

  @override
  Future<void> changePassword({
    required String current,
    required String next,
  }) => client.send(
    IdentityRoutes.changePassword,
    ChangePasswordRequest(currentPassword: current, newPassword: next),
  );

  @override
  Future<SecurityOverview> loadSecurity() async {
    final mfa = await client.send(IdentityRoutes.listMfaFactors, const Empty());
    final passkeys = await _collect((query) async {
      final page = await client.send(IdentityRoutes.listPasskeys, query);
      return (items: page.items, next: page.nextCursor);
    });
    return SecurityOverview(
      mfa: MfaStatus(mfa.factors),
      passkeys: [
        for (final passkey in passkeys)
          Passkey(
            id: passkey.id,
            name: passkey.name,
            createdAt: passkey.createdAt,
          ),
      ],
    );
  }

  @override
  Future<TotpEnrollment> startTotpEnrollment() =>
      client.send(IdentityRoutes.startTotpEnrollment, const Empty());

  @override
  Future<List<String>> confirmTotpEnrollment(String code) async {
    final result = await client.send(
      IdentityRoutes.confirmTotpEnrollment,
      TotpConfirmRequest(code: code),
    );
    return result.codes;
  }

  @override
  Future<void> removeTotp() =>
      client.send(IdentityRoutes.removeTotp, const Empty());

  @override
  Future<void> deleteAccount() async {
    await client.send(IdentityRoutes.startAccountDeletion, const Empty());
  }

  @override
  Future<void> addPasskey(String name) async {
    final create = createPasskey;
    if (create == null) {
      throw UnsupportedError('This platform has no passkeys');
    }
    final options = await client.send(
      IdentityRoutes.passkeyRegistrationOptions,
      const Empty(),
    );
    final credential = await create(options.optionsJson);
    await client.send(
      IdentityRoutes.registerPasskey,
      RegisterPasskeyRequest(
        challengeId: options.challengeId,
        credentialJson: credential,
        name: name,
      ),
    );
  }

  @override
  Future<List<String>> regenerateRecoveryCodes() async {
    final result = await client.send(
      IdentityRoutes.regenerateRecoveryCodes,
      const Empty(),
    );
    return result.codes;
  }

  @override
  Future<List<Agreement>> listPendingAgreements() async {
    final result = await client.send(
      AgreementsRoutes.listPending,
      const Empty(),
    );
    return [
      for (final item in result.items)
        Agreement(
          id: item.agreementId,
          title: item.title,
          version: '${item.version}',
          versionId: item.versionId,
          sha256: item.sha256,
          required: item.requirement == AgreementRequirement.blocking,
          graceUntil: item.dueAt,
          method: _method(item.method),
          revocable: item.revocable,
          forTenant: item.subject == AgreementSubject.tenant,
          fileId: item.fileId,
        ),
    ];
  }

  @override
  Future<List<AgreementAcceptance>> listAcceptedAgreements() async {
    final result = await client.send(
      AgreementsRoutes.listAcceptances,
      const Empty(),
    );
    return [
      for (final item in result.items)
        AgreementAcceptance(
          agreementId: item.agreementId,
          title: item.title,
          version: '${item.version}',
          acceptedAt: item.acceptedAt,
          revocable: item.revocable,
          forTenant: item.subject == AgreementSubject.tenant,
          revokedAt: item.revokedAt,
          evidenceFileId: item.evidenceFileId,
        ),
    ];
  }

  @override
  Future<String> sendAgreementCode(Agreement agreement) async {
    final result = await client.send(
      AgreementsRoutes.issueCode,
      IssueAcceptanceCodeRequest(versionId: agreement.versionId),
    );
    return result.codeId;
  }

  @override
  Future<void> acceptAgreement(
    Agreement agreement, {
    AgreementCode? code,
  }) async {
    final request = AcceptAgreementRequest(
      versionId: agreement.versionId,
      sha256: agreement.sha256,
      code: code == null
          ? null
          : AcceptanceCodeProof(codeId: code.codeId, code: code.code),
    );
    await client.send(
      agreement.forTenant
          ? AgreementsRoutes.acceptForTenant
          : AgreementsRoutes.accept,
      request,
    );
  }

  @override
  Future<void> withdrawAgreement(AgreementAcceptance acceptance) async {
    await client.send(
      acceptance.forTenant
          ? AgreementsRoutes.revokeForTenant
          : AgreementsRoutes.revoke,
      RevokeAgreementRequest(agreementId: acceptance.agreementId),
    );
  }

  static AgreementMethod _method(AcceptanceMethod method) => switch (method) {
    AcceptanceMethod.click => AgreementMethod.click,
    AcceptanceMethod.code => AgreementMethod.code,
    AcceptanceMethod.deviceSignature => AgreementMethod.deviceSignature,
  };

  @override
  Future<Uri> fileLink(String fileId) async {
    final link = await client.send(
      FilesRoutes.getDownloadLink,
      FileRequest(fileId: fileId),
    );
    return Uri.parse(link.url);
  }

  @override
  void dispose() {}
}
