import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'agreements_repository.dart';

/// In-memory agreements of the demo: the terms of service with one version.
/// Publishing appends a version to the agreement of its key, or creates it.
final class FakeAgreementsRepository implements AgreementsRepository {
  /// Demo repository with the latency and failures of [_behavior].
  FakeAgreementsRepository({required this._behavior});

  final DemoBehavior _behavior;

  final List<AgreementSummary> _agreements = [
    AgreementSummary(
      agreementId: 'a-terms',
      key: 'terms',
      title: 'Terms of service',
      type: 'terms_of_service',
      subject: 'user',
      blocking: true,
      revocable: false,
      method: 'click',
      versions: [
        AgreementVersionSummary(
          version: 1,
          language: 'en',
          effectiveAt: DateTime.utc(2026, 1, 1),
          major: true,
          graceDays: 0,
          audiences: const ['everyone'],
          fileId: 'f-terms-1',
          sha256: 'demo-sha256',
        ),
      ],
    ),
  ];

  /// Whether the scope already released this repository.
  bool get isDisposed => _behavior.isDisposed;

  @override
  void dispose() => _behavior.dispose();

  @override
  Future<List<AgreementSummary>> list() => _behavior.respond(
    () => List<AgreementSummary>.unmodifiable(_agreements),
    operation: BackofficeOperation.listAgreements,
  );

  @override
  Future<AgreementVersionSummary> publish(AgreementDraft draft) =>
      _behavior.respond(() {
        final index = _agreements.indexWhere((a) => a.key == draft.key);
        final current = index < 0 ? null : _agreements[index];
        final version = AgreementVersionSummary(
          version: (current?.versions.length ?? 0) + 1,
          language: draft.language,
          effectiveAt: draft.effectiveAt,
          major: draft.major,
          graceDays: draft.graceDays,
          audiences: const ['everyone'],
          fileId: draft.fileId,
          sha256: draft.sha256,
        );
        final updated = AgreementSummary(
          agreementId: current?.agreementId ?? 'a-${draft.key}',
          key: draft.key,
          title: draft.title,
          type: draft.type,
          subject: draft.subject,
          blocking: draft.blocking,
          revocable: draft.revocable,
          method: draft.method,
          versions: [...?current?.versions, version],
        );
        if (current == null) {
          _agreements.add(updated);
        } else {
          _agreements[index] = updated;
        }
        return version;
      }, operation: BackofficeOperation.publishAgreementVersion);
}
