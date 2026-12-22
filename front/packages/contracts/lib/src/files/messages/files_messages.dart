// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../files/schemas/files_schemas.dart';
import '../../files/types/files_types.dart';
import '../../platform/enums/platform_enums.dart';

/// Events published by the `files` contract.
abstract final class FilesEvents {
  /// A file upload was accepted and its bytes can be read.
  ///
  /// `files.file.ready.v1`
  static const fileReady = MessageDescriptor<FileReadyPayload>(
    type: 'files.file.ready.v1',
    kind: MessageKind.event,
    version: 1,
    validatePayload: FileReadyPayloadSchema.validateIncoming,
    decodePayload: FileReadyPayload.fromJson,
  );

  /// A file and its bytes were deleted.
  ///
  /// `files.file.deleted.v1`
  static const fileDeleted = MessageDescriptor<FileDeletedPayload>(
    type: 'files.file.deleted.v1',
    kind: MessageKind.event,
    version: 1,
    validatePayload: FileDeletedPayloadSchema.validateIncoming,
    decodePayload: FileDeletedPayload.fromJson,
  );

  /// All descriptors, in contract order.
  static const all = <MessageDescriptor<Object?>>[fileReady, fileDeleted];

  /// Descriptor with [type], or null if this client does not know it.
  static MessageDescriptor<Object?>? byType(String type) {
    for (final message in all) {
      if (message.type == type) return message;
    }
    return null;
  }
}

/// Commands handled by the `files` contract.
abstract final class FilesCommands {
  /// An object was created in the files bucket; completes the upload it belongs to.
  ///
  /// `files.storage.object-created.v1`
  static const storageObjectCreated =
      MessageDescriptor<StorageObjectCreatedPayload>(
        type: 'files.storage.object-created.v1',
        kind: MessageKind.command,
        version: 1,
        validatePayload: StorageObjectCreatedPayloadSchema.validateIncoming,
        decodePayload: StorageObjectCreatedPayload.fromJson,
      );

  /// All descriptors, in contract order.
  static const all = <MessageDescriptor<Object?>>[storageObjectCreated];

  /// Descriptor with [type], or null if this client does not know it.
  static MessageDescriptor<Object?>? byType(String type) {
    for (final message in all) {
      if (message.type == type) return message;
    }
    return null;
  }
}
