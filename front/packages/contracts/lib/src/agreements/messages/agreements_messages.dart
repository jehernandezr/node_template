// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../agreements/schemas/agreements_schemas.dart';
import '../../agreements/types/agreements_types.dart';
import '../../core/core.dart';
import '../../platform/enums/platform_enums.dart';

/// Events published by the `agreements` contract.
abstract final class AgreementsEvents {
  /// A version of an agreement was accepted; it can enable the permissions or features it protects.
  ///
  /// `agreements.agreement.accepted.v1`
  static const accepted = MessageDescriptor<AgreementAcceptedPayload>(
    type: 'agreements.agreement.accepted.v1',
    kind: MessageKind.event,
    version: 1,
    validatePayload: AgreementAcceptedPayloadSchema.validateIncoming,
    decodePayload: AgreementAcceptedPayload.fromJson,
  );

  /// A revocable consent was withdrawn; what it enabled stops at once.
  ///
  /// `agreements.agreement.revoked.v1`
  static const revoked = MessageDescriptor<AgreementRevokedPayload>(
    type: 'agreements.agreement.revoked.v1',
    kind: MessageKind.event,
    version: 1,
    validatePayload: AgreementRevokedPayloadSchema.validateIncoming,
    decodePayload: AgreementRevokedPayload.fromJson,
  );

  /// All descriptors, in contract order.
  static const all = <MessageDescriptor<Object?>>[accepted, revoked];

  /// Descriptor with [type], or null if this client does not know it.
  static MessageDescriptor<Object?>? byType(String type) {
    for (final message in all) {
      if (message.type == type) return message;
    }
    return null;
  }
}
