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
final _pattern6 = RegExp(
  '^\$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?\$',
);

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
            'scanning',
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
    if (json.containsKey('rejection')) {
      final value10 = json['rejection'];
      if (value10 is! String ||
          !const <String>{'mismatch', 'malware'}.contains(value10)) {
        addFieldError(
          errors,
          joinPath(path, 'rejection'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    }
    if (json.containsKey('lockedUntil')) {
      final value11 = json['lockedUntil'];
      if (value11 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'lockedUntil'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value11)) {
          addFieldError(
            errors,
            joinPath(path, 'lockedUntil'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('recordClass')) {
      final value12 = json['recordClass'];
      if (value12 is! String ||
          !const <String>{
            'accounting_book',
            'accounting_support',
            'tax_record',
            'agreement_evidence',
          }.contains(value12)) {
        addFieldError(
          errors,
          joinPath(path, 'recordClass'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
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
      final value13 = json['fileName'];
      if (value13 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value13.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'fileName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value13.length > 255) {
          addFieldError(
            errors,
            joinPath(path, 'fileName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern1.hasMatch(value13)) {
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
      final value14 = json['contentType'];
      if (value14 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'contentType'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value14.length > 255) {
          addFieldError(
            errors,
            joinPath(path, 'contentType'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern2.hasMatch(value14)) {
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
      final value15 = json['size'];
      if (value15 is! num ||
          !value15.isFinite ||
          value15 != value15.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'size'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value15 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'size'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value15 > 5368709120) {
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
      final value16 = json['sha256'];
      if (value16 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value16)) {
          addFieldError(
            errors,
            joinPath(path, 'sha256'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('retentionDays')) {
      final value17 = json['retentionDays'];
      if (value17 is! num ||
          !value17.isFinite ||
          value17 != value17.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'retentionDays'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value17 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'retentionDays'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value17 > 3650) {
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
      final value18 = json['name'];
      if (value18 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value18.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value18.length > 64) {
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
      final value19 = json['value'];
      if (value19 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'value'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value19.length > 255) {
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
      final value20 = json['url'];
      if (value20 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'url'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value20.length > 8192) {
          addFieldError(
            errors,
            joinPath(path, 'url'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern5.hasMatch(value20)) {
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
      final value21 = json['method'];
      if (value21 is! String ||
          !const <String>{'GET', 'PUT'}.contains(value21)) {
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
      final value22 = json['headers'];
      if (value22 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'headers'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value22.length > 8) {
          addFieldError(
            errors,
            joinPath(path, 'headers'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i23 = 0; i23 < value22.length; i23++) {
          final item24 = value22[i23];
          FileLinkHeaderSchema.check(
            item24,
            joinPath(joinPath(path, 'headers'), '$i23'),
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
      final value25 = json['expiresAt'];
      if (value25 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value25)) {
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
      final value26 = json['file'];
      StoredFileViewSchema.check(
        value26,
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
      final value27 = json['upload'];
      FileLinkSchema.check(
        value27,
        joinPath(path, 'upload'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    }
    if (json.containsKey('parts')) {
      final value28 = json['parts'];
      if (value28 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'parts'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value28.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'parts'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value28.length > 320) {
          addFieldError(
            errors,
            joinPath(path, 'parts'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i29 = 0; i29 < value28.length; i29++) {
          final item30 = value28[i29];
          FileLinkSchema.check(
            item30,
            joinPath(joinPath(path, 'parts'), '$i29'),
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
      final value31 = json['fileId'];
      if (value31 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value31)) {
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
      final value32 = json['tenantId'];
      if (value32 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value32)) {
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
      final value33 = json['fileId'];
      if (value33 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value33)) {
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
      final value34 = json['contentType'];
      if (value34 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'contentType'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value34.length > 255) {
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
      final value35 = json['size'];
      if (value35 is! num ||
          !value35.isFinite ||
          value35 != value35.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'size'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value35 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'size'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value35 > 5368709120) {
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
      final value36 = json['createdBy'];
      UserRefSchema.check(
        value36,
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
      final value37 = json['readyAt'];
      if (value37 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'readyAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value37)) {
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
      final value38 = json['tenantId'];
      if (value38 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value38)) {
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
      final value39 = json['fileId'];
      if (value39 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value39)) {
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
      final value40 = json['deletedAt'];
      if (value40 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deletedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value40)) {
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

/// Validator for [StorageObjectCreatedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class StorageObjectCreatedPayloadSchema {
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
    if (json.containsKey('key')) {
      final value41 = json['key'];
      if (value41 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value41.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value41.length > 1024) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'key'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('size')) {
      final value42 = json['size'];
      if (value42 is! num ||
          !value42.isFinite ||
          value42 != value42.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'size'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value42 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'size'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value42 > 5368709120) {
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
  }
}

/// Validation of [StorageObjectCreatedPayload] against its contract.
extension StorageObjectCreatedPayloadValidation on StorageObjectCreatedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      StorageObjectCreatedPayloadSchema.validate(toJson());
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
      final value43 = json['user'];
      UserRefSchema.check(
        value43,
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
      final value44 = json['userId'];
      if (value44 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value44)) {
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
      final value45 = json['erasedAt'];
      if (value45 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'erasedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value45)) {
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
      final value46 = json['user'];
      UserRefSchema.check(
        value46,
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
      final value47 = json['userId'];
      if (value47 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value47)) {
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
      final value48 = json['restored'];
      if (value48 is! bool) {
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

/// Validator for [StoreDocumentInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class StoreDocumentInputSchema {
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
      final value49 = json['tenantId'];
      if (value49 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value49)) {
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
    if (json.containsKey('createdBy')) {
      final value50 = json['createdBy'];
      UserRefSchema.check(
        value50,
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
    if (json.containsKey('fileName')) {
      final value51 = json['fileName'];
      if (value51 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value51.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'fileName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value51.length > 255) {
          addFieldError(
            errors,
            joinPath(path, 'fileName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern1.hasMatch(value51)) {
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
      final value52 = json['contentType'];
      if (value52 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'contentType'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value52.length > 255) {
          addFieldError(
            errors,
            joinPath(path, 'contentType'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern2.hasMatch(value52)) {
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
    if (json.containsKey('contentBase64')) {
      final value53 = json['contentBase64'];
      if (value53 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'contentBase64'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value53.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'contentBase64'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value53.length > 174764) {
          addFieldError(
            errors,
            joinPath(path, 'contentBase64'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern6.hasMatch(value53)) {
          addFieldError(
            errors,
            joinPath(path, 'contentBase64'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'contentBase64'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('lockDays')) {
      final value54 = json['lockDays'];
      if (value54 is! num ||
          !value54.isFinite ||
          value54 != value54.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'lockDays'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value54 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'lockDays'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value54 > 3650) {
          addFieldError(
            errors,
            joinPath(path, 'lockDays'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    if (json.containsKey('recordClass')) {
      final value55 = json['recordClass'];
      if (value55 is! String ||
          !const <String>{
            'accounting_book',
            'accounting_support',
            'tax_record',
            'agreement_evidence',
          }.contains(value55)) {
        addFieldError(
          errors,
          joinPath(path, 'recordClass'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenantId',
        'createdBy',
        'fileName',
        'contentType',
        'contentBase64',
        'lockDays',
        'recordClass',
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

/// Validation of [StoreDocumentInput] against its contract.
extension StoreDocumentInputValidation on StoreDocumentInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => StoreDocumentInputSchema.validate(toJson());
}
