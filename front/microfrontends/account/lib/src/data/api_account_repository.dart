import 'package:api/api.dart';
import 'package:contracts/contracts.dart';

import '../shared/constants/account_constants.dart';
import '../shared/enums/account_enums.dart';
import '../shared/types/account_types.dart';
import 'account_repository.dart';

/// Repository over the `identity` and `agreements` APIs.
///
/// Sessions and devices use the generated [IdentityRoutes] and agreements the
/// generated [AgreementsRoutes], with [ApiClient], which validates each
/// request before calling over HTTP. What no contract covers yet (profile,
/// device trust, security) is not in [capabilities] and throws
/// [UnsupportedError]: it never answers made-up data as if it came from the
/// server.
class ApiAccountRepository implements AccountRepository {
  /// Repository over the identity and agreements APIs through [client].
  ApiAccountRepository({required this.client});

  /// Client that calls the identity and agreements APIs.
  final ApiClient client;

  @override
  Set<AccountCapability> get capabilities => const {
    AccountCapability.agreements,
  };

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
  Future<void> removeDeviceTrust(String deviceId) =>
      _unsupported(AccountCapability.deviceTrust);

  @override
  Future<AccountProfile> loadProfile() =>
      _unsupported(AccountCapability.profile);

  @override
  Future<SecurityOverview> loadSecurity() =>
      _unsupported(AccountCapability.security);

  @override
  Future<void> addPasskey() => _unsupported(AccountCapability.security);

  @override
  Future<List<String>> regenerateRecoveryCodes() =>
      _unsupported(AccountCapability.security);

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
          evidenceStored: item.evidenceFileId != null,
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
  void dispose() {}

  static Future<T> _unsupported<T>(AccountCapability capability) =>
      Future<T>.error(
        UnsupportedError('identity has no contract for ${capability.name} yet'),
      );
}
