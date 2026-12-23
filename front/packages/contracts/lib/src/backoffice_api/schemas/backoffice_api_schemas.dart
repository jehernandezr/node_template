// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../backoffice_api/types/backoffice_api_types.dart';
import '../../billing/schemas/billing_schemas.dart';
import '../../core/core.dart';
import '../../identity/schemas/identity_schemas.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/schemas/platform_schemas.dart';

final _pattern0 = RegExp('^[A-Za-z0-9_-]+\$');
final _pattern1 = RegExp(
  '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\$',
);

/// Validator for [ListCompaniesRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListCompaniesRequestSchema {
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
      final value0 = json['status'];
      if (value0 is! String ||
          !const <String>{
            'provisioning',
            'active',
            'suspended',
            'deleting',
          }.contains(value0)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    }
    if (json.containsKey('q')) {
      final value1 = json['q'];
      if (value1 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'q'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value1.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'q'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value1.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'q'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('limit')) {
      final value2 = json['limit'];
      if (value2 is! num ||
          !value2.isFinite ||
          value2 != value2.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'limit'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value2 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value2 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    if (json.containsKey('after')) {
      final value3 = json['after'];
      if (value3 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'after'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value3.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value3.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern0.hasMatch(value3)) {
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

/// Validation of [ListCompaniesRequest] against its contract.
extension ListCompaniesRequestValidation on ListCompaniesRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ListCompaniesRequestSchema.validate(toJson());
}

/// Validator for [CompanyPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyPageSchema {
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
      final value4 = json['items'];
      if (value4 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value4.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i5 = 0; i5 < value4.length; i5++) {
          final item6 = value4[i5];
          TenantListItemSchema.check(
            item6,
            joinPath(joinPath(path, 'items'), '$i5'),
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
      final value7 = json['nextCursor'];
      if (value7 != null) {
        if (value7 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value7.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value7.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern0.hasMatch(value7)) {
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
    if (json.containsKey('partial')) {
      final value8 = json['partial'];
      if (value8 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'partial'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'partial'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CompanyPage] against its contract.
extension CompanyPageValidation on CompanyPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyPageSchema.validate(toJson());
}

/// Validator for [ChangeCompanyStatusRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ChangeCompanyStatusRequestSchema {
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
      final value9 = json['tenantId'];
      if (value9 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value9)) {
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
    if (json.containsKey('reason')) {
      final value10 = json['reason'];
      if (value10 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value10.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value10.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ChangeCompanyStatusRequest] against its contract.
extension ChangeCompanyStatusRequestValidation on ChangeCompanyStatusRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ChangeCompanyStatusRequestSchema.validate(toJson());
}

/// Validator for [InterveneCompanySagaRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class InterveneCompanySagaRequestSchema {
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
        if (!_pattern1.hasMatch(value11)) {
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
    if (json.containsKey('sagaId')) {
      final value12 = json['sagaId'];
      if (value12 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sagaId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value12)) {
          addFieldError(
            errors,
            joinPath(path, 'sagaId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sagaId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('intervention')) {
      final value13 = json['intervention'];
      if (value13 is! String ||
          !const <String>{'retry', 'compensate', 'resolve'}.contains(value13)) {
        addFieldError(
          errors,
          joinPath(path, 'intervention'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'intervention'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('reason')) {
      final value14 = json['reason'];
      if (value14 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value14.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value14.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenantId',
        'sagaId',
        'intervention',
        'reason',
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

/// Validation of [InterveneCompanySagaRequest] against its contract.
extension InterveneCompanySagaRequestValidation on InterveneCompanySagaRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      InterveneCompanySagaRequestSchema.validate(toJson());
}

/// Validator for [MoveCompanyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MoveCompanyRequestSchema {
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
      final value15 = json['tenantId'];
      if (value15 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value15)) {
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
    if (json.containsKey('targetGroup')) {
      final value16 = json['targetGroup'];
      if (value16 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'targetGroup'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value16.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'targetGroup'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value16.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'targetGroup'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'targetGroup'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('reason')) {
      final value17 = json['reason'];
      if (value17 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value17.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value17.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'targetGroup', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [MoveCompanyRequest] against its contract.
extension MoveCompanyRequestValidation on MoveCompanyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MoveCompanyRequestSchema.validate(toJson());
}

/// Validator for [ListCompanyMoveTargetsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListCompanyMoveTargetsRequestSchema {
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
      final value18 = json['tenantId'];
      if (value18 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value18)) {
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

/// Validation of [ListCompanyMoveTargetsRequest] against its contract.
extension ListCompanyMoveTargetsRequestValidation
    on ListCompanyMoveTargetsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ListCompanyMoveTargetsRequestSchema.validate(toJson());
}

/// Validator for [CompanyStatus] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyStatusSchema {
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
      final value19 = json['tenantId'];
      if (value19 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value19)) {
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
    if (json.containsKey('status')) {
      final value20 = json['status'];
      if (value20 is! String ||
          !const <String>{
            'provisioning',
            'active',
            'suspended',
            'deleting',
          }.contains(value20)) {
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
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'status'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CompanyStatus] against its contract.
extension CompanyStatusValidation on CompanyStatus {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyStatusSchema.validate(toJson());
}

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
      final value21 = json['tenantId'];
      if (value21 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value21)) {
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
      final value22 = json['service'];
      if (value22 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value22.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value22.length > 64) {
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
      final value23 = json['available'];
      if (value23 is! bool) {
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
      final value24 = json['placement'];
      if (value24 != null) {
        TenantDirectoryPlacementSchema.check(
          value24,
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
      final value25 = json['service'];
      if (value25 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value25.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value25.length > 64) {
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
      final value26 = json['available'];
      if (value26 is! bool) {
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
      final value27 = json['sagas'];
      if (value27 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'sagas'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value27.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'sagas'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i28 = 0; i28 < value27.length; i28++) {
          final item29 = value27[i28];
          TenantSagaSchema.check(
            item29,
            joinPath(joinPath(path, 'sagas'), '$i28'),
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

/// Validator for [CompanyProfile] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyProfileSchema {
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
      final value30 = json['available'];
      if (value30 is! bool) {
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
    if (json.containsKey('tenant')) {
      final value31 = json['tenant'];
      if (value31 != null) {
        TenantSummarySchema.check(
          value31,
          joinPath(path, 'tenant'),
          errors,
          acceptUnknownEnums: acceptUnknownEnums,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'available', 'tenant'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CompanyProfile] against its contract.
extension CompanyProfileValidation on CompanyProfile {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyProfileSchema.validate(toJson());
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
      final value32 = json['available'];
      if (value32 is! bool) {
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
      final value33 = json['summary'];
      if (value33 != null) {
        TenantBillingSummarySchema.check(
          value33,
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
      final value34 = json['tenantId'];
      if (value34 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value34)) {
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
    if (json.containsKey('company')) {
      final value35 = json['company'];
      CompanyProfileSchema.check(
        value35,
        joinPath(path, 'company'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'company'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('placements')) {
      final value36 = json['placements'];
      if (value36 != null) {
        if (value36 is! List) {
          addFieldError(
            errors,
            joinPath(path, 'placements'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          for (var i37 = 0; i37 < value36.length; i37++) {
            final item38 = value36[i37];
            CompanyServicePlacementSchema.check(
              item38,
              joinPath(joinPath(path, 'placements'), '$i37'),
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
      final value39 = json['sagas'];
      if (value39 != null) {
        if (value39 is! List) {
          addFieldError(
            errors,
            joinPath(path, 'sagas'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          for (var i40 = 0; i40 < value39.length; i40++) {
            final item41 = value39[i40];
            CompanyServiceSagasSchema.check(
              item41,
              joinPath(joinPath(path, 'sagas'), '$i40'),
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
      final value42 = json['billing'];
      if (value42 != null) {
        CompanyBillingSchema.check(
          value42,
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
        'company',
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

/// Validator for [ServiceScheduledJobs] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceScheduledJobsSchema {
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
      final value43 = json['service'];
      if (value43 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value43.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value43.length > 64) {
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
      final value44 = json['available'];
      if (value44 is! bool) {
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
    if (json.containsKey('jobs')) {
      final value45 = json['jobs'];
      if (value45 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'jobs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value45.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'jobs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i46 = 0; i46 < value45.length; i46++) {
          final item47 = value45[i46];
          ScheduledJobSchema.check(
            item47,
            joinPath(joinPath(path, 'jobs'), '$i46'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'jobs'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'available', 'jobs'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceScheduledJobs] against its contract.
extension ServiceScheduledJobsValidation on ServiceScheduledJobs {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ServiceScheduledJobsSchema.validate(toJson());
}

/// Validator for [ScheduledJobsOverview] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ScheduledJobsOverviewSchema {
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
    if (json.containsKey('services')) {
      final value48 = json['services'];
      if (value48 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'services'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value48.length > 16) {
          addFieldError(
            errors,
            joinPath(path, 'services'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i49 = 0; i49 < value48.length; i49++) {
          final item50 = value48[i49];
          ServiceScheduledJobsSchema.check(
            item50,
            joinPath(joinPath(path, 'services'), '$i49'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'services'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'services'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ScheduledJobsOverview] against its contract.
extension ScheduledJobsOverviewValidation on ScheduledJobsOverview {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ScheduledJobsOverviewSchema.validate(toJson());
}

/// Validator for [ServiceJobRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceJobRequestSchema {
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
      final value51 = json['service'];
      if (value51 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value51.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value51.length > 64) {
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
    if (json.containsKey('job')) {
      final value52 = json['job'];
      if (value52 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value52.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value52.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'job'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'job'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceJobRequest] against its contract.
extension ServiceJobRequestValidation on ServiceJobRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ServiceJobRequestSchema.validate(toJson());
}

/// Validator for [RunServiceJobRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RunServiceJobRequestSchema {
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
      final value53 = json['service'];
      if (value53 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value53.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value53.length > 64) {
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
    if (json.containsKey('job')) {
      final value54 = json['job'];
      if (value54 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value54.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value54.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'job'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('reason')) {
      final value55 = json['reason'];
      if (value55 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value55.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value55.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'job', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RunServiceJobRequest] against its contract.
extension RunServiceJobRequestValidation on RunServiceJobRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RunServiceJobRequestSchema.validate(toJson());
}

/// Validator for [ServiceLongJobsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceLongJobsRequestSchema {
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
      final value56 = json['service'];
      if (value56 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value56.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value56.length > 64) {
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
    for (final key in json.keys) {
      if (!const <String>{'service'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceLongJobsRequest] against its contract.
extension ServiceLongJobsRequestValidation on ServiceLongJobsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ServiceLongJobsRequestSchema.validate(toJson());
}

/// Validator for [CancelServiceLongJobRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CancelServiceLongJobRequestSchema {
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
      final value57 = json['service'];
      if (value57 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value57.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value57.length > 64) {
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
    if (json.containsKey('jobId')) {
      final value58 = json['jobId'];
      if (value58 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'jobId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value58.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value58.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'jobId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('reason')) {
      final value59 = json['reason'];
      if (value59 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value59.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value59.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'jobId', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CancelServiceLongJobRequest] against its contract.
extension CancelServiceLongJobRequestValidation on CancelServiceLongJobRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CancelServiceLongJobRequestSchema.validate(toJson());
}

/// Validator for [ServiceFeatureFlags] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceFeatureFlagsSchema {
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
      final value60 = json['service'];
      if (value60 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value60.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value60.length > 64) {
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
    if (json.containsKey('editable')) {
      final value61 = json['editable'];
      if (value61 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'editable'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'editable'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('flags')) {
      final value62 = json['flags'];
      if (value62 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'flags'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value62.length > 400) {
          addFieldError(
            errors,
            joinPath(path, 'flags'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i63 = 0; i63 < value62.length; i63++) {
          final item64 = value62[i63];
          FeatureFlagSettingSchema.check(
            item64,
            joinPath(joinPath(path, 'flags'), '$i63'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'flags'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'editable', 'flags'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceFeatureFlags] against its contract.
extension ServiceFeatureFlagsValidation on ServiceFeatureFlags {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ServiceFeatureFlagsSchema.validate(toJson());
}

/// Validator for [ServiceFlagsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceFlagsRequestSchema {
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
      final value65 = json['service'];
      if (value65 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value65.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value65.length > 64) {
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
    for (final key in json.keys) {
      if (!const <String>{'service'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceFlagsRequest] against its contract.
extension ServiceFlagsRequestValidation on ServiceFlagsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ServiceFlagsRequestSchema.validate(toJson());
}

/// Validator for [PutServiceFlagRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PutServiceFlagRequestSchema {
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
    if (json.containsKey('flag')) {
      final value66 = json['flag'];
      if (value66 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value66.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value66.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'flag'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('enabled')) {
      final value67 = json['enabled'];
      if (value67 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'enabled'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'enabled'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('rolloutPercent')) {
      final value68 = json['rolloutPercent'];
      if (value68 is! num ||
          !value68.isFinite ||
          value68 != value68.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'rolloutPercent'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value68 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value68 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'rolloutPercent'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('users')) {
      final value69 = json['users'];
      if (value69 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'users'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value69.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'users'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i70 = 0; i70 < value69.length; i70++) {
          final item71 = value69[i70];
          if (item71 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'users'), '$i70'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item71.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i70'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item71.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i70'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'users'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenants')) {
      final value72 = json['tenants'];
      if (value72 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tenants'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value72.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'tenants'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i73 = 0; i73 < value72.length; i73++) {
          final item74 = value72[i73];
          if (item74 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'tenants'), '$i73'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item74.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i73'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item74.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i73'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenants'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('plans')) {
      final value75 = json['plans'];
      if (value75 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'plans'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value75.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'plans'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i76 = 0; i76 < value75.length; i76++) {
          final item77 = value75[i76];
          if (item77 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'plans'), '$i76'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item77.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i76'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item77.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i76'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'plans'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('groups')) {
      final value78 = json['groups'];
      if (value78 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groups'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value78.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i79 = 0; i79 < value78.length; i79++) {
          final item80 = value78[i79];
          if (item80 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groups'), '$i79'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item80.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i79'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item80.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i79'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groups'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('variant')) {
      final value81 = json['variant'];
      if (value81 != null) {
        if (value81 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'variant'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value81.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value81.length > 100) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'variant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('service')) {
      final value82 = json['service'];
      if (value82 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value82.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value82.length > 64) {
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
    if (json.containsKey('reason')) {
      final value83 = json['reason'];
      if (value83 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value83.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value83.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'flag',
        'enabled',
        'rolloutPercent',
        'users',
        'tenants',
        'plans',
        'groups',
        'variant',
        'service',
        'reason',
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

/// Validation of [PutServiceFlagRequest] against its contract.
extension PutServiceFlagRequestValidation on PutServiceFlagRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PutServiceFlagRequestSchema.validate(toJson());
}

/// Validator for [RemoveServiceFlagRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RemoveServiceFlagRequestSchema {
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
      final value84 = json['service'];
      if (value84 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value84.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value84.length > 64) {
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
    if (json.containsKey('flag')) {
      final value85 = json['flag'];
      if (value85 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value85.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value85.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'flag'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('reason')) {
      final value86 = json['reason'];
      if (value86 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value86.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value86.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'flag', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RemoveServiceFlagRequest] against its contract.
extension RemoveServiceFlagRequestValidation on RemoveServiceFlagRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RemoveServiceFlagRequestSchema.validate(toJson());
}

/// Validator for [ServiceReconciliationExceptions] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceReconciliationExceptionsSchema {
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
      final value87 = json['service'];
      if (value87 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value87.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value87.length > 64) {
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
      final value88 = json['available'];
      if (value88 is! bool) {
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
    if (json.containsKey('exceptions')) {
      final value89 = json['exceptions'];
      if (value89 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'exceptions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value89.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'exceptions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i90 = 0; i90 < value89.length; i90++) {
          final item91 = value89[i90];
          ReconciliationExceptionSchema.check(
            item91,
            joinPath(joinPath(path, 'exceptions'), '$i90'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'exceptions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'available', 'exceptions'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceReconciliationExceptions] against its contract.
extension ServiceReconciliationExceptionsValidation
    on ServiceReconciliationExceptions {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ServiceReconciliationExceptionsSchema.validate(toJson());
}

/// Validator for [ReconciliationOverview] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ReconciliationOverviewSchema {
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
    if (json.containsKey('services')) {
      final value92 = json['services'];
      if (value92 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'services'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value92.length > 16) {
          addFieldError(
            errors,
            joinPath(path, 'services'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i93 = 0; i93 < value92.length; i93++) {
          final item94 = value92[i93];
          ServiceReconciliationExceptionsSchema.check(
            item94,
            joinPath(joinPath(path, 'services'), '$i93'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'services'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'services'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ReconciliationOverview] against its contract.
extension ReconciliationOverviewValidation on ReconciliationOverview {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ReconciliationOverviewSchema.validate(toJson());
}

/// Validator for [AssignReconciliationExceptionRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AssignReconciliationExceptionRequestSchema {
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
      final value95 = json['service'];
      if (value95 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value95.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value95.length > 64) {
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
    if (json.containsKey('exceptionId')) {
      final value96 = json['exceptionId'];
      if (value96 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value96.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value96.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'exceptionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('ownerId')) {
      final value97 = json['ownerId'];
      if (value97 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ownerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value97.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'ownerId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value97.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'ownerId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'ownerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'exceptionId', 'ownerId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [AssignReconciliationExceptionRequest] against its contract.
extension AssignReconciliationExceptionRequestValidation
    on AssignReconciliationExceptionRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      AssignReconciliationExceptionRequestSchema.validate(toJson());
}

/// Validator for [ResolveReconciliationExceptionRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ResolveReconciliationExceptionRequestSchema {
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
      final value98 = json['service'];
      if (value98 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value98.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value98.length > 64) {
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
    if (json.containsKey('exceptionId')) {
      final value99 = json['exceptionId'];
      if (value99 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value99.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value99.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'exceptionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('resolution')) {
      final value100 = json['resolution'];
      if (value100 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'resolution'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value100.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'resolution'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value100.length > 1000) {
          addFieldError(
            errors,
            joinPath(path, 'resolution'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'resolution'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'service',
        'exceptionId',
        'resolution',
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

/// Validation of [ResolveReconciliationExceptionRequest] against its contract.
extension ResolveReconciliationExceptionRequestValidation
    on ResolveReconciliationExceptionRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ResolveReconciliationExceptionRequestSchema.validate(toJson());
}
