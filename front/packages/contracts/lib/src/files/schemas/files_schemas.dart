// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../files/types/files_types.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/schemas/platform_schemas.dart';

final _pattern0 = RegExp(
  '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\$',
);
final _pattern1 = RegExp('^[^\\p{Cc}"\\\\/]+\$');
final _pattern2 = RegExp(
  '^[a-z0-9][a-z0-9!#\$&^_.+-]*\\/[a-z0-9][a-z0-9!#\$&^_.+-]*\$',
);
final _pattern3 = RegExp(
  '^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z))\$',
);
final _pattern4 = RegExp('^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=\$');
final _pattern5 = RegExp('^https?:\\/\\/');

/// Validator for [StoredFileView] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class StoredFileViewSchema {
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
      final value0 = json['id'];
      if (value0 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value0)) {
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
    if (json.containsKey('fileName')) {
      final value1 = json['fileName'];
      if (value1 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value1.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'fileName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value1.length > 255) {
          addFieldError(
            errors,
            joinPath(path, 'fileName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern1.hasMatch(value1)) {
          addFieldError(
            errors,
            joinPath(path, 'fileName'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'fileName'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('contentType')) {
      final value2 = json['contentType'];
      if (value2 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'contentType'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value2.length > 255) {
          addFieldError(
            errors,
            joinPath(path, 'contentType'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern2.hasMatch(value2)) {
          addFieldError(
            errors,
            joinPath(path, 'contentType'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'contentType'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('size')) {
      final value3 = json['size'];
      if (value3 is! num ||
          !value3.isFinite ||
          value3 != value3.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'size'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value3 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'size'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value3 > 5368709120) {
          addFieldError(
            errors,
            joinPath(path, 'size'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'size'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value4 = json['status'];
      if (value4 is! String ||
          !const <String>{
            'pending_upload',
            'ready',
            'rejected',
          }.contains(value4)) {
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
    if (json.containsKey('createdAt')) {
      final value5 = json['createdAt'];
      if (value5 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value5)) {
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
    if (json.containsKey('readyAt')) {
      final value6 = json['readyAt'];
      if (value6 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'readyAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value6)) {
          addFieldError(
            errors,
            joinPath(path, 'readyAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('createdBy')) {
      final value7 = json['createdBy'];
      UserRefSchema.check(
        value7,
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
    if (json.containsKey('sha256')) {
      final value8 = json['sha256'];
      if (value8 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value8)) {
          addFieldError(
            errors,
            joinPath(path, 'sha256'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('deleteAfter')) {
      final value9 = json['deleteAfter'];
      if (value9 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deleteAfter'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value9)) {
          addFieldError(
            errors,
            joinPath(path, 'deleteAfter'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
  }
}

/// Validation of [StoredFileView] against its contract.
extension StoredFileViewValidation on StoredFileView {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => StoredFileViewSchema.validate(toJson());
}

/// Validator for [CreateUploadIntentRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateUploadIntentRequestSchema {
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
    if (json.containsKey('fileName')) {
      final value10 = json['fileName'];
      if (value10 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value10.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'fileName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value10.length > 255) {
          addFieldError(
            errors,
            joinPath(path, 'fileName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern1.hasMatch(value10)) {
          addFieldError(
            errors,
            joinPath(path, 'fileName'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'fileName'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('contentType')) {
      final value11 = json['contentType'];
      if (value11 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'contentType'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value11.length > 255) {
          addFieldError(
            errors,
            joinPath(path, 'contentType'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern2.hasMatch(value11)) {
          addFieldError(
            errors,
            joinPath(path, 'contentType'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'contentType'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('size')) {
      final value12 = json['size'];
      if (value12 is! num ||
          !value12.isFinite ||
          value12 != value12.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'size'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value12 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'size'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value12 > 5368709120) {
          addFieldError(
            errors,
            joinPath(path, 'size'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'size'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sha256')) {
      final value13 = json['sha256'];
      if (value13 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value13)) {
          addFieldError(
            errors,
            joinPath(path, 'sha256'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('retentionDays')) {
      final value14 = json['retentionDays'];
      if (value14 is! num ||
          !value14.isFinite ||
          value14 != value14.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'retentionDays'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value14 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'retentionDays'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value14 > 3650) {
          addFieldError(
            errors,
            joinPath(path, 'retentionDays'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'fileName',
        'contentType',
        'size',
        'sha256',
        'retentionDays',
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

/// Validation of [CreateUploadIntentRequest] against its contract.
extension CreateUploadIntentRequestValidation on CreateUploadIntentRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CreateUploadIntentRequestSchema.validate(toJson());
}

/// Validator for [FileLinkHeader] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FileLinkHeaderSchema {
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
    if (json.containsKey('name')) {
      final value15 = json['name'];
      if (value15 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value15.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value15.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'name'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('value')) {
      final value16 = json['value'];
      if (value16 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'value'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value16.length > 255) {
          addFieldError(
            errors,
            joinPath(path, 'value'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'value'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [FileLinkHeader] against its contract.
extension FileLinkHeaderValidation on FileLinkHeader {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => FileLinkHeaderSchema.validate(toJson());
}

/// Validator for [FileLink] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FileLinkSchema {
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
    if (json.containsKey('url')) {
      final value17 = json['url'];
      if (value17 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'url'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value17.length > 8192) {
          addFieldError(
            errors,
            joinPath(path, 'url'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern5.hasMatch(value17)) {
          addFieldError(
            errors,
            joinPath(path, 'url'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'url'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('method')) {
      final value18 = json['method'];
      if (value18 is! String ||
          !const <String>{'GET', 'PUT'}.contains(value18)) {
        addFieldError(
          errors,
          joinPath(path, 'method'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'method'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('headers')) {
      final value19 = json['headers'];
      if (value19 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'headers'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value19.length > 8) {
          addFieldError(
            errors,
            joinPath(path, 'headers'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i20 = 0; i20 < value19.length; i20++) {
          final item21 = value19[i20];
          FileLinkHeaderSchema.check(
            item21,
            joinPath(joinPath(path, 'headers'), '$i20'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'headers'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('expiresAt')) {
      final value22 = json['expiresAt'];
      if (value22 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value22)) {
          addFieldError(
            errors,
            joinPath(path, 'expiresAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'expiresAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [FileLink] against its contract.
extension FileLinkValidation on FileLink {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => FileLinkSchema.validate(toJson());
}

/// Validator for [UploadIntent] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UploadIntentSchema {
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
    if (json.containsKey('file')) {
      final value23 = json['file'];
      StoredFileViewSchema.check(
        value23,
        joinPath(path, 'file'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'file'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('upload')) {
      final value24 = json['upload'];
      FileLinkSchema.check(
        value24,
        joinPath(path, 'upload'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    }
    if (json.containsKey('parts')) {
      final value25 = json['parts'];
      if (value25 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'parts'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value25.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'parts'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value25.length > 320) {
          addFieldError(
            errors,
            joinPath(path, 'parts'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i26 = 0; i26 < value25.length; i26++) {
          final item27 = value25[i26];
          FileLinkSchema.check(
            item27,
            joinPath(joinPath(path, 'parts'), '$i26'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    }
  }
}

/// Validation of [UploadIntent] against its contract.
extension UploadIntentValidation on UploadIntent {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UploadIntentSchema.validate(toJson());
}

/// Validator for [FileRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FileRequestSchema {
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
    if (json.containsKey('fileId')) {
      final value28 = json['fileId'];
      if (value28 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value28)) {
          addFieldError(
            errors,
            joinPath(path, 'fileId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'fileId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'fileId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [FileRequest] against its contract.
extension FileRequestValidation on FileRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => FileRequestSchema.validate(toJson());
}

/// Validator for [FileReadyPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FileReadyPayloadSchema {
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
      final value29 = json['tenantId'];
      if (value29 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value29)) {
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
    if (json.containsKey('fileId')) {
      final value30 = json['fileId'];
      if (value30 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value30)) {
          addFieldError(
            errors,
            joinPath(path, 'fileId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'fileId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('contentType')) {
      final value31 = json['contentType'];
      if (value31 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'contentType'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value31.length > 255) {
          addFieldError(
            errors,
            joinPath(path, 'contentType'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'contentType'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('size')) {
      final value32 = json['size'];
      if (value32 is! num ||
          !value32.isFinite ||
          value32 != value32.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'size'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value32 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'size'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value32 > 5368709120) {
          addFieldError(
            errors,
            joinPath(path, 'size'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'size'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdBy')) {
      final value33 = json['createdBy'];
      UserRefSchema.check(
        value33,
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
    if (json.containsKey('readyAt')) {
      final value34 = json['readyAt'];
      if (value34 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'readyAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value34)) {
          addFieldError(
            errors,
            joinPath(path, 'readyAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'readyAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [FileReadyPayload] against its contract.
extension FileReadyPayloadValidation on FileReadyPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => FileReadyPayloadSchema.validate(toJson());
}

/// Validator for [FileDeletedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FileDeletedPayloadSchema {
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
      final value35 = json['tenantId'];
      if (value35 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value35)) {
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
    if (json.containsKey('fileId')) {
      final value36 = json['fileId'];
      if (value36 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value36)) {
          addFieldError(
            errors,
            joinPath(path, 'fileId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'fileId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('deletedAt')) {
      final value37 = json['deletedAt'];
      if (value37 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deletedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value37)) {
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

/// Validation of [FileDeletedPayload] against its contract.
extension FileDeletedPayloadValidation on FileDeletedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => FileDeletedPayloadSchema.validate(toJson());
}

/// Validator for [EraseFilesUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EraseFilesUserInputSchema {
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
      final value38 = json['user'];
      UserRefSchema.check(
        value38,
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

/// Validation of [EraseFilesUserInput] against its contract.
extension EraseFilesUserInputValidation on EraseFilesUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EraseFilesUserInputSchema.validate(toJson());
}

/// Validator for [EraseFilesUserResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EraseFilesUserResultSchema {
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
      final value39 = json['userId'];
      if (value39 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value39)) {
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
      final value40 = json['erasedAt'];
      if (value40 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'erasedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value40)) {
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

/// Validation of [EraseFilesUserResult] against its contract.
extension EraseFilesUserResultValidation on EraseFilesUserResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EraseFilesUserResultSchema.validate(toJson());
}

/// Validator for [RestoreFilesUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RestoreFilesUserInputSchema {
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
      final value41 = json['user'];
      UserRefSchema.check(
        value41,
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

/// Validation of [RestoreFilesUserInput] against its contract.
extension RestoreFilesUserInputValidation on RestoreFilesUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RestoreFilesUserInputSchema.validate(toJson());
}

/// Validator for [RestoreFilesUserResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RestoreFilesUserResultSchema {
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
      final value42 = json['userId'];
      if (value42 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value42)) {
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
      final value43 = json['restored'];
      if (value43 is! bool) {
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

/// Validation of [RestoreFilesUserResult] against its contract.
extension RestoreFilesUserResultValidation on RestoreFilesUserResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RestoreFilesUserResultSchema.validate(toJson());
}
