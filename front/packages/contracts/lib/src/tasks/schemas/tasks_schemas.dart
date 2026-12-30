// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/schemas/platform_schemas.dart';
import '../../tasks/types/tasks_types.dart';

final _pattern0 = RegExp(
  '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\$',
);
final _pattern1 = RegExp(
  '^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z))\$',
);
final _pattern2 = RegExp('^[A-Za-z0-9_-]+\$');

/// Validator for [TaskCreatedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TaskCreatedPayloadSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('tenantId')) {
      final value0 = json['tenantId'];
      if (value0 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value0)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('taskId')) {
      final value1 = json['taskId'];
      if (value1 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'taskId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value1)) {
          addFieldError(
            errors,
            joinPath(path, 'taskId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'taskId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value2 = json['status'];
      if (value2 is! String ||
          !const <String>{'open', 'in_progress', 'done'}.contains(value2)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'status'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value3 = json['version'];
      if (value3 is! num ||
          !value3.isFinite ||
          value3 != value3.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value3 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value3 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'version'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdBy')) {
      final value4 = json['createdBy'];
      UserRefSchema.check(
        value4,
        joinPath(path, 'createdBy'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'createdBy'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value5 = json['createdAt'];
      if (value5 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value5)) {
          addFieldError(
            errors,
            joinPath(path, 'createdAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'createdAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TaskCreatedPayload] against its contract.
extension TaskCreatedPayloadValidation on TaskCreatedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TaskCreatedPayloadSchema.validate(toJson());
}

/// Validator for [TaskUpdatedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TaskUpdatedPayloadSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('tenantId')) {
      final value6 = json['tenantId'];
      if (value6 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value6)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('taskId')) {
      final value7 = json['taskId'];
      if (value7 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'taskId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value7)) {
          addFieldError(
            errors,
            joinPath(path, 'taskId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'taskId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('changedFields')) {
      final value8 = json['changedFields'];
      if (value8 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'changedFields'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value8.length > 3) {
          addFieldError(
            errors,
            joinPath(path, 'changedFields'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i9 = 0; i9 < value8.length; i9++) {
          final item10 = value8[i9];
          if (item10 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'title',
                    'description',
                    'status',
                  }.contains(item10))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'changedFields'), '$i9'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'changedFields'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('statusBefore')) {
      final value11 = json['statusBefore'];
      if (value11 is! String ||
          !const <String>{'open', 'in_progress', 'done'}.contains(value11)) {
        addFieldError(
          errors,
          joinPath(path, 'statusBefore'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'statusBefore'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('statusAfter')) {
      final value12 = json['statusAfter'];
      if (value12 is! String ||
          !const <String>{'open', 'in_progress', 'done'}.contains(value12)) {
        addFieldError(
          errors,
          joinPath(path, 'statusAfter'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'statusAfter'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value13 = json['version'];
      if (value13 is! num ||
          !value13.isFinite ||
          value13 != value13.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value13 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value13 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'version'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('actor')) {
      final value14 = json['actor'];
      UserRefSchema.check(
        value14,
        joinPath(path, 'actor'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'actor'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdBy')) {
      final value15 = json['createdBy'];
      UserRefSchema.check(
        value15,
        joinPath(path, 'createdBy'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'createdBy'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('updatedAt')) {
      final value16 = json['updatedAt'];
      if (value16 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'updatedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value16)) {
          addFieldError(
            errors,
            joinPath(path, 'updatedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'updatedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TaskUpdatedPayload] against its contract.
extension TaskUpdatedPayloadValidation on TaskUpdatedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TaskUpdatedPayloadSchema.validate(toJson());
}

/// Validator for [TaskDeletedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TaskDeletedPayloadSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('tenantId')) {
      final value17 = json['tenantId'];
      if (value17 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value17)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('taskId')) {
      final value18 = json['taskId'];
      if (value18 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'taskId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value18)) {
          addFieldError(
            errors,
            joinPath(path, 'taskId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'taskId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value19 = json['status'];
      if (value19 is! String ||
          !const <String>{'open', 'in_progress', 'done'}.contains(value19)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'status'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value20 = json['version'];
      if (value20 is! num ||
          !value20.isFinite ||
          value20 != value20.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value20 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value20 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'version'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('actor')) {
      final value21 = json['actor'];
      UserRefSchema.check(
        value21,
        joinPath(path, 'actor'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'actor'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('deletedAt')) {
      final value22 = json['deletedAt'];
      if (value22 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deletedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value22)) {
          addFieldError(
            errors,
            joinPath(path, 'deletedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deletedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TaskDeletedPayload] against its contract.
extension TaskDeletedPayloadValidation on TaskDeletedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TaskDeletedPayloadSchema.validate(toJson());
}

/// Validator for [Task] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TaskSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('id')) {
      final value23 = json['id'];
      if (value23 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value23)) {
          addFieldError(
            errors,
            joinPath(path, 'id'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'id'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('title')) {
      final value24 = json['title'];
      if (value24 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value24.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value24.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'title'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('description')) {
      final value25 = json['description'];
      if (value25 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'description'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value25.length > 5000) {
          addFieldError(
            errors,
            joinPath(path, 'description'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'description'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value26 = json['status'];
      if (value26 is! String ||
          !const <String>{'open', 'in_progress', 'done'}.contains(value26)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'status'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value27 = json['version'];
      if (value27 is! num ||
          !value27.isFinite ||
          value27 != value27.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value27 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value27 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'version'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value28 = json['createdAt'];
      if (value28 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value28)) {
          addFieldError(
            errors,
            joinPath(path, 'createdAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'createdAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('updatedAt')) {
      final value29 = json['updatedAt'];
      if (value29 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'updatedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value29)) {
          addFieldError(
            errors,
            joinPath(path, 'updatedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'updatedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdBy')) {
      final value30 = json['createdBy'];
      UserRefSchema.check(
        value30,
        joinPath(path, 'createdBy'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'createdBy'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [Task] against its contract.
extension TaskValidation on Task {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TaskSchema.validate(toJson());
}

/// Validator for [TaskPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TaskPageSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('items')) {
      final value31 = json['items'];
      if (value31 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value31.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i32 = 0; i32 < value31.length; i32++) {
          final item33 = value31[i32];
          TaskSchema.check(
            item33,
            joinPath(joinPath(path, 'items'), '$i32'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'items'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('nextCursor')) {
      final value34 = json['nextCursor'];
      if (value34 != null) {
        if (value34 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value34.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value34.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern2.hasMatch(value34)) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'nextCursor'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TaskPage] against its contract.
extension TaskPageValidation on TaskPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TaskPageSchema.validate(toJson());
}

/// Validator for [ListTasksRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListTasksRequestSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('status')) {
      final value35 = json['status'];
      if (value35 is! String ||
          !const <String>{'open', 'in_progress', 'done'}.contains(value35)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    }
    if (json.containsKey('q')) {
      final value36 = json['q'];
      if (value36 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'q'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value36.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'q'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value36.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'q'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('limit')) {
      final value37 = json['limit'];
      if (value37 is! num ||
          !value37.isFinite ||
          value37 != value37.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'limit'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value37 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value37 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    if (json.containsKey('after')) {
      final value38 = json['after'];
      if (value38 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'after'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value38.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value38.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern2.hasMatch(value38)) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'status', 'q', 'limit', 'after'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ListTasksRequest] against its contract.
extension ListTasksRequestValidation on ListTasksRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ListTasksRequestSchema.validate(toJson());
}

/// Validator for [GetTaskRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class GetTaskRequestSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('taskId')) {
      final value39 = json['taskId'];
      if (value39 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'taskId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value39)) {
          addFieldError(
            errors,
            joinPath(path, 'taskId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'taskId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'taskId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [GetTaskRequest] against its contract.
extension GetTaskRequestValidation on GetTaskRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => GetTaskRequestSchema.validate(toJson());
}

/// Validator for [CreateTaskRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateTaskRequestSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('title')) {
      final value40 = json['title'];
      if (value40 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value40.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value40.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'title'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('description')) {
      final value41 = json['description'];
      if (value41 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'description'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value41.length > 5000) {
          addFieldError(
            errors,
            joinPath(path, 'description'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'title', 'description'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CreateTaskRequest] against its contract.
extension CreateTaskRequestValidation on CreateTaskRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CreateTaskRequestSchema.validate(toJson());
}

/// Validator for [UpdateTaskRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UpdateTaskRequestSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('taskId')) {
      final value42 = json['taskId'];
      if (value42 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'taskId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value42)) {
          addFieldError(
            errors,
            joinPath(path, 'taskId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'taskId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('title')) {
      final value43 = json['title'];
      if (value43 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value43.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value43.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('description')) {
      final value44 = json['description'];
      if (value44 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'description'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value44.length > 5000) {
          addFieldError(
            errors,
            joinPath(path, 'description'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('status')) {
      final value45 = json['status'];
      if (value45 is! String ||
          !const <String>{'open', 'in_progress', 'done'}.contains(value45)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    }
    if (json.containsKey('expectedVersion')) {
      final value46 = json['expectedVersion'];
      if (value46 is! num ||
          !value46.isFinite ||
          value46 != value46.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'expectedVersion'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value46 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'expectedVersion'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value46 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'expectedVersion'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'taskId',
        'title',
        'description',
        'status',
        'expectedVersion',
      }.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [UpdateTaskRequest] against its contract.
extension UpdateTaskRequestValidation on UpdateTaskRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UpdateTaskRequestSchema.validate(toJson());
}

/// Validator for [DeleteTaskRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeleteTaskRequestSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('taskId')) {
      final value47 = json['taskId'];
      if (value47 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'taskId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value47)) {
          addFieldError(
            errors,
            joinPath(path, 'taskId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'taskId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'taskId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeleteTaskRequest] against its contract.
extension DeleteTaskRequestValidation on DeleteTaskRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeleteTaskRequestSchema.validate(toJson());
}

/// Validator for [TaskChange] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TaskChangeSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('id')) {
      final value48 = json['id'];
      if (value48 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value48)) {
          addFieldError(
            errors,
            joinPath(path, 'id'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'id'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('title')) {
      final value49 = json['title'];
      if (value49 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value49.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value49.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'title'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('description')) {
      final value50 = json['description'];
      if (value50 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'description'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value50.length > 5000) {
          addFieldError(
            errors,
            joinPath(path, 'description'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'description'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value51 = json['status'];
      if (value51 is! String ||
          !const <String>{'open', 'in_progress', 'done'}.contains(value51)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'status'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value52 = json['version'];
      if (value52 is! num ||
          !value52.isFinite ||
          value52 != value52.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value52 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value52 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'version'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value53 = json['createdAt'];
      if (value53 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value53)) {
          addFieldError(
            errors,
            joinPath(path, 'createdAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'createdAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('updatedAt')) {
      final value54 = json['updatedAt'];
      if (value54 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'updatedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value54)) {
          addFieldError(
            errors,
            joinPath(path, 'updatedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'updatedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdBy')) {
      final value55 = json['createdBy'];
      UserRefSchema.check(
        value55,
        joinPath(path, 'createdBy'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'createdBy'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('deletedAt')) {
      final value56 = json['deletedAt'];
      if (value56 != null) {
        if (value56 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'deletedAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern1.hasMatch(value56)) {
            addFieldError(
              errors,
              joinPath(path, 'deletedAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deletedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TaskChange] against its contract.
extension TaskChangeValidation on TaskChange {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TaskChangeSchema.validate(toJson());
}

/// Validator for [TaskChangePage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TaskChangePageSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('items')) {
      final value57 = json['items'];
      if (value57 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value57.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i58 = 0; i58 < value57.length; i58++) {
          final item59 = value57[i58];
          TaskChangeSchema.check(
            item59,
            joinPath(joinPath(path, 'items'), '$i58'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'items'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('nextCursor')) {
      final value60 = json['nextCursor'];
      if (value60 != null) {
        if (value60 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value60.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value60.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern2.hasMatch(value60)) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'nextCursor'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TaskChangePage] against its contract.
extension TaskChangePageValidation on TaskChangePage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TaskChangePageSchema.validate(toJson());
}

/// Validator for [ListTaskChangesInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListTaskChangesInputSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('tenantId')) {
      final value61 = json['tenantId'];
      if (value61 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value61)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('updatedAfter')) {
      final value62 = json['updatedAfter'];
      if (value62 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'updatedAfter'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value62)) {
          addFieldError(
            errors,
            joinPath(path, 'updatedAfter'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('limit')) {
      final value63 = json['limit'];
      if (value63 is! num ||
          !value63.isFinite ||
          value63 != value63.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'limit'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value63 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value63 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    if (json.containsKey('after')) {
      final value64 = json['after'];
      if (value64 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'after'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value64.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value64.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern2.hasMatch(value64)) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenantId',
        'updatedAfter',
        'limit',
        'after',
      }.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ListTaskChangesInput] against its contract.
extension ListTaskChangesInputValidation on ListTaskChangesInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ListTaskChangesInputSchema.validate(toJson());
}

/// Validator for [EraseTasksUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EraseTasksUserInputSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('user')) {
      final value65 = json['user'];
      UserRefSchema.check(
        value65,
        joinPath(path, 'user'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'user'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'user'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EraseTasksUserInput] against its contract.
extension EraseTasksUserInputValidation on EraseTasksUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EraseTasksUserInputSchema.validate(toJson());
}

/// Validator for [EraseTasksUserResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EraseTasksUserResultSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('userId')) {
      final value66 = json['userId'];
      if (value66 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value66)) {
          addFieldError(
            errors,
            joinPath(path, 'userId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'userId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('erasedAt')) {
      final value67 = json['erasedAt'];
      if (value67 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'erasedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value67)) {
          addFieldError(
            errors,
            joinPath(path, 'erasedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'erasedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [EraseTasksUserResult] against its contract.
extension EraseTasksUserResultValidation on EraseTasksUserResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EraseTasksUserResultSchema.validate(toJson());
}

/// Validator for [RestoreTasksUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RestoreTasksUserInputSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('user')) {
      final value68 = json['user'];
      UserRefSchema.check(
        value68,
        joinPath(path, 'user'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'user'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'user'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RestoreTasksUserInput] against its contract.
extension RestoreTasksUserInputValidation on RestoreTasksUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RestoreTasksUserInputSchema.validate(toJson());
}

/// Validator for [RestoreTasksUserResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RestoreTasksUserResultSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('userId')) {
      final value69 = json['userId'];
      if (value69 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value69)) {
          addFieldError(
            errors,
            joinPath(path, 'userId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'userId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('restored')) {
      final value70 = json['restored'];
      if (value70 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'restored'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'restored'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [RestoreTasksUserResult] against its contract.
extension RestoreTasksUserResultValidation on RestoreTasksUserResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RestoreTasksUserResultSchema.validate(toJson());
}

/// Validator for [AssistantExchange] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AssistantExchangeSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('question')) {
      final value71 = json['question'];
      if (value71 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'question'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value71.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'question'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value71.length > 2000) {
          addFieldError(
            errors,
            joinPath(path, 'question'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'question'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('answer')) {
      final value72 = json['answer'];
      if (value72 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'answer'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value72.length > 8000) {
          addFieldError(
            errors,
            joinPath(path, 'answer'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'answer'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [AssistantExchange] against its contract.
extension AssistantExchangeValidation on AssistantExchange {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AssistantExchangeSchema.validate(toJson());
}

/// Validator for [AskAssistantRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AskAssistantRequestSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('question')) {
      final value73 = json['question'];
      if (value73 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'question'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value73.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'question'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value73.length > 2000) {
          addFieldError(
            errors,
            joinPath(path, 'question'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'question'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('history')) {
      final value74 = json['history'];
      if (value74 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'history'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value74.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'history'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i75 = 0; i75 < value74.length; i75++) {
          final item76 = value74[i75];
          AssistantExchangeSchema.check(
            item76,
            joinPath(joinPath(path, 'history'), '$i75'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    }
  }
}

/// Validation of [AskAssistantRequest] against its contract.
extension AskAssistantRequestValidation on AskAssistantRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AskAssistantRequestSchema.validate(toJson());
}

/// Validator for [AssistantTaskRef] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AssistantTaskRefSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('id')) {
      final value77 = json['id'];
      if (value77 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value77)) {
          addFieldError(
            errors,
            joinPath(path, 'id'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'id'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('title')) {
      final value78 = json['title'];
      if (value78 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {}
    } else {
      addFieldError(
        errors,
        joinPath(path, 'title'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [AssistantTaskRef] against its contract.
extension AssistantTaskRefValidation on AssistantTaskRef {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AssistantTaskRefSchema.validate(toJson());
}

/// Validator for [AssistantAnswer] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AssistantAnswerSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('answer')) {
      final value79 = json['answer'];
      if (value79 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'answer'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {}
    } else {
      addFieldError(
        errors,
        joinPath(path, 'answer'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tasks')) {
      final value80 = json['tasks'];
      if (value80 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tasks'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i81 = 0; i81 < value80.length; i81++) {
          final item82 = value80[i81];
          AssistantTaskRefSchema.check(
            item82,
            joinPath(joinPath(path, 'tasks'), '$i81'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tasks'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [AssistantAnswer] against its contract.
extension AssistantAnswerValidation on AssistantAnswer {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AssistantAnswerSchema.validate(toJson());
}

/// Validator for [AssistantTextDelta] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AssistantTextDeltaSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('text')) {
      final value83 = json['text'];
      if (value83 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'text'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value83.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'text'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'text'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [AssistantTextDelta] against its contract.
extension AssistantTextDeltaValidation on AssistantTextDelta {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AssistantTextDeltaSchema.validate(toJson());
}
