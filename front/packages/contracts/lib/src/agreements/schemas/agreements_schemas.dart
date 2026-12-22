// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../agreements/types/agreements_types.dart';
import '../../core/core.dart';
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
    for (final key in json.keys) {
      if (!const <String>{
        'key',
        'type',
        'subject',
        'requirement',
        'revocable',
        'title',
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
      final value8 = json['fileId'];
      if (value8 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value8)) {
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
      final value9 = json['sha256'];
      if (value9 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value9)) {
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
      final value10 = json['language'];
      if (value10 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'language'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value10.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'language'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value10)) {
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
      final value11 = json['effectiveAt'];
      if (value11 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'effectiveAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value11)) {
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
      final value12 = json['change'];
      if (value12 is! String ||
          !const <String>{'major', 'minor'}.contains(value12)) {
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
      final value13 = json['graceDays'];
      if (value13 is! num ||
          !value13.isFinite ||
          value13 != value13.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'graceDays'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value13 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'graceDays'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value13 > 365) {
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
      final value14 = json['audiences'];
      if (value14 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'audiences'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value14.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'audiences'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value14.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'audiences'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i15 = 0; i15 < value14.length; i15++) {
          final item16 = value14[i15];
          AudienceSchema.check(
            item16,
            joinPath(joinPath(path, 'audiences'), '$i15'),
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
      final value17 = json['agreement'];
      AgreementDefinitionSchema.check(
        value17,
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
      final value18 = json['version'];
      AgreementVersionInputSchema.check(
        value18,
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
      final value19 = json['fileId'];
      if (value19 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value19)) {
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
      final value20 = json['sha256'];
      if (value20 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value20)) {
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
      final value21 = json['language'];
      if (value21 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'language'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value21.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'language'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value21)) {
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
      final value22 = json['effectiveAt'];
      if (value22 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'effectiveAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value22)) {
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
      final value23 = json['change'];
      if (value23 is! String ||
          !const <String>{'major', 'minor'}.contains(value23)) {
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
      final value24 = json['graceDays'];
      if (value24 is! num ||
          !value24.isFinite ||
          value24 != value24.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'graceDays'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value24 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'graceDays'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value24 > 365) {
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
      final value25 = json['audiences'];
      if (value25 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'audiences'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value25.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'audiences'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value25.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'audiences'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i26 = 0; i26 < value25.length; i26++) {
          final item27 = value25[i26];
          AudienceSchema.check(
            item27,
            joinPath(joinPath(path, 'audiences'), '$i26'),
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
      final value28 = json['versionId'];
      if (value28 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value28)) {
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
      final value29 = json['agreementId'];
      if (value29 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value29)) {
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
      final value30 = json['version'];
      if (value30 is! num ||
          !value30.isFinite ||
          value30 != value30.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value30 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value30 > 9007199254740991) {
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
      final value31 = json['publishedAt'];
      if (value31 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'publishedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value31)) {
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
      final value32 = json['key'];
      if (value32 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value32.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value32.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern0.hasMatch(value32)) {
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
      final value33 = json['type'];
      if (value33 is! String ||
          !const <String>{
            'terms_of_service',
            'privacy_policy',
            'data_processing_consent',
            'marketing_consent',
            'feature_terms',
            'contract',
          }.contains(value33)) {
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
      final value34 = json['subject'];
      if (value34 is! String ||
          !const <String>{'user', 'tenant'}.contains(value34)) {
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
      final value35 = json['requirement'];
      if (value35 is! String ||
          !const <String>{'blocking', 'optional'}.contains(value35)) {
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
      final value36 = json['revocable'];
      if (value36 is! bool) {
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
      final value37 = json['title'];
      if (value37 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value37.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value37.length > 200) {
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
    if (json.containsKey('agreementId')) {
      final value38 = json['agreementId'];
      if (value38 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value38)) {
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
      final value39 = json['versions'];
      if (value39 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'versions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i40 = 0; i40 < value39.length; i40++) {
          final item41 = value39[i40];
          AgreementVersionViewSchema.check(
            item41,
            joinPath(joinPath(path, 'versions'), '$i40'),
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
      final value42 = json['items'];
      if (value42 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i43 = 0; i43 < value42.length; i43++) {
          final item44 = value42[i43];
          AgreementViewSchema.check(
            item44,
            joinPath(joinPath(path, 'items'), '$i43'),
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
      final value45 = json['agreementId'];
      if (value45 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value45)) {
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
      final value46 = json['key'];
      if (value46 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value46.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value46.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern0.hasMatch(value46)) {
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
      final value47 = json['type'];
      if (value47 is! String ||
          !const <String>{
            'terms_of_service',
            'privacy_policy',
            'data_processing_consent',
            'marketing_consent',
            'feature_terms',
            'contract',
          }.contains(value47)) {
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
      final value48 = json['subject'];
      if (value48 is! String ||
          !const <String>{'user', 'tenant'}.contains(value48)) {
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
      final value49 = json['requirement'];
      if (value49 is! String ||
          !const <String>{'blocking', 'optional'}.contains(value49)) {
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
      final value50 = json['revocable'];
      if (value50 is! bool) {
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
      final value51 = json['title'];
      if (value51 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value51.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value51.length > 200) {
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
      final value52 = json['versionId'];
      if (value52 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value52)) {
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
      final value53 = json['version'];
      if (value53 is! num ||
          !value53.isFinite ||
          value53 != value53.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value53 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value53 > 9007199254740991) {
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
      final value54 = json['fileId'];
      if (value54 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'fileId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value54)) {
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
      final value55 = json['sha256'];
      if (value55 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value55)) {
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
      final value56 = json['language'];
      if (value56 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'language'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value56.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'language'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value56)) {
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
    if (json.containsKey('blocking')) {
      final value57 = json['blocking'];
      if (value57 is! bool) {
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
      final value58 = json['dueAt'];
      if (value58 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'dueAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value58)) {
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
      final value59 = json['items'];
      if (value59 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i60 = 0; i60 < value59.length; i60++) {
          final item61 = value59[i60];
          PendingAgreementSchema.check(
            item61,
            joinPath(joinPath(path, 'items'), '$i60'),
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
      final value62 = json['tenantId'];
      if (value62 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value62)) {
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
      final value63 = json['userId'];
      if (value63 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value63)) {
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
      final value64 = json['homeTenantId'];
      if (value64 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'homeTenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value64)) {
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
      final value65 = json['roles'];
      if (value65 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'roles'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i66 = 0; i66 < value65.length; i66++) {
          final item67 = value65[i66];
          if (item67 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'roles'), '$i66'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item67.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roles'), '$i66'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item67.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roles'), '$i66'),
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
      final value68 = json['region'];
      if (value68 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value68.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value68.length > 64) {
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
      final value69 = json['types'];
      if (value69 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'types'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i70 = 0; i70 < value69.length; i70++) {
          final item71 = value69[i70];
          if (item71 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'terms_of_service',
                    'privacy_policy',
                    'data_processing_consent',
                    'marketing_consent',
                    'feature_terms',
                    'contract',
                  }.contains(item71))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'types'), '$i70'),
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
      final value72 = json['versionId'];
      if (value72 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value72)) {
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
      final value73 = json['sha256'];
      if (value73 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sha256'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value73)) {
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
    for (final key in json.keys) {
      if (!const <String>{'versionId', 'sha256'}.contains(key)) {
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
      final value74 = json['agreementId'];
      if (value74 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value74)) {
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
      final value75 = json['acceptanceId'];
      if (value75 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptanceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value75)) {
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
      final value76 = json['agreementId'];
      if (value76 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value76)) {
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
    if (json.containsKey('versionId')) {
      final value77 = json['versionId'];
      if (value77 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value77)) {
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
      final value78 = json['version'];
      if (value78 is! num ||
          !value78.isFinite ||
          value78 != value78.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value78 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value78 > 9007199254740991) {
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
      final value79 = json['subject'];
      if (value79 is! String ||
          !const <String>{'user', 'tenant'}.contains(value79)) {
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
      final value80 = json['acceptedBy'];
      if (value80 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptedBy'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value80)) {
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
      final value81 = json['method'];
      if (value81 is! String || !const <String>{'click'}.contains(value81)) {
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
      final value82 = json['acceptedAt'];
      if (value82 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value82)) {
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
      final value83 = json['revokedAt'];
      if (value83 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'revokedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value83)) {
          addFieldError(
            errors,
            joinPath(path, 'revokedAt'),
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
      final value84 = json['items'];
      if (value84 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i85 = 0; i85 < value84.length; i85++) {
          final item86 = value84[i85];
          AcceptanceViewSchema.check(
            item86,
            joinPath(joinPath(path, 'items'), '$i85'),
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
      final value87 = json['tenantId'];
      if (value87 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value87)) {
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
      final value88 = json['userId'];
      if (value88 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value88)) {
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
      final value89 = json['subject'];
      if (value89 is! String ||
          !const <String>{'user', 'tenant'}.contains(value89)) {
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
      final value90 = json['agreementId'];
      if (value90 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value90)) {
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
      final value91 = json['key'];
      if (value91 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value91.isEmpty) {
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
      final value92 = json['type'];
      if (value92 is! String ||
          !const <String>{
            'terms_of_service',
            'privacy_policy',
            'data_processing_consent',
            'marketing_consent',
            'feature_terms',
            'contract',
          }.contains(value92)) {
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
      final value93 = json['acceptanceId'];
      if (value93 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptanceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value93)) {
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
      final value94 = json['versionId'];
      if (value94 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'versionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value94)) {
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
      final value95 = json['version'];
      if (value95 is! num ||
          !value95.isFinite ||
          value95 != value95.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value95 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value95 > 9007199254740991) {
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
      final value96 = json['acceptedAt'];
      if (value96 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value96)) {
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
      final value97 = json['tenantId'];
      if (value97 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value97)) {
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
      final value98 = json['userId'];
      if (value98 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value98)) {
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
      final value99 = json['subject'];
      if (value99 is! String ||
          !const <String>{'user', 'tenant'}.contains(value99)) {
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
      final value100 = json['agreementId'];
      if (value100 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'agreementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value100)) {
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
      final value101 = json['key'];
      if (value101 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value101.isEmpty) {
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
      final value102 = json['type'];
      if (value102 is! String ||
          !const <String>{
            'terms_of_service',
            'privacy_policy',
            'data_processing_consent',
            'marketing_consent',
            'feature_terms',
            'contract',
          }.contains(value102)) {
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
      final value103 = json['acceptanceId'];
      if (value103 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'acceptanceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value103)) {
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
      final value104 = json['revokedAt'];
      if (value104 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'revokedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern4.hasMatch(value104)) {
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
