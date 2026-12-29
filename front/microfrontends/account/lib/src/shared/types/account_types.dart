import 'package:contracts/contracts.dart' show MfaFactor;

import '../enums/account_enums.dart';

/// Profile of the signed-in user.
final class AccountProfile {
  /// Profile of the signed-in user.
  const AccountProfile({
    required this.name,
    required this.email,
    required this.tenantName,
  });

  /// Display name.
  final String name;

  /// Email address.
  final String email;

  /// Name of the current organization.
  final String tenantName;

  /// This profile with [name] or [email] replaced.
  AccountProfile copyWith({String? name, String? email}) => AccountProfile(
    name: name ?? this.name,
    email: email ?? this.email,
    tenantName: tenantName,
  );
}

/// Two-step verification (MFA) status: the second factors the user has.
final class MfaStatus {
  /// Status with the [factors] of the user.
  const MfaStatus(this.factors);

  /// Second factors of the user, recovery codes included.
  final List<MfaFactor> factors;

  static const _strongestFirst = [
    MfaFactor.totp,
    MfaFactor.passkey,
    MfaFactor.deviceOtp,
    MfaFactor.emailOtp,
  ];

  /// The strongest factor the user has, the one the screen shows.
  MfaFactor? get method => _strongestFirst.where(factors.contains).firstOrNull;

  /// Whether a second factor other than recovery codes is enabled.
  bool get enabled => method != null;

  /// Whether an authenticator app (TOTP) is enrolled.
  bool get hasTotp => factors.contains(MfaFactor.totp);
}

/// Passkey registered by the user.
final class Passkey {
  /// Passkey of the user.
  const Passkey({
    required this.id,
    required this.name,
    required this.createdAt,
  });

  /// Id of the passkey.
  final String id;

  /// Name the user gave it.
  final String name;

  /// When it was registered.
  final DateTime createdAt;
}

/// Security summary: MFA and passkeys.
final class SecurityOverview {
  /// Second factor and passkeys of the user.
  const SecurityOverview({required this.mfa, required this.passkeys});

  /// Second factor status.
  final MfaStatus mfa;

  /// Registered passkeys.
  final List<Passkey> passkeys;
}

/// An agreement the user still has to accept, in the version in force.
final class Agreement {
  /// Agreement [id] pending in [versionId].
  const Agreement({
    required this.id,
    required this.title,
    required this.version,
    required this.required,
    required this.versionId,
    required this.sha256,
    this.graceUntil,
    this.method = AgreementMethod.click,
    this.revocable = false,
    this.forTenant = false,
    this.fileId,
  });

  /// Id of the agreement.
  final String id;

  /// Title shown to the user.
  final String title;

  /// Version of the text.
  final String version;

  /// Whether it must be accepted to keep using the app.
  final bool required;

  /// Until when it may stay unaccepted, if it has a grace period.
  final DateTime? graceUntil;

  /// Id of the version in force.
  final String versionId;

  /// Hash of the document of the version, which the acceptance repeats.
  final String sha256;

  /// How it is accepted.
  final AgreementMethod method;

  /// Whether the consent can be withdrawn later.
  final bool revocable;

  /// Whether the user accepts it for the active tenant instead of for
  /// themselves.
  final bool forTenant;

  /// Id of the stored document of the version, to read before accepting.
  final String? fileId;
}

/// An acceptance the user or the active tenant gave, in force or withdrawn.
final class AgreementAcceptance {
  /// Acceptance of the agreement [agreementId].
  const AgreementAcceptance({
    required this.agreementId,
    required this.title,
    required this.version,
    required this.acceptedAt,
    this.revocable = false,
    this.forTenant = false,
    this.revokedAt,
    this.evidenceFileId,
  });

  /// Id of the agreement.
  final String agreementId;

  /// Title shown to the user.
  final String title;

  /// Version of the text that was accepted.
  final String version;

  /// When it was accepted.
  final DateTime acceptedAt;

  /// Whether the consent can be withdrawn.
  final bool revocable;

  /// Whether it was accepted for the active tenant.
  final bool forTenant;

  /// When it was withdrawn, or null while in force.
  final DateTime? revokedAt;

  /// Id of the stored evidence PDF of the acceptance, or null until it is
  /// stored.
  final String? evidenceFileId;

  /// Whether it is in force and can be withdrawn now.
  bool get withdrawable => revocable && revokedAt == null;

  /// Copies the acceptance as withdrawn [at] that instant.
  AgreementAcceptance withdrawnAt(DateTime at) => AgreementAcceptance(
    agreementId: agreementId,
    title: title,
    version: version,
    acceptedAt: acceptedAt,
    revocable: revocable,
    forTenant: forTenant,
    revokedAt: at,
    evidenceFileId: evidenceFileId,
  );
}

/// A code emailed to accept an agreement, as the user typed it.
typedef AgreementCode = ({String codeId, String code});

/// The agreement being accepted is not pending.
final class AgreementNotPendingException implements Exception {
  /// Thrown when [agreementId] is not pending.
  const AgreementNotPendingException(this.agreementId);

  /// Id of the agreement.
  final String agreementId;

  @override
  String toString() => 'Agreement $agreementId is not pending.';
}

/// A typed emailed code was wrong, expired or already used.
final class CodeRejectedException implements Exception {
  /// Thrown when the code for [subject] is refused.
  const CodeRejectedException(this.subject);

  /// What the code confirms: an agreement id or a new email address.
  final String subject;

  @override
  String toString() => 'The code for $subject was refused.';
}

/// The agreements the user still has to accept and the ones already accepted.
final class AgreementsOverview {
  /// Pending and accepted agreements.
  const AgreementsOverview({required this.pending, required this.accepted});

  /// Agreements still to accept.
  final List<Agreement> pending;

  /// Acceptances, in force or withdrawn, newest first.
  final List<AgreementAcceptance> accepted;
}
