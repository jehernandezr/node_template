// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

/// Kind of document.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AgreementType {
  termsOfService('terms_of_service'),
  privacyPolicy('privacy_policy'),
  dataProcessingConsent('data_processing_consent'),
  marketingConsent('marketing_consent'),
  featureTerms('feature_terms'),
  contract('contract');

  const AgreementType(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AgreementType? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Who the agreement binds: each person or the tenant.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AgreementSubject {
  user('user'),
  tenant('tenant');

  const AgreementSubject(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AgreementSubject? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Whether what the agreement protects is blocked until it is accepted.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AgreementRequirement {
  blocking('blocking'),
  optional('optional');

  const AgreementRequirement(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AgreementRequirement? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// A major change asks for a new acceptance; a minor one does not.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AgreementChange {
  major('major'),
  minor('minor');

  const AgreementChange(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AgreementChange? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Who a version applies to.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AudienceKind {
  everyone('everyone'),
  tenant('tenant'),
  role('role'),
  region('region');

  const AudienceKind(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AudienceKind? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// How the acceptance was given.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AcceptanceMethod {
  click('click'),
  code('code'),
  deviceSignature('device_signature');

  const AcceptanceMethod(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AcceptanceMethod? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Public error codes of the `agreements` contract.
///
/// Only includes codes with `public` audience: internal ones never
/// reach the client. [messageKey] is the message key in the ARB.
enum AgreementsErrorCode {
  /// The agreement does not exist.
  agreementNotFound(
    'AGREEMENTS.AGREEMENT.NOT_FOUND',
    httpStatus: 404,
    retryable: false,
    messageKey: 'error_agreements_agreement_not_found',
  ),

  /// The key already names an agreement with another type, subject, requirement or revocability.
  agreementConflict(
    'AGREEMENTS.AGREEMENT.CONFLICT',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_agreements_agreement_conflict',
  ),

  /// The version does not exist.
  versionNotFound(
    'AGREEMENTS.VERSION.NOT_FOUND',
    httpStatus: 404,
    retryable: false,
    messageKey: 'error_agreements_version_not_found',
  ),

  /// The version is not the one in force: accept the current version.
  versionNotCurrent(
    'AGREEMENTS.VERSION.NOT_CURRENT',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_agreements_version_not_current',
  ),

  /// The hash does not match the document of the version.
  versionHashMismatch(
    'AGREEMENTS.VERSION.HASH_MISMATCH',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_agreements_version_hash_mismatch',
  ),

  /// A new version cannot take effect before the latest one.
  versionOutOfOrder(
    'AGREEMENTS.VERSION.OUT_OF_ORDER',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_agreements_version_out_of_order',
  ),

  /// The version does not apply to this person or tenant.
  notInAudience(
    'AGREEMENTS.ACCEPTANCE.NOT_IN_AUDIENCE',
    httpStatus: 403,
    retryable: false,
    messageKey: 'error_agreements_acceptance_not_in_audience',
  ),

  /// The agreement binds the other subject: use the route for the person or for the tenant.
  wrongSubject(
    'AGREEMENTS.ACCEPTANCE.WRONG_SUBJECT',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_agreements_acceptance_wrong_subject',
  ),

  /// The agreement cannot be withdrawn.
  notRevocable(
    'AGREEMENTS.ACCEPTANCE.NOT_REVOCABLE',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_agreements_acceptance_not_revocable',
  ),

  /// There is no acceptance in force to withdraw.
  notAccepted(
    'AGREEMENTS.ACCEPTANCE.NOT_ACCEPTED',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_agreements_acceptance_not_accepted',
  ),

  /// Accept the pending agreements before using this.
  acceptanceRequired(
    'AGREEMENTS.ACCEPTANCE.REQUIRED',
    httpStatus: 403,
    retryable: false,
    messageKey: 'error_agreements_acceptance_required',
  ),

  /// The agreement is accepted with a code: request one and send it with the acceptance.
  codeRequired(
    'AGREEMENTS.CODE.REQUIRED',
    httpStatus: 400,
    retryable: false,
    messageKey: 'error_agreements_code_required',
  ),

  /// The code is wrong, expired or already used: request a new one.
  codeInvalid(
    'AGREEMENTS.CODE.INVALID',
    httpStatus: 400,
    retryable: false,
    messageKey: 'error_agreements_code_invalid',
  ),

  /// The agreement is accepted without a code.
  codeNotNeeded(
    'AGREEMENTS.CODE.NOT_NEEDED',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_agreements_code_not_needed',
  ),

  /// The agreement is signed with a registered device: send its signature with the acceptance.
  signatureRequired(
    'AGREEMENTS.SIGNATURE.REQUIRED',
    httpStatus: 400,
    retryable: false,
    messageKey: 'error_agreements_signature_required',
  ),

  /// The device signature does not hold for this person, version and document.
  signatureInvalid(
    'AGREEMENTS.SIGNATURE.INVALID',
    httpStatus: 400,
    retryable: false,
    messageKey: 'error_agreements_signature_invalid',
  );

  const AgreementsErrorCode(
    this.code, {
    required this.httpStatus,
    required this.retryable,
    required this.messageKey,
  });

  /// Exact code sent by the backend, for example `AGREEMENTS.AGREEMENT.NOT_FOUND`.
  final String code;

  /// HTTP status the backend responds with.
  final int httpStatus;

  /// Whether the client may retry the same request.
  final bool retryable;

  /// ARB key of the human-readable message.
  final String messageKey;

  /// Same as [code].
  String get wireCode => code;

  /// Value with [code], or null if this client does not know it.
  static AgreementsErrorCode? fromCode(String code) {
    for (final value in values) {
      if (value.code == code) return value;
    }
    return null;
  }

  /// Same as [fromCode].
  static AgreementsErrorCode? tryParse(String code) => fromCode(code);
}

/// Enum `AgreementsRoute` of the `agreements` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AgreementsRoute {
  listPending('agreements.pending.list'),
  listAcceptances('agreements.acceptances.list'),
  acceptForUser('agreements.acceptance.user.create'),
  acceptForTenant('agreements.acceptance.tenant.create'),
  revokeForUser('agreements.revocation.user.create'),
  revokeForTenant('agreements.revocation.tenant.create'),
  issueCode('agreements.code.create');

  const AgreementsRoute(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AgreementsRoute? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `AgreementsRpc` of the `agreements` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AgreementsRpc {
  tenantMoveSync('agreements.tenant-move.sync.v1'),
  tenantMoveFinalize('agreements.tenant-move.finalize.v1'),
  tenantMoveAbort('agreements.tenant-move.abort.v1'),
  tenantMovePoint('agreements.tenant-move.point.v1'),
  tenantMoveUnpoint('agreements.tenant-move.unpoint.v1'),
  tenantMoveReopen('agreements.tenant-move.reopen.v1'),
  tenantMoveCleanup('agreements.tenant-move.cleanup.v1'),
  tenantMoveErase('agreements.tenant-move.erase.v1'),
  tenantDirectoryPlace('agreements.tenant-directory.place.v1'),
  tenantDirectoryRemove('agreements.tenant-directory.remove.v1'),
  tenantDirectoryDescribe('agreements.tenant-directory.describe.v1'),
  scheduledJobsList('agreements.jobs.list.v1'),
  scheduledJobRuns('agreements.jobs.runs.v1'),
  scheduledJobRun('agreements.jobs.run.v1'),
  longJobsList('agreements.jobs.long-list.v1'),
  longJobCancel('agreements.jobs.long-cancel.v1'),
  featureFlagsList('agreements.flags.list.v1'),
  featureFlagPut('agreements.flags.put.v1'),
  featureFlagRemove('agreements.flags.remove.v1'),
  publishVersion('agreements.versions.publish.v1'),
  listAgreements('agreements.agreements.list.v1'),
  checkPending('agreements.pending.check.v1');

  const AgreementsRpc(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AgreementsRpc? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `AgreementsEvent` of the `agreements` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AgreementsEvent {
  accepted('agreements.agreement.accepted.v1'),
  revoked('agreements.agreement.revoked.v1');

  const AgreementsEvent(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AgreementsEvent? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `AgreementsTopic` of the `agreements` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AgreementsTopic {
  events('agreements-events');

  const AgreementsTopic(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AgreementsTopic? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `AgreementsQueue` of the `agreements` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum AgreementsQueue {
  evidence('agreements-evidence');

  const AgreementsQueue(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static AgreementsQueue? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}
