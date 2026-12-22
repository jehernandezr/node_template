import 'package:api/api.dart';
import 'package:contracts/contracts.dart' as api;

import '../shared/types/backoffice_types.dart';
import 'agreements_repository.dart';

/// [AgreementsRepository] over the backoffice API, with the generated
/// [api.BackofficeApiRoutes] and an [ApiClient] that carries the backoffice
/// token. Problems reach the caller as [api.ApiErrorException].
final class ApiAgreementsRepository implements AgreementsRepository {
  /// Repository over the backoffice API through [_client].
  ApiAgreementsRepository({required this._client});

  final ApiClient _client;

  @override
  Future<List<AgreementSummary>> list() async {
    final result = await _client.send(
      api.BackofficeApiRoutes.listAgreements,
      const api.Empty(),
    );
    return [
      for (final agreement in result.items)
        AgreementSummary(
          agreementId: agreement.agreementId,
          key: agreement.key,
          title: agreement.title,
          type: agreement.type.wireCode,
          subject: agreement.subject.wireCode,
          blocking: agreement.requirement == api.AgreementRequirement.blocking,
          revocable: agreement.revocable,
          method: agreement.method.wireCode,
          versions: [
            for (final version in agreement.versions) _version(version),
          ],
        ),
    ];
  }

  @override
  Future<AgreementVersionSummary> publish(AgreementDraft draft) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.publishAgreementVersion,
      api.PublishAgreementVersionInput(
        agreement: api.AgreementDefinition(
          key: draft.key,
          type: _wire(api.AgreementType.tryParse(draft.type), draft.type),
          subject: _wire(
            api.AgreementSubject.tryParse(draft.subject),
            draft.subject,
          ),
          requirement: draft.blocking
              ? api.AgreementRequirement.blocking
              : api.AgreementRequirement.optional,
          revocable: draft.revocable,
          title: draft.title,
          method: _wire(
            api.AcceptanceMethod.tryParse(draft.method),
            draft.method,
          ),
        ),
        version: api.AgreementVersionInput(
          fileId: draft.fileId,
          sha256: draft.sha256,
          language: draft.language,
          effectiveAt: draft.effectiveAt,
          change: draft.major
              ? api.AgreementChange.major
              : api.AgreementChange.minor,
          graceDays: draft.graceDays,
          audiences: const [api.Audience(kind: api.AudienceKind.everyone)],
        ),
      ),
    );
    return _version(result);
  }

  static AgreementVersionSummary _version(api.AgreementVersionView version) =>
      AgreementVersionSummary(
        version: version.version,
        language: version.language,
        effectiveAt: version.effectiveAt,
        major: version.change == api.AgreementChange.major,
        graceDays: version.graceDays,
        audiences: [
          for (final audience in version.audiences)
            switch (audience.value) {
              null => audience.kind.wireCode,
              final value => '${audience.kind.wireCode}:$value',
            },
        ],
        fileId: version.fileId,
        sha256: version.sha256,
      );

  static T _wire<T>(T? parsed, String wire) =>
      parsed ?? (throw ArgumentError.value(wire, 'wire', 'unknown code'));

  @override
  void dispose() {}
}
