// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../platform/enums/platform_enums.dart';
import '../../sagas/schemas/sagas_schemas.dart';
import '../../sagas/types/sagas_types.dart';

/// Commands handled by the `sagas` contract.
abstract final class SagasCommands {
  /// Starts a saga of a type with its initial state. A second start with the same saga id changes nothing.
  ///
  /// `sagas.saga.start.v1`
  static const startSaga = MessageDescriptor<StartSagaPayload>(
    type: 'sagas.saga.start.v1',
    kind: MessageKind.command,
    version: 1,
    validatePayload: StartSagaPayloadSchema.validateIncoming,
    decodePayload: StartSagaPayload.fromJson,
  );

  /// All descriptors, in contract order.
  static const all = <MessageDescriptor<Object?>>[startSaga];

  /// Descriptor with [type], or null if this client does not know it.
  static MessageDescriptor<Object?>? byType(String type) {
    for (final message in all) {
      if (message.type == type) return message;
    }
    return null;
  }
}
