// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../backoffice_api/types/backoffice_api_types.dart';
import '../../billing/schemas/billing_schemas.dart';
import '../../core/core.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/schemas/platform_schemas.dart';

final _pattern0 = RegExp(
  '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\$',
);

/// Validator for [GetCompanyConsoleRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class GetCompanyConsoleRequestSchema {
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
    for (final key in json.keys) {
      if (!const <String>{'tenantId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [GetCompanyConsoleRequest] against its contract.
extension GetCompanyConsoleRequestValidation on GetCompanyConsoleRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      GetCompanyConsoleRequestSchema.validate(toJson());
}

/// Validator for [CompanyServicePlacement] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyServicePlacementSchema {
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
    if (json.containsKey('service')) {
      final value1 = json['service'];
      if (value1 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value1.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value1.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('available')) {
      final value2 = json['available'];
      if (value2 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'available'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'available'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('placement')) {
      final value3 = json['placement'];
      if (value3 != null) {
        TenantDirectoryPlacementSchema.check(
          value3,
          joinPath(path, 'placement'),
          errors,
          acceptUnknownEnums: acceptUnknownEnums,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'placement'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'available', 'placement'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CompanyServicePlacement] against its contract.
extension CompanyServicePlacementValidation on CompanyServicePlacement {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CompanyServicePlacementSchema.validate(toJson());
}

/// Validator for [CompanyServiceSagas] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyServiceSagasSchema {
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
    if (json.containsKey('service')) {
      final value4 = json['service'];
      if (value4 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value4.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value4.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('available')) {
      final value5 = json['available'];
      if (value5 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'available'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'available'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sagas')) {
      final value6 = json['sagas'];
      if (value6 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'sagas'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value6.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'sagas'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i7 = 0; i7 < value6.length; i7++) {
          final item8 = value6[i7];
          TenantSagaSchema.check(
            item8,
            joinPath(joinPath(path, 'sagas'), '$i7'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sagas'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'available', 'sagas'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CompanyServiceSagas] against its contract.
extension CompanyServiceSagasValidation on CompanyServiceSagas {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyServiceSagasSchema.validate(toJson());
}

/// Validator for [CompanyBilling] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyBillingSchema {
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
    if (json.containsKey('available')) {
      final value9 = json['available'];
      if (value9 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'available'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'available'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('summary')) {
      final value10 = json['summary'];
      if (value10 != null) {
        TenantBillingSummarySchema.check(
          value10,
          joinPath(path, 'summary'),
          errors,
          acceptUnknownEnums: acceptUnknownEnums,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'summary'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'available', 'summary'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CompanyBilling] against its contract.
extension CompanyBillingValidation on CompanyBilling {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyBillingSchema.validate(toJson());
}

/// Validator for [CompanyConsole] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyConsoleSchema {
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
      final value11 = json['tenantId'];
      if (value11 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value11)) {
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
    if (json.containsKey('placements')) {
      final value12 = json['placements'];
      if (value12 != null) {
        if (value12 is! List) {
          addFieldError(
            errors,
            joinPath(path, 'placements'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          for (var i13 = 0; i13 < value12.length; i13++) {
            final item14 = value12[i13];
            CompanyServicePlacementSchema.check(
              item14,
              joinPath(joinPath(path, 'placements'), '$i13'),
              errors,
              acceptUnknownEnums: acceptUnknownEnums,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'placements'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sagas')) {
      final value15 = json['sagas'];
      if (value15 != null) {
        if (value15 is! List) {
          addFieldError(
            errors,
            joinPath(path, 'sagas'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          for (var i16 = 0; i16 < value15.length; i16++) {
            final item17 = value15[i16];
            CompanyServiceSagasSchema.check(
              item17,
              joinPath(joinPath(path, 'sagas'), '$i16'),
              errors,
              acceptUnknownEnums: acceptUnknownEnums,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sagas'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('billing')) {
      final value18 = json['billing'];
      if (value18 != null) {
        CompanyBillingSchema.check(
          value18,
          joinPath(path, 'billing'),
          errors,
          acceptUnknownEnums: acceptUnknownEnums,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'billing'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenantId',
        'placements',
        'sagas',
        'billing',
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

/// Validation of [CompanyConsole] against its contract.
extension CompanyConsoleValidation on CompanyConsole {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyConsoleSchema.validate(toJson());
}
