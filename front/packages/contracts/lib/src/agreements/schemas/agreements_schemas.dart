// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../agreements/types/agreements_types.dart';
import '../../core/core.dart';
import '../../identity/schemas/identity_schemas.dart';
import '../../platform/enums/platform_enums.dart';

final _pattern0 = RegExp('^[a-z][a-z0-9-]*\$');
final _pattern1 = RegExp(
  '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\$',
);
final _pattern2 = RegExp('^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=\$');
final _pattern3 = RegExp('^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*\$');
final _pattern4 = RegExp(
  '^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z))\$',
);
final _pattern5 = RegExp('^[0-9]{6}\$');

/// Validator for [Audience] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AudienceSchema {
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
    if (json.containsKey('kind')) {
      final value0 = json['kind'];
      if (value0 is! String ||
          !const <String>{
            'everyone',
            'tenant',
            'role',
            'region',
          }.contains(value0)) {
        addFieldError(
          errors,
          joinPath(path, 'kind'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'kind'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('value')) {
      final value1 = json['value'];
      if (value1 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'value'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value1.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'value'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value1.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'value'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'kind', 'value'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [Audience] against its contract.
extension AudienceValidation on Audience {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AudienceSchema.validate(toJson());
}

/// Validator for [AgreementDefinition] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AgreementDefinitionSchema {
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
      final value2 = json['key'];
      if (value2 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value2.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value2.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern0.hasMatch(value2)) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationInvalidFormat.code,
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
    if (json.containsKey('type')) {
      final value3 = json['type'];
      if (value3 is! String ||
          !const <String>{
            'terms_of_service',
            'privacy_policy',
            'data_processing_consent',
            'marketing_consent',
            'feature_terms',
            'contract',
          }.contains(value3)) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('subject')) {
      final value4 = json['subject'];
      if (value4 is! String ||
          !const <String>{'user', 'tenant'}.contains(value4)) {
        addFieldError(
          errors,
          joinPath(path, 'subject'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'subject'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('requirement')) {
      final value5 = json['requirement'];
      if (value5 is! String ||
          !const <String>{'blocking', 'optional'}.contains(value5)) {
        addFieldError(
          errors,
          joinPath(path, 'requirement'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'requirement'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('revocable')) {
      final value6 = json['revocable'];
      if (value6 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'revocable'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'revocable'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('title')) {
      final value7 = json['title'];
      if (value7 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value7.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value7.length > 200) {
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
    if (json.containsKey('method')) {
      final value8 = json['method'];
      if (value8 is! String ||
          !const <String>{
            'click',
            'code',
            'device_signature',
          }.contains(value8)) {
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
    for (final key in json.keys) {
      if (!const <String>{
        'key',
        'type',
        'subject',
        'requirement',
        'revocable',
        'title',
        'method',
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

/// Validation of [AgreementDefinition] against its contract.
extension AgreementDefinitionValidation on AgreementDefinition {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AgreementDefinitionSchema.validate(toJson());
}

/// Validator for [AgreementVersionInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AgreementVersionInputSchema {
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
      final value9 = json['fileId'];
      if (value9 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value9)) {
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
    if (json.containsKey('sha256')) {
      final value10 = json['sha256'];
      if (value10 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value10)) {
          addFieldError(
            errors,
            joinPath(path, 'sha256'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sha256'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('language')) {
      final value11 = json['language'];
      if (value11 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'language'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value11.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'language'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value11)) {
          addFieldError(
            errors,
            joinPath(path, 'language'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'language'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('effectiveAt')) {
      final value12 = json['effectiveAt'];
      if (value12 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'effectiveAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value12)) {
          addFieldError(
            errors,
            joinPath(path, 'effectiveAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'effectiveAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('change')) {
      final value13 = json['change'];
      if (value13 is! String ||
          !const <String>{'major', 'minor'}.contains(value13)) {
        addFieldError(
          errors,
          joinPath(path, 'change'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'change'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('graceDays')) {
      final value14 = json['graceDays'];
      if (value14 is! num ||
          !value14.isFinite ||
          value14 != value14.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'graceDays'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value14 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'graceDays'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value14 > 365) {
          addFieldError(
            errors,
            joinPath(path, 'graceDays'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'graceDays'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('audiences')) {
      final value15 = json['audiences'];
      if (value15 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'audiences'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value15.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'audiences'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value15.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'audiences'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i16 = 0; i16 < value15.length; i16++) {
          final item17 = value15[i16];
          AudienceSchema.check(
            item17,
            joinPath(joinPath(path, 'audiences'), '$i16'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'audiences'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'fileId',
        'sha256',
        'language',
        'effectiveAt',
        'change',
        'graceDays',
        'audiences',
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

/// Validation of [AgreementVersionInput] against its contract.
extension AgreementVersionInputValidation on AgreementVersionInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AgreementVersionInputSchema.validate(toJson());
}

/// Validator for [PublishAgreementVersionInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PublishAgreementVersionInputSchema {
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
    if (json.containsKey('agreement')) {
      final value18 = json['agreement'];
      AgreementDefinitionSchema.check(
        value18,
        joinPath(path, 'agreement'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'agreement'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value19 = json['version'];
      AgreementVersionInputSchema.check(
        value19,
        joinPath(path, 'version'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'version'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'agreement', 'version'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [PublishAgreementVersionInput] against its contract.
extension PublishAgreementVersionInputValidation
    on PublishAgreementVersionInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      PublishAgreementVersionInputSchema.validate(toJson());
}

/// Validator for [AgreementVersionView] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AgreementVersionViewSchema {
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
      final value20 = json['fileId'];
      if (value20 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value20)) {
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
    if (json.containsKey('sha256')) {
      final value21 = json['sha256'];
      if (value21 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value21)) {
          addFieldError(
            errors,
            joinPath(path, 'sha256'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sha256'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('language')) {
      final value22 = json['language'];
      if (value22 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'language'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value22.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'language'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value22)) {
          addFieldError(
            errors,
            joinPath(path, 'language'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'language'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('effectiveAt')) {
      final value23 = json['effectiveAt'];
      if (value23 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'effectiveAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value23)) {
          addFieldError(
            errors,
            joinPath(path, 'effectiveAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'effectiveAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('change')) {
      final value24 = json['change'];
      if (value24 is! String ||
          !const <String>{'major', 'minor'}.contains(value24)) {
        addFieldError(
          errors,
          joinPath(path, 'change'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'change'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('graceDays')) {
      final value25 = json['graceDays'];
      if (value25 is! num ||
          !value25.isFinite ||
          value25 != value25.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'graceDays'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value25 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'graceDays'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value25 > 365) {
          addFieldError(
            errors,
            joinPath(path, 'graceDays'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'graceDays'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('audiences')) {
      final value26 = json['audiences'];
      if (value26 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'audiences'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value26.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'audiences'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value26.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'audiences'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i27 = 0; i27 < value26.length; i27++) {
          final item28 = value26[i27];
          AudienceSchema.check(
            item28,
            joinPath(joinPath(path, 'audiences'), '$i27'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'audiences'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('versionId')) {
      final value29 = json['versionId'];
      if (value29 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value29)) {
          addFieldError(
            errors,
            joinPath(path, 'versionId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'versionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('agreementId')) {
      final value30 = json['agreementId'];
      if (value30 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value30)) {
          addFieldError(
            errors,
            joinPath(path, 'agreementId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'agreementId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value31 = json['version'];
      if (value31 is! num ||
          !value31.isFinite ||
          value31 != value31.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value31 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value31 > 9007199254740991) {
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
    if (json.containsKey('publishedAt')) {
      final value32 = json['publishedAt'];
      if (value32 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'publishedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value32)) {
          addFieldError(
            errors,
            joinPath(path, 'publishedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'publishedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [AgreementVersionView] against its contract.
extension AgreementVersionViewValidation on AgreementVersionView {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AgreementVersionViewSchema.validate(toJson());
}

/// Validator for [AgreementView] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AgreementViewSchema {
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
      final value33 = json['key'];
      if (value33 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value33.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value33.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern0.hasMatch(value33)) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationInvalidFormat.code,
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
    if (json.containsKey('type')) {
      final value34 = json['type'];
      if (value34 is! String ||
          !const <String>{
            'terms_of_service',
            'privacy_policy',
            'data_processing_consent',
            'marketing_consent',
            'feature_terms',
            'contract',
          }.contains(value34)) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('subject')) {
      final value35 = json['subject'];
      if (value35 is! String ||
          !const <String>{'user', 'tenant'}.contains(value35)) {
        addFieldError(
          errors,
          joinPath(path, 'subject'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'subject'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('requirement')) {
      final value36 = json['requirement'];
      if (value36 is! String ||
          !const <String>{'blocking', 'optional'}.contains(value36)) {
        addFieldError(
          errors,
          joinPath(path, 'requirement'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'requirement'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('revocable')) {
      final value37 = json['revocable'];
      if (value37 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'revocable'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'revocable'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('title')) {
      final value38 = json['title'];
      if (value38 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value38.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value38.length > 200) {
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
    if (json.containsKey('method')) {
      final value39 = json['method'];
      if (value39 is! String ||
          !const <String>{
            'click',
            'code',
            'device_signature',
          }.contains(value39)) {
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
    if (json.containsKey('agreementId')) {
      final value40 = json['agreementId'];
      if (value40 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value40)) {
          addFieldError(
            errors,
            joinPath(path, 'agreementId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'agreementId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('versions')) {
      final value41 = json['versions'];
      if (value41 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'versions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i42 = 0; i42 < value41.length; i42++) {
          final item43 = value41[i42];
          AgreementVersionViewSchema.check(
            item43,
            joinPath(joinPath(path, 'versions'), '$i42'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'versions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [AgreementView] against its contract.
extension AgreementViewValidation on AgreementView {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AgreementViewSchema.validate(toJson());
}

/// Validator for [AgreementList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AgreementListSchema {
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
      final value44 = json['items'];
      if (value44 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i45 = 0; i45 < value44.length; i45++) {
          final item46 = value44[i45];
          AgreementViewSchema.check(
            item46,
            joinPath(joinPath(path, 'items'), '$i45'),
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
  }
}

/// Validation of [AgreementList] against its contract.
extension AgreementListValidation on AgreementList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AgreementListSchema.validate(toJson());
}

/// Validator for [PendingAgreement] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PendingAgreementSchema {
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
    if (json.containsKey('agreementId')) {
      final value47 = json['agreementId'];
      if (value47 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value47)) {
          addFieldError(
            errors,
            joinPath(path, 'agreementId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'agreementId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('key')) {
      final value48 = json['key'];
      if (value48 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value48.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value48.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern0.hasMatch(value48)) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationInvalidFormat.code,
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
    if (json.containsKey('type')) {
      final value49 = json['type'];
      if (value49 is! String ||
          !const <String>{
            'terms_of_service',
            'privacy_policy',
            'data_processing_consent',
            'marketing_consent',
            'feature_terms',
            'contract',
          }.contains(value49)) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('subject')) {
      final value50 = json['subject'];
      if (value50 is! String ||
          !const <String>{'user', 'tenant'}.contains(value50)) {
        addFieldError(
          errors,
          joinPath(path, 'subject'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'subject'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('requirement')) {
      final value51 = json['requirement'];
      if (value51 is! String ||
          !const <String>{'blocking', 'optional'}.contains(value51)) {
        addFieldError(
          errors,
          joinPath(path, 'requirement'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'requirement'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('revocable')) {
      final value52 = json['revocable'];
      if (value52 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'revocable'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'revocable'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('title')) {
      final value53 = json['title'];
      if (value53 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value53.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value53.length > 200) {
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
    if (json.containsKey('versionId')) {
      final value54 = json['versionId'];
      if (value54 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value54)) {
          addFieldError(
            errors,
            joinPath(path, 'versionId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'versionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value55 = json['version'];
      if (value55 is! num ||
          !value55.isFinite ||
          value55 != value55.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value55 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value55 > 9007199254740991) {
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
    if (json.containsKey('fileId')) {
      final value56 = json['fileId'];
      if (value56 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value56)) {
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
    if (json.containsKey('sha256')) {
      final value57 = json['sha256'];
      if (value57 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value57)) {
          addFieldError(
            errors,
            joinPath(path, 'sha256'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sha256'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('language')) {
      final value58 = json['language'];
      if (value58 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'language'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value58.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'language'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value58)) {
          addFieldError(
            errors,
            joinPath(path, 'language'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'language'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('method')) {
      final value59 = json['method'];
      if (value59 is! String ||
          !const <String>{
            'click',
            'code',
            'device_signature',
          }.contains(value59)) {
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
    if (json.containsKey('blocking')) {
      final value60 = json['blocking'];
      if (value60 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'blocking'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'blocking'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('dueAt')) {
      final value61 = json['dueAt'];
      if (value61 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'dueAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value61)) {
          addFieldError(
            errors,
            joinPath(path, 'dueAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
  }
}

/// Validation of [PendingAgreement] against its contract.
extension PendingAgreementValidation on PendingAgreement {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PendingAgreementSchema.validate(toJson());
}

/// Validator for [PendingAgreements] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PendingAgreementsSchema {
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
      final value62 = json['items'];
      if (value62 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i63 = 0; i63 < value62.length; i63++) {
          final item64 = value62[i63];
          PendingAgreementSchema.check(
            item64,
            joinPath(joinPath(path, 'items'), '$i63'),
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
  }
}

/// Validation of [PendingAgreements] against its contract.
extension PendingAgreementsValidation on PendingAgreements {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PendingAgreementsSchema.validate(toJson());
}

/// Validator for [CheckPendingInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CheckPendingInputSchema {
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
      final value65 = json['tenantId'];
      if (value65 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value65)) {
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
    if (json.containsKey('userId')) {
      final value66 = json['userId'];
      if (value66 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value66)) {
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
    if (json.containsKey('homeTenantId')) {
      final value67 = json['homeTenantId'];
      if (value67 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'homeTenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value67)) {
          addFieldError(
            errors,
            joinPath(path, 'homeTenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'homeTenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('roles')) {
      final value68 = json['roles'];
      if (value68 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'roles'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i69 = 0; i69 < value68.length; i69++) {
          final item70 = value68[i69];
          if (item70 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'roles'), '$i69'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item70.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roles'), '$i69'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item70.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roles'), '$i69'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'roles'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('region')) {
      final value71 = json['region'];
      if (value71 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value71.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value71.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'region'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('types')) {
      final value72 = json['types'];
      if (value72 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'types'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i73 = 0; i73 < value72.length; i73++) {
          final item74 = value72[i73];
          if (item74 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'terms_of_service',
                    'privacy_policy',
                    'data_processing_consent',
                    'marketing_consent',
                    'feature_terms',
                    'contract',
                  }.contains(item74))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'types'), '$i73'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenantId',
        'userId',
        'homeTenantId',
        'roles',
        'region',
        'types',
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

/// Validation of [CheckPendingInput] against its contract.
extension CheckPendingInputValidation on CheckPendingInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CheckPendingInputSchema.validate(toJson());
}

/// Validator for [AcceptAgreementRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AcceptAgreementRequestSchema {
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
    if (json.containsKey('versionId')) {
      final value75 = json['versionId'];
      if (value75 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value75)) {
          addFieldError(
            errors,
            joinPath(path, 'versionId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'versionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sha256')) {
      final value76 = json['sha256'];
      if (value76 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value76)) {
          addFieldError(
            errors,
            joinPath(path, 'sha256'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sha256'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('code')) {
      final value77 = json['code'];
      AcceptanceCodeProofSchema.check(
        value77,
        joinPath(path, 'code'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    }
    if (json.containsKey('device')) {
      final value78 = json['device'];
      DeviceSignatureFieldsSchema.check(
        value78,
        joinPath(path, 'device'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'versionId',
        'sha256',
        'code',
        'device',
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

/// Validation of [AcceptAgreementRequest] against its contract.
extension AcceptAgreementRequestValidation on AcceptAgreementRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      AcceptAgreementRequestSchema.validate(toJson());
}

/// Validator for [AcceptanceCodeProof] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AcceptanceCodeProofSchema {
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
    if (json.containsKey('codeId')) {
      final value79 = json['codeId'];
      if (value79 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'codeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value79)) {
          addFieldError(
            errors,
            joinPath(path, 'codeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'codeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('code')) {
      final value80 = json['code'];
      if (value80 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'code'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern5.hasMatch(value80)) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'code'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'codeId', 'code'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [AcceptanceCodeProof] against its contract.
extension AcceptanceCodeProofValidation on AcceptanceCodeProof {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AcceptanceCodeProofSchema.validate(toJson());
}

/// Validator for [IssueAcceptanceCodeRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class IssueAcceptanceCodeRequestSchema {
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
    if (json.containsKey('versionId')) {
      final value81 = json['versionId'];
      if (value81 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value81)) {
          addFieldError(
            errors,
            joinPath(path, 'versionId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'versionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'versionId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [IssueAcceptanceCodeRequest] against its contract.
extension IssueAcceptanceCodeRequestValidation on IssueAcceptanceCodeRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      IssueAcceptanceCodeRequestSchema.validate(toJson());
}

/// Validator for [AcceptanceCodeView] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AcceptanceCodeViewSchema {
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
    if (json.containsKey('codeId')) {
      final value82 = json['codeId'];
      if (value82 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'codeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value82)) {
          addFieldError(
            errors,
            joinPath(path, 'codeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'codeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('expiresAt')) {
      final value83 = json['expiresAt'];
      if (value83 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value83)) {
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

/// Validation of [AcceptanceCodeView] against its contract.
extension AcceptanceCodeViewValidation on AcceptanceCodeView {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AcceptanceCodeViewSchema.validate(toJson());
}

/// Validator for [RevokeAgreementRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RevokeAgreementRequestSchema {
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
    if (json.containsKey('agreementId')) {
      final value84 = json['agreementId'];
      if (value84 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value84)) {
          addFieldError(
            errors,
            joinPath(path, 'agreementId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'agreementId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'agreementId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RevokeAgreementRequest] against its contract.
extension RevokeAgreementRequestValidation on RevokeAgreementRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RevokeAgreementRequestSchema.validate(toJson());
}

/// Validator for [AcceptanceView] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AcceptanceViewSchema {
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
    if (json.containsKey('acceptanceId')) {
      final value85 = json['acceptanceId'];
      if (value85 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptanceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value85)) {
          addFieldError(
            errors,
            joinPath(path, 'acceptanceId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'acceptanceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('agreementId')) {
      final value86 = json['agreementId'];
      if (value86 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value86)) {
          addFieldError(
            errors,
            joinPath(path, 'agreementId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'agreementId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('key')) {
      final value87 = json['key'];
      if (value87 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value87.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value87.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern0.hasMatch(value87)) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationInvalidFormat.code,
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
    if (json.containsKey('title')) {
      final value88 = json['title'];
      if (value88 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value88.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value88.length > 200) {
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
    if (json.containsKey('revocable')) {
      final value89 = json['revocable'];
      if (value89 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'revocable'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'revocable'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('versionId')) {
      final value90 = json['versionId'];
      if (value90 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value90)) {
          addFieldError(
            errors,
            joinPath(path, 'versionId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'versionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value91 = json['version'];
      if (value91 is! num ||
          !value91.isFinite ||
          value91 != value91.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value91 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value91 > 9007199254740991) {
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
    if (json.containsKey('subject')) {
      final value92 = json['subject'];
      if (value92 is! String ||
          !const <String>{'user', 'tenant'}.contains(value92)) {
        addFieldError(
          errors,
          joinPath(path, 'subject'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'subject'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('acceptedBy')) {
      final value93 = json['acceptedBy'];
      if (value93 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptedBy'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value93)) {
          addFieldError(
            errors,
            joinPath(path, 'acceptedBy'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'acceptedBy'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('method')) {
      final value94 = json['method'];
      if (value94 is! String ||
          !const <String>{
            'click',
            'code',
            'device_signature',
          }.contains(value94)) {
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
    if (json.containsKey('acceptedAt')) {
      final value95 = json['acceptedAt'];
      if (value95 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value95)) {
          addFieldError(
            errors,
            joinPath(path, 'acceptedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'acceptedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('revokedAt')) {
      final value96 = json['revokedAt'];
      if (value96 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'revokedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value96)) {
          addFieldError(
            errors,
            joinPath(path, 'revokedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('evidenceFileId')) {
      final value97 = json['evidenceFileId'];
      if (value97 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'evidenceFileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value97)) {
          addFieldError(
            errors,
            joinPath(path, 'evidenceFileId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
  }
}

/// Validation of [AcceptanceView] against its contract.
extension AcceptanceViewValidation on AcceptanceView {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AcceptanceViewSchema.validate(toJson());
}

/// Validator for [AcceptanceList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AcceptanceListSchema {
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
      final value98 = json['items'];
      if (value98 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i99 = 0; i99 < value98.length; i99++) {
          final item100 = value98[i99];
          AcceptanceViewSchema.check(
            item100,
            joinPath(joinPath(path, 'items'), '$i99'),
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
  }
}

/// Validation of [AcceptanceList] against its contract.
extension AcceptanceListValidation on AcceptanceList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AcceptanceListSchema.validate(toJson());
}

/// Validator for [AgreementAcceptedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AgreementAcceptedPayloadSchema {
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
      final value101 = json['tenantId'];
      if (value101 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value101)) {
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
    if (json.containsKey('userId')) {
      final value102 = json['userId'];
      if (value102 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value102)) {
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
    if (json.containsKey('subject')) {
      final value103 = json['subject'];
      if (value103 is! String ||
          !const <String>{'user', 'tenant'}.contains(value103)) {
        addFieldError(
          errors,
          joinPath(path, 'subject'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'subject'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('agreementId')) {
      final value104 = json['agreementId'];
      if (value104 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value104)) {
          addFieldError(
            errors,
            joinPath(path, 'agreementId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'agreementId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('key')) {
      final value105 = json['key'];
      if (value105 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value105.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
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
    if (json.containsKey('type')) {
      final value106 = json['type'];
      if (value106 is! String ||
          !const <String>{
            'terms_of_service',
            'privacy_policy',
            'data_processing_consent',
            'marketing_consent',
            'feature_terms',
            'contract',
          }.contains(value106)) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('acceptanceId')) {
      final value107 = json['acceptanceId'];
      if (value107 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptanceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value107)) {
          addFieldError(
            errors,
            joinPath(path, 'acceptanceId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'acceptanceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('versionId')) {
      final value108 = json['versionId'];
      if (value108 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value108)) {
          addFieldError(
            errors,
            joinPath(path, 'versionId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'versionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value109 = json['version'];
      if (value109 is! num ||
          !value109.isFinite ||
          value109 != value109.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value109 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value109 > 9007199254740991) {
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
    if (json.containsKey('acceptedAt')) {
      final value110 = json['acceptedAt'];
      if (value110 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value110)) {
          addFieldError(
            errors,
            joinPath(path, 'acceptedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'acceptedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [AgreementAcceptedPayload] against its contract.
extension AgreementAcceptedPayloadValidation on AgreementAcceptedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      AgreementAcceptedPayloadSchema.validate(toJson());
}

/// Validator for [AgreementRevokedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AgreementRevokedPayloadSchema {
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
      final value111 = json['tenantId'];
      if (value111 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value111)) {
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
    if (json.containsKey('userId')) {
      final value112 = json['userId'];
      if (value112 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value112)) {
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
    if (json.containsKey('subject')) {
      final value113 = json['subject'];
      if (value113 is! String ||
          !const <String>{'user', 'tenant'}.contains(value113)) {
        addFieldError(
          errors,
          joinPath(path, 'subject'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'subject'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('agreementId')) {
      final value114 = json['agreementId'];
      if (value114 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value114)) {
          addFieldError(
            errors,
            joinPath(path, 'agreementId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'agreementId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('key')) {
      final value115 = json['key'];
      if (value115 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value115.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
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
    if (json.containsKey('type')) {
      final value116 = json['type'];
      if (value116 is! String ||
          !const <String>{
            'terms_of_service',
            'privacy_policy',
            'data_processing_consent',
            'marketing_consent',
            'feature_terms',
            'contract',
          }.contains(value116)) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('acceptanceId')) {
      final value117 = json['acceptanceId'];
      if (value117 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptanceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value117)) {
          addFieldError(
            errors,
            joinPath(path, 'acceptanceId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'acceptanceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('revokedAt')) {
      final value118 = json['revokedAt'];
      if (value118 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'revokedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value118)) {
          addFieldError(
            errors,
            joinPath(path, 'revokedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'revokedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [AgreementRevokedPayload] against its contract.
extension AgreementRevokedPayloadValidation on AgreementRevokedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      AgreementRevokedPayloadSchema.validate(toJson());
}
