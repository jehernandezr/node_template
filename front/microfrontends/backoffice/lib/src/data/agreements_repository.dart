import 'package:shell_core/shell_core.dart';

import '../shared/types/backoffice_types.dart';

/// The agreements the agreements service keeps, read and published through
/// the backoffice API.
///
/// One instance per identity: the [MicrofrontendScope] creates it and calls
/// [dispose] when the identity changes.
abstract interface class AgreementsRepository implements ScopedResource {
  /// Wire codes of the kinds of document.
  static const List<String> types = [
    'terms_of_service',
    'privacy_policy',
    'data_processing_consent',
    'marketing_consent',
    'feature_terms',
    'contract',
  ];

  /// Wire codes of who accepts an agreement.
  static const List<String> subjects = ['user', 'tenant'];

  /// Wire codes of how an agreement is accepted.
  static const List<String> methods = ['click', 'code', 'device_signature'];

  /// Every agreement with its versions.
  Future<List<AgreementSummary>> list();

  /// Publishes [draft] for everyone and returns the new version.
  Future<AgreementVersionSummary> publish(AgreementDraft draft);
}
