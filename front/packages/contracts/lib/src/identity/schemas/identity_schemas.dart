// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../identity/types/identity_types.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/schemas/platform_schemas.dart';

final _pattern0 = RegExp(
  '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\$',
);
final _pattern1 = RegExp('^\\d{1,15}\\.\\d{1,15}\$');
final _pattern2 = RegExp(
  '^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z))\$',
);
final _pattern3 = RegExp('^[A-Za-z0-9_-]+\$');
final _pattern4 = RegExp(
  '^(?:[A-Za-z0-9_\'+\\-]+\\.)*[A-Za-z0-9_\'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}\$',
);
final _pattern5 = RegExp('^https?:\\/\\/');
final _pattern6 = RegExp('^[A-Za-z0-9-]+\$');
final _pattern7 = RegExp('^\\d+\\.\\d+\$');
final _pattern8 = RegExp('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*\$');
final _pattern9 = RegExp('^[0-9]+\$');
final _pattern10 = RegExp('^[a-z0-9]+(-[a-z0-9]+)*\$');
final _pattern11 = RegExp('^[A-Z2-7]+\$');
final _pattern12 = RegExp('^\\+[1-9]\\d{6,14}\$');
final _pattern13 = RegExp('^\\d{6}\$');
final _pattern14 = RegExp('^[a-z][a-z0-9-]*(:[a-z][a-z0-9-]*){1,3}\$');

/// Validator for [AccessTokenClaims] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AccessTokenClaimsSchema {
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
    if (json.containsKey('iss')) {
      final value0 = json['iss'];
      if (value0 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'iss'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value0.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'iss'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value0.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'iss'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'iss'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('aud')) {
      final value1 = json['aud'];
      if (value1 is! String ||
          !const <String>{'api', 'backoffice', 'customer'}.contains(value1)) {
        addFieldError(
          errors,
          joinPath(path, 'aud'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'aud'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sub')) {
      final value2 = json['sub'];
      if (value2 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sub'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value2)) {
          addFieldError(
            errors,
            joinPath(path, 'sub'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sub'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tid')) {
      final value3 = json['tid'];
      if (value3 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tid'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value3)) {
          addFieldError(
            errors,
            joinPath(path, 'tid'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tid'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('htid')) {
      final value4 = json['htid'];
      if (value4 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'htid'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value4)) {
          addFieldError(
            errors,
            joinPath(path, 'htid'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'htid'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sid')) {
      final value5 = json['sid'];
      if (value5 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sid'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value5)) {
          addFieldError(
            errors,
            joinPath(path, 'sid'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sid'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('did')) {
      final value6 = json['did'];
      if (value6 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'did'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value6)) {
          addFieldError(
            errors,
            joinPath(path, 'did'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('amr')) {
      final value7 = json['amr'];
      if (value7 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'amr'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value7.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'amr'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value7.length > 6) {
          addFieldError(
            errors,
            joinPath(path, 'amr'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i8 = 0; i8 < value7.length; i8++) {
          final item9 = value7[i8];
          if (item9 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'pwd',
                    'passkey',
                    'device',
                    'email_otp',
                    'totp',
                    'recovery_code',
                    'guest',
                    'sms',
                    'social',
                  }.contains(item9))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'amr'), '$i8'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'amr'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('auth_time')) {
      final value10 = json['auth_time'];
      if (value10 is! num ||
          !value10.isFinite ||
          value10 != value10.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'auth_time'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value10 <= 0) {
          addFieldError(
            errors,
            joinPath(path, 'auth_time'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value10 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'auth_time'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'auth_time'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('roles')) {
      final value11 = json['roles'];
      if (value11 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'roles'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value11.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'roles'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i12 = 0; i12 < value11.length; i12++) {
          final item13 = value11[i12];
          if (item13 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'roles'), '$i12'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item13.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roles'), '$i12'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item13.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roles'), '$i12'),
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
    if (json.containsKey('proles')) {
      final value14 = json['proles'];
      if (value14 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'proles'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value14.length > 16) {
          addFieldError(
            errors,
            joinPath(path, 'proles'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i15 = 0; i15 < value14.length; i15++) {
          final item16 = value14[i15];
          if (item16 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'super_admin',
                    'support',
                    'finance',
                    'read_only',
                  }.contains(item16))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'proles'), '$i15'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'proles'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('pv')) {
      final value17 = json['pv'];
      if (value17 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'pv'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value17)) {
          addFieldError(
            errors,
            joinPath(path, 'pv'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'pv'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('rgn')) {
      final value18 = json['rgn'];
      if (value18 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'rgn'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value18.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'rgn'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value18.length > 32) {
          addFieldError(
            errors,
            joinPath(path, 'rgn'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'rgn'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sxp')) {
      final value19 = json['sxp'];
      if (value19 is! num ||
          !value19.isFinite ||
          value19 != value19.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'sxp'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value19 <= 0) {
          addFieldError(
            errors,
            joinPath(path, 'sxp'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value19 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'sxp'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sxp'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('iat')) {
      final value20 = json['iat'];
      if (value20 is! num ||
          !value20.isFinite ||
          value20 != value20.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'iat'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value20 <= 0) {
          addFieldError(
            errors,
            joinPath(path, 'iat'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value20 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'iat'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'iat'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('exp')) {
      final value21 = json['exp'];
      if (value21 is! num ||
          !value21.isFinite ||
          value21 != value21.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'exp'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value21 <= 0) {
          addFieldError(
            errors,
            joinPath(path, 'exp'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value21 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'exp'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'exp'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('jti')) {
      final value22 = json['jti'];
      if (value22 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'jti'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value22)) {
          addFieldError(
            errors,
            joinPath(path, 'jti'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'jti'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [AccessTokenClaims] against its contract.
extension AccessTokenClaimsValidation on AccessTokenClaims {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AccessTokenClaimsSchema.validate(toJson());
}

/// Validator for [DeviceSignatureFields] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeviceSignatureFieldsSchema {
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
    if (json.containsKey('deviceId')) {
      final value23 = json['deviceId'];
      if (value23 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value23.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value23.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('timestamp')) {
      final value24 = json['timestamp'];
      if (value24 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'timestamp'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value24)) {
          addFieldError(
            errors,
            joinPath(path, 'timestamp'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'timestamp'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('nonce')) {
      final value25 = json['nonce'];
      if (value25 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'nonce'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value25.length < 16) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value25.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value25)) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'nonce'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('signature')) {
      final value26 = json['signature'];
      if (value26 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'signature'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value26.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'signature'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value26.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'signature'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value26)) {
          addFieldError(
            errors,
            joinPath(path, 'signature'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'signature'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'deviceId',
        'timestamp',
        'nonce',
        'signature',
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

/// Validation of [DeviceSignatureFields] against its contract.
extension DeviceSignatureFieldsValidation on DeviceSignatureFields {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeviceSignatureFieldsSchema.validate(toJson());
}

/// Validator for [SignInRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SignInRequestSchema {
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
    if (json.containsKey('email')) {
      final value27 = json['email'];
      if (value27 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value27.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value27)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('password')) {
      final value28 = json['password'];
      if (value28 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'password'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value28.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'password'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value28.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'password'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'password'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('device')) {
      final value29 = json['device'];
      DeviceSignatureFieldsSchema.check(
        value29,
        joinPath(path, 'device'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'email', 'password', 'device'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [SignInRequest] against its contract.
extension SignInRequestValidation on SignInRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SignInRequestSchema.validate(toJson());
}

/// Validator for [SessionTokens] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SessionTokensSchema {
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
    if (json.containsKey('accessToken')) {
      final value30 = json['accessToken'];
      if (value30 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'accessToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value30.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'accessToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value30.length > 8192) {
          addFieldError(
            errors,
            joinPath(path, 'accessToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'accessToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('accessExpiresAt')) {
      final value31 = json['accessExpiresAt'];
      if (value31 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'accessExpiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value31)) {
          addFieldError(
            errors,
            joinPath(path, 'accessExpiresAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'accessExpiresAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sessionToken')) {
      final value32 = json['sessionToken'];
      if (value32 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sessionToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value32.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'sessionToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value32.length > 8192) {
          addFieldError(
            errors,
            joinPath(path, 'sessionToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
  }
}

/// Validation of [SessionTokens] against its contract.
extension SessionTokensValidation on SessionTokens {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SessionTokensSchema.validate(toJson());
}

/// Validator for [BackofficeToken] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class BackofficeTokenSchema {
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
    if (json.containsKey('accessToken')) {
      final value33 = json['accessToken'];
      if (value33 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'accessToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value33.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'accessToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value33.length > 8192) {
          addFieldError(
            errors,
            joinPath(path, 'accessToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'accessToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('accessExpiresAt')) {
      final value34 = json['accessExpiresAt'];
      if (value34 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'accessExpiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value34)) {
          addFieldError(
            errors,
            joinPath(path, 'accessExpiresAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'accessExpiresAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [BackofficeToken] against its contract.
extension BackofficeTokenValidation on BackofficeToken {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => BackofficeTokenSchema.validate(toJson());
}

/// Validator for [PendingMfa] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PendingMfaSchema {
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
    if (json.containsKey('mfaToken')) {
      final value35 = json['mfaToken'];
      if (value35 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value35.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value35.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('methods')) {
      final value36 = json['methods'];
      if (value36 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'methods'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value36.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'methods'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        for (var i37 = 0; i37 < value36.length; i37++) {
          final item38 = value36[i37];
          if (item38 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'device_otp',
                    'email_otp',
                    'totp',
                    'recovery_code',
                    'passkey',
                  }.contains(item38))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'methods'), '$i37'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'methods'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [PendingMfa] against its contract.
extension PendingMfaValidation on PendingMfa {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PendingMfaSchema.validate(toJson());
}

/// Validator for [SignInResponse] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SignInResponseSchema {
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
      final value39 = json['status'];
      if (value39 is! String ||
          !const <String>{'authenticated', 'mfa_required'}.contains(value39)) {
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
    if (json.containsKey('tokens')) {
      final value40 = json['tokens'];
      SessionTokensSchema.check(
        value40,
        joinPath(path, 'tokens'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    }
    if (json.containsKey('mfa')) {
      final value41 = json['mfa'];
      PendingMfaSchema.check(
        value41,
        joinPath(path, 'mfa'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    }
    if (json.containsKey('region')) {
      final value42 = json['region'];
      if (value42 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value42.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value42.length > 32) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('apiBaseUrl')) {
      final value43 = json['apiBaseUrl'];
      if (value43 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'apiBaseUrl'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value43.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'apiBaseUrl'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value43.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'apiBaseUrl'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern5.hasMatch(value43)) {
          addFieldError(
            errors,
            joinPath(path, 'apiBaseUrl'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
  }
}

/// Validation of [SignInResponse] against its contract.
extension SignInResponseValidation on SignInResponse {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SignInResponseSchema.validate(toJson());
}

/// Validator for [MfaChallengeRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MfaChallengeRequestSchema {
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
    if (json.containsKey('mfaToken')) {
      final value44 = json['mfaToken'];
      if (value44 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value44.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value44.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('method')) {
      final value45 = json['method'];
      if (value45 is! String ||
          !const <String>{
            'device_otp',
            'email_otp',
            'totp',
            'recovery_code',
            'passkey',
          }.contains(value45)) {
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
      if (!const <String>{'mfaToken', 'method'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [MfaChallengeRequest] against its contract.
extension MfaChallengeRequestValidation on MfaChallengeRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MfaChallengeRequestSchema.validate(toJson());
}

/// Validator for [MfaChallenge] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MfaChallengeSchema {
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
    if (json.containsKey('challengeId')) {
      final value46 = json['challengeId'];
      if (value46 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'challengeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value46)) {
          addFieldError(
            errors,
            joinPath(path, 'challengeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'challengeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('method')) {
      final value47 = json['method'];
      if (value47 is! String ||
          !const <String>{
            'device_otp',
            'email_otp',
            'totp',
            'recovery_code',
            'passkey',
          }.contains(value47)) {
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
    if (json.containsKey('expiresAt')) {
      final value48 = json['expiresAt'];
      if (value48 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value48)) {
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
    if (json.containsKey('codeLength')) {
      final value49 = json['codeLength'];
      if (value49 is! num ||
          !value49.isFinite ||
          value49 != value49.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'codeLength'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value49 < 6) {
          addFieldError(
            errors,
            joinPath(path, 'codeLength'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value49 > 64) {
          addFieldError(
            errors,
            joinPath(path, 'codeLength'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
  }
}

/// Validation of [MfaChallenge] against its contract.
extension MfaChallengeValidation on MfaChallenge {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MfaChallengeSchema.validate(toJson());
}

/// Validator for [MfaVerifyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MfaVerifyRequestSchema {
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
    if (json.containsKey('mfaToken')) {
      final value50 = json['mfaToken'];
      if (value50 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value50.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value50.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('challengeId')) {
      final value51 = json['challengeId'];
      if (value51 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'challengeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value51)) {
          addFieldError(
            errors,
            joinPath(path, 'challengeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'challengeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('code')) {
      final value52 = json['code'];
      if (value52 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'code'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value52.length < 6) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value52.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern6.hasMatch(value52)) {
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
    if (json.containsKey('devicePublicKey')) {
      final value53 = json['devicePublicKey'];
      if (value53 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'devicePublicKey'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value53.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'devicePublicKey'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value53.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'devicePublicKey'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value53)) {
          addFieldError(
            errors,
            joinPath(path, 'devicePublicKey'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'mfaToken',
        'challengeId',
        'code',
        'devicePublicKey',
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

/// Validation of [MfaVerifyRequest] against its contract.
extension MfaVerifyRequestValidation on MfaVerifyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MfaVerifyRequestSchema.validate(toJson());
}

/// Validator for [SessionTokenRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SessionTokenRequestSchema {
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
    if (json.containsKey('sessionToken')) {
      final value54 = json['sessionToken'];
      if (value54 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sessionToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value54.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'sessionToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value54.length > 8192) {
          addFieldError(
            errors,
            joinPath(path, 'sessionToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'sessionToken'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [SessionTokenRequest] against its contract.
extension SessionTokenRequestValidation on SessionTokenRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SessionTokenRequestSchema.validate(toJson());
}

/// Validator for [StepUpVerifyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class StepUpVerifyRequestSchema {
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
    if (json.containsKey('mfaToken')) {
      final value55 = json['mfaToken'];
      if (value55 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value55.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value55.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('challengeId')) {
      final value56 = json['challengeId'];
      if (value56 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'challengeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value56)) {
          addFieldError(
            errors,
            joinPath(path, 'challengeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'challengeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('code')) {
      final value57 = json['code'];
      if (value57 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'code'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value57.length < 6) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value57.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern6.hasMatch(value57)) {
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
      if (!const <String>{'mfaToken', 'challengeId', 'code'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [StepUpVerifyRequest] against its contract.
extension StepUpVerifyRequestValidation on StepUpVerifyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => StepUpVerifyRequestSchema.validate(toJson());
}

/// Validator for [StepUpResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class StepUpResultSchema {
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
    if (json.containsKey('tokens')) {
      final value58 = json['tokens'];
      SessionTokensSchema.check(
        value58,
        joinPath(path, 'tokens'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tokens'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('mfaVerifiedAt')) {
      final value59 = json['mfaVerifiedAt'];
      if (value59 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaVerifiedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value59)) {
          addFieldError(
            errors,
            joinPath(path, 'mfaVerifiedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaVerifiedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [StepUpResult] against its contract.
extension StepUpResultValidation on StepUpResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => StepUpResultSchema.validate(toJson());
}

/// Validator for [SessionSummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SessionSummarySchema {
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
      final value60 = json['id'];
      if (value60 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value60)) {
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
    if (json.containsKey('deviceName')) {
      final value61 = json['deviceName'];
      if (value61 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value61.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'deviceName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value61.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'deviceName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceName'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('platform')) {
      final value62 = json['platform'];
      if (value62 is! String ||
          !const <String>{
            'ios',
            'android',
            'web',
            'macos',
            'windows',
            'linux',
          }.contains(value62)) {
        addFieldError(
          errors,
          joinPath(path, 'platform'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'platform'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('lastSeenAt')) {
      final value63 = json['lastSeenAt'];
      if (value63 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'lastSeenAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value63)) {
          addFieldError(
            errors,
            joinPath(path, 'lastSeenAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'lastSeenAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('current')) {
      final value64 = json['current'];
      if (value64 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'current'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'current'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [SessionSummary] against its contract.
extension SessionSummaryValidation on SessionSummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SessionSummarySchema.validate(toJson());
}

/// Validator for [SessionPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SessionPageSchema {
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
      final value65 = json['items'];
      if (value65 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value65.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i66 = 0; i66 < value65.length; i66++) {
          final item67 = value65[i66];
          SessionSummarySchema.check(
            item67,
            joinPath(joinPath(path, 'items'), '$i66'),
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
      final value68 = json['nextCursor'];
      if (value68 != null) {
        if (value68 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value68.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value68.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value68)) {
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

/// Validation of [SessionPage] against its contract.
extension SessionPageValidation on SessionPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SessionPageSchema.validate(toJson());
}

/// Validator for [DeviceSummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeviceSummarySchema {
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
      final value69 = json['id'];
      if (value69 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value69)) {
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
    if (json.containsKey('name')) {
      final value70 = json['name'];
      if (value70 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value70.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value70.length > 120) {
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
    if (json.containsKey('platform')) {
      final value71 = json['platform'];
      if (value71 is! String ||
          !const <String>{
            'ios',
            'android',
            'web',
            'macos',
            'windows',
            'linux',
          }.contains(value71)) {
        addFieldError(
          errors,
          joinPath(path, 'platform'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'platform'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('lastSeenAt')) {
      final value72 = json['lastSeenAt'];
      if (value72 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'lastSeenAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value72)) {
          addFieldError(
            errors,
            joinPath(path, 'lastSeenAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'lastSeenAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('trustedUntil')) {
      final value73 = json['trustedUntil'];
      if (value73 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'trustedUntil'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value73)) {
          addFieldError(
            errors,
            joinPath(path, 'trustedUntil'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('verifier')) {
      final value74 = json['verifier'];
      if (value74 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'verifier'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'verifier'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [DeviceSummary] against its contract.
extension DeviceSummaryValidation on DeviceSummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeviceSummarySchema.validate(toJson());
}

/// Validator for [DevicePage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DevicePageSchema {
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
      final value75 = json['items'];
      if (value75 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value75.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i76 = 0; i76 < value75.length; i76++) {
          final item77 = value75[i76];
          DeviceSummarySchema.check(
            item77,
            joinPath(joinPath(path, 'items'), '$i76'),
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
      final value78 = json['nextCursor'];
      if (value78 != null) {
        if (value78 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value78.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value78.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value78)) {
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

/// Validation of [DevicePage] against its contract.
extension DevicePageValidation on DevicePage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DevicePageSchema.validate(toJson());
}

/// Validator for [RevokeSessionRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RevokeSessionRequestSchema {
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
    if (json.containsKey('sessionId')) {
      final value79 = json['sessionId'];
      if (value79 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sessionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value79)) {
          addFieldError(
            errors,
            joinPath(path, 'sessionId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sessionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'sessionId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RevokeSessionRequest] against its contract.
extension RevokeSessionRequestValidation on RevokeSessionRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RevokeSessionRequestSchema.validate(toJson());
}

/// Validator for [RevokedSessions] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RevokedSessionsSchema {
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
    if (json.containsKey('revoked')) {
      final value80 = json['revoked'];
      if (value80 is! num ||
          !value80.isFinite ||
          value80 != value80.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'revoked'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value80 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'revoked'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value80 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'revoked'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'revoked'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [RevokedSessions] against its contract.
extension RevokedSessionsValidation on RevokedSessions {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RevokedSessionsSchema.validate(toJson());
}

/// Validator for [RevokeUserSessionsInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RevokeUserSessionsInputSchema {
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
      final value81 = json['userId'];
      if (value81 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value81)) {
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
    if (json.containsKey('reason')) {
      final value82 = json['reason'];
      if (value82 is! String ||
          !const <String>{
            'logout',
            'user_action',
            'password_changed',
            'admin_action',
            'compromised',
            'guest_claimed',
          }.contains(value82)) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'userId', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RevokeUserSessionsInput] against its contract.
extension RevokeUserSessionsInputValidation on RevokeUserSessionsInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RevokeUserSessionsInputSchema.validate(toJson());
}

/// Validator for [GetUserAccessInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class GetUserAccessInputSchema {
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
      final value83 = json['userId'];
      if (value83 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value83)) {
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
    if (json.containsKey('tenantId')) {
      final value84 = json['tenantId'];
      if (value84 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value84)) {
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
      if (!const <String>{'userId', 'tenantId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [GetUserAccessInput] against its contract.
extension GetUserAccessInputValidation on GetUserAccessInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => GetUserAccessInputSchema.validate(toJson());
}

/// Validator for [UserAccess] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UserAccessSchema {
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
    if (json.containsKey('permissions')) {
      final value85 = json['permissions'];
      if (value85 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i86 = 0; i86 < value85.length; i86++) {
          final item87 = value85[i86];
          if (item87 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'tasks:read',
                    'tasks:write',
                    'billing:read',
                    'billing:write',
                    'reports:read',
                    'reports:write',
                    'backoffice:access',
                    'identity:members:read',
                    'identity:members:manage',
                    'identity:groups:manage',
                    'identity:roles:manage',
                    'identity:invitations:manage',
                    'identity:service-accounts:manage',
                    'identity:api-keys:manage',
                    'identity:tenant:manage',
                    'files:read',
                    'files:write',
                    'agreements:sign',
                    'webhooks:manage',
                    'identity:customers:read',
                    'identity:customer-access:manage',
                  }.contains(item87))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i86'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('roles')) {
      final value88 = json['roles'];
      if (value88 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'roles'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value88.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'roles'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i89 = 0; i89 < value88.length; i89++) {
          final item90 = value88[i89];
          if (item90 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'roles'), '$i89'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item90.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roles'), '$i89'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item90.length > 80) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roles'), '$i89'),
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
    if (json.containsKey('permissionVersion')) {
      final value91 = json['permissionVersion'];
      if (value91 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'permissionVersion'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value91.length > 32) {
          addFieldError(
            errors,
            joinPath(path, 'permissionVersion'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern7.hasMatch(value91)) {
          addFieldError(
            errors,
            joinPath(path, 'permissionVersion'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissionVersion'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('platformRoles')) {
      final value92 = json['platformRoles'];
      if (value92 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'platformRoles'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i93 = 0; i93 < value92.length; i93++) {
          final item94 = value92[i93];
          if (item94 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'super_admin',
                    'support',
                    'finance',
                    'read_only',
                  }.contains(item94))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'platformRoles'), '$i93'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'platformRoles'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('features')) {
      final value95 = json['features'];
      if (value95 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'features'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i96 = 0; i96 < value95.length; i96++) {
          final item97 = value95[i96];
          if (item97 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'ai_assistant',
                    'webhooks',
                    'billing',
                    'advanced_reports',
                  }.contains(item97))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'features'), '$i96'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'features'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('flags')) {
      final value98 = json['flags'];
      if (value98 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'flags'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i99 = 0; i99 < value98.length; i99++) {
          final item100 = value98[i99];
          if (item100 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{'new_reports'}.contains(item100))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'flags'), '$i99'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'flags'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [UserAccess] against its contract.
extension UserAccessValidation on UserAccess {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UserAccessSchema.validate(toJson());
}

/// Validator for [SessionAccess] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SessionAccessSchema {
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
      final value101 = json['userId'];
      if (value101 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value101)) {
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
    if (json.containsKey('tenantId')) {
      final value102 = json['tenantId'];
      if (value102 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value102)) {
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
    if (json.containsKey('sessionId')) {
      final value103 = json['sessionId'];
      if (value103 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sessionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value103)) {
          addFieldError(
            errors,
            joinPath(path, 'sessionId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sessionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('permissions')) {
      final value104 = json['permissions'];
      if (value104 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i105 = 0; i105 < value104.length; i105++) {
          final item106 = value104[i105];
          if (item106 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'tasks:read',
                    'tasks:write',
                    'billing:read',
                    'billing:write',
                    'reports:read',
                    'reports:write',
                    'backoffice:access',
                    'identity:members:read',
                    'identity:members:manage',
                    'identity:groups:manage',
                    'identity:roles:manage',
                    'identity:invitations:manage',
                    'identity:service-accounts:manage',
                    'identity:api-keys:manage',
                    'identity:tenant:manage',
                    'files:read',
                    'files:write',
                    'agreements:sign',
                    'webhooks:manage',
                    'identity:customers:read',
                    'identity:customer-access:manage',
                  }.contains(item106))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i105'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('roles')) {
      final value107 = json['roles'];
      if (value107 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'roles'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value107.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'roles'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i108 = 0; i108 < value107.length; i108++) {
          final item109 = value107[i108];
          if (item109 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'roles'), '$i108'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item109.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roles'), '$i108'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item109.length > 80) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roles'), '$i108'),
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
    if (json.containsKey('permissionVersion')) {
      final value110 = json['permissionVersion'];
      if (value110 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'permissionVersion'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value110.length > 32) {
          addFieldError(
            errors,
            joinPath(path, 'permissionVersion'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern7.hasMatch(value110)) {
          addFieldError(
            errors,
            joinPath(path, 'permissionVersion'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissionVersion'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('platformRoles')) {
      final value111 = json['platformRoles'];
      if (value111 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'platformRoles'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i112 = 0; i112 < value111.length; i112++) {
          final item113 = value111[i112];
          if (item113 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'super_admin',
                    'support',
                    'finance',
                    'read_only',
                  }.contains(item113))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'platformRoles'), '$i112'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'platformRoles'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('features')) {
      final value114 = json['features'];
      if (value114 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'features'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i115 = 0; i115 < value114.length; i115++) {
          final item116 = value114[i115];
          if (item116 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'ai_assistant',
                    'webhooks',
                    'billing',
                    'advanced_reports',
                  }.contains(item116))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'features'), '$i115'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'features'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('flags')) {
      final value117 = json['flags'];
      if (value117 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'flags'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i118 = 0; i118 < value117.length; i118++) {
          final item119 = value117[i118];
          if (item119 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{'new_reports'}.contains(item119))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'flags'), '$i118'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'flags'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('mfaVerifiedAt')) {
      final value120 = json['mfaVerifiedAt'];
      if (value120 != null) {
        if (value120 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'mfaVerifiedAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern2.hasMatch(value120)) {
            addFieldError(
              errors,
              joinPath(path, 'mfaVerifiedAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaVerifiedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [SessionAccess] against its contract.
extension SessionAccessValidation on SessionAccess {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SessionAccessSchema.validate(toJson());
}

/// Validator for [SessionRevokedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SessionRevokedPayloadSchema {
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
    if (json.containsKey('sessionId')) {
      final value121 = json['sessionId'];
      if (value121 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sessionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value121)) {
          addFieldError(
            errors,
            joinPath(path, 'sessionId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sessionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('userId')) {
      final value122 = json['userId'];
      if (value122 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value122)) {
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
    if (json.containsKey('tenantId')) {
      final value123 = json['tenantId'];
      if (value123 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value123)) {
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
      final value124 = json['reason'];
      if (value124 is! String ||
          !const <String>{
            'logout',
            'user_action',
            'password_changed',
            'admin_action',
            'compromised',
            'guest_claimed',
          }.contains(value124)) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('revokedAt')) {
      final value125 = json['revokedAt'];
      if (value125 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'revokedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value125)) {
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

/// Validation of [SessionRevokedPayload] against its contract.
extension SessionRevokedPayloadValidation on SessionRevokedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SessionRevokedPayloadSchema.validate(toJson());
}

/// Validator for [TokensRevokedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TokensRevokedPayloadSchema {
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
    if (json.containsKey('scope')) {
      final value126 = json['scope'];
      if (value126 is! String ||
          !const <String>{'session', 'user', 'tenant'}.contains(value126)) {
        addFieldError(
          errors,
          joinPath(path, 'scope'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'scope'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('subjectId')) {
      final value127 = json['subjectId'];
      if (value127 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'subjectId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value127)) {
          addFieldError(
            errors,
            joinPath(path, 'subjectId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'subjectId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('revokedBefore')) {
      final value128 = json['revokedBefore'];
      if (value128 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'revokedBefore'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value128)) {
          addFieldError(
            errors,
            joinPath(path, 'revokedBefore'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'revokedBefore'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TokensRevokedPayload] against its contract.
extension TokensRevokedPayloadValidation on TokensRevokedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TokensRevokedPayloadSchema.validate(toJson());
}

/// Validator for [SignUpRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SignUpRequestSchema {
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
    if (json.containsKey('email')) {
      final value129 = json['email'];
      if (value129 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value129.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value129)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('password')) {
      final value130 = json['password'];
      if (value130 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'password'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value130.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'password'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value130.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'password'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'password'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('displayName')) {
      final value131 = json['displayName'];
      if (value131 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'displayName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value131.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value131.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'displayName'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('locale')) {
      final value132 = json['locale'];
      if (value132 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'locale'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value132.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value132.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern8.hasMatch(value132)) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'locale'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('invitationToken')) {
      final value133 = json['invitationToken'];
      if (value133 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'invitationToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value133.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'invitationToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value133.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'invitationToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'email',
        'password',
        'displayName',
        'locale',
        'invitationToken',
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

/// Validation of [SignUpRequest] against its contract.
extension SignUpRequestValidation on SignUpRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SignUpRequestSchema.validate(toJson());
}

/// Validator for [EmailVerificationRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EmailVerificationRequestSchema {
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
    if (json.containsKey('email')) {
      final value134 = json['email'];
      if (value134 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value134.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value134)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'email'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EmailVerificationRequest] against its contract.
extension EmailVerificationRequestValidation on EmailVerificationRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      EmailVerificationRequestSchema.validate(toJson());
}

/// Validator for [EmailVerificationConfirmRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EmailVerificationConfirmRequestSchema {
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
    if (json.containsKey('token')) {
      final value135 = json['token'];
      if (value135 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'token'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value135.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'token'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value135.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'token'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'token'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'token'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EmailVerificationConfirmRequest] against its contract.
extension EmailVerificationConfirmRequestValidation
    on EmailVerificationConfirmRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      EmailVerificationConfirmRequestSchema.validate(toJson());
}

/// Validator for [UserProfile] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UserProfileSchema {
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
      final value136 = json['id'];
      if (value136 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value136)) {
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
    if (json.containsKey('email')) {
      final value137 = json['email'];
      if (value137 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value137.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value137)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('emailVerifiedAt')) {
      final value138 = json['emailVerifiedAt'];
      if (value138 != null) {
        if (value138 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'emailVerifiedAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern2.hasMatch(value138)) {
            addFieldError(
              errors,
              joinPath(path, 'emailVerifiedAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'emailVerifiedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('displayName')) {
      final value139 = json['displayName'];
      if (value139 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'displayName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value139.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value139.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'displayName'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('locale')) {
      final value140 = json['locale'];
      if (value140 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'locale'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value140.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value140.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern8.hasMatch(value140)) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'locale'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value141 = json['status'];
      if (value141 is! String ||
          !const <String>{
            'pending_verification',
            'active',
            'suspended',
            'deleted',
          }.contains(value141)) {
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
    if (json.containsKey('homeTenantId')) {
      final value142 = json['homeTenantId'];
      if (value142 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'homeTenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value142)) {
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
    if (json.containsKey('lastTenantId')) {
      final value143 = json['lastTenantId'];
      if (value143 != null) {
        if (value143 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'lastTenantId'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern0.hasMatch(value143)) {
            addFieldError(
              errors,
              joinPath(path, 'lastTenantId'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'lastTenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [UserProfile] against its contract.
extension UserProfileValidation on UserProfile {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UserProfileSchema.validate(toJson());
}

/// Validator for [UpdateProfileRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UpdateProfileRequestSchema {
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
    if (json.containsKey('displayName')) {
      final value144 = json['displayName'];
      if (value144 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'displayName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value144.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value144.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('locale')) {
      final value145 = json['locale'];
      if (value145 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'locale'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value145.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value145.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern8.hasMatch(value145)) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'displayName', 'locale'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [UpdateProfileRequest] against its contract.
extension UpdateProfileRequestValidation on UpdateProfileRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UpdateProfileRequestSchema.validate(toJson());
}

/// Validator for [EmailChangeRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EmailChangeRequestSchema {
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
    if (json.containsKey('newEmail')) {
      final value146 = json['newEmail'];
      if (value146 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'newEmail'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value146.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'newEmail'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value146)) {
          addFieldError(
            errors,
            joinPath(path, 'newEmail'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'newEmail'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'newEmail'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EmailChangeRequest] against its contract.
extension EmailChangeRequestValidation on EmailChangeRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EmailChangeRequestSchema.validate(toJson());
}

/// Validator for [EmailChangeConfirmRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EmailChangeConfirmRequestSchema {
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
    if (json.containsKey('token')) {
      final value147 = json['token'];
      if (value147 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'token'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value147.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'token'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value147.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'token'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'token'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'token'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EmailChangeConfirmRequest] against its contract.
extension EmailChangeConfirmRequestValidation on EmailChangeConfirmRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      EmailChangeConfirmRequestSchema.validate(toJson());
}

/// Validator for [SuspendUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SuspendUserInputSchema {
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
      final value148 = json['userId'];
      if (value148 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value148)) {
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
    if (json.containsKey('reason')) {
      final value149 = json['reason'];
      if (value149 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value149.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value149.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'userId', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [SuspendUserInput] against its contract.
extension SuspendUserInputValidation on SuspendUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SuspendUserInputSchema.validate(toJson());
}

/// Validator for [ReactivateUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ReactivateUserInputSchema {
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
      final value150 = json['userId'];
      if (value150 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value150)) {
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
    for (final key in json.keys) {
      if (!const <String>{'userId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ReactivateUserInput] against its contract.
extension ReactivateUserInputValidation on ReactivateUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ReactivateUserInputSchema.validate(toJson());
}

/// Validator for [UserRpcResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UserRpcResultSchema {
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
      final value151 = json['userId'];
      if (value151 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value151)) {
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
    if (json.containsKey('status')) {
      final value152 = json['status'];
      if (value152 is! String ||
          !const <String>{
            'pending_verification',
            'active',
            'suspended',
            'deleted',
          }.contains(value152)) {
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
  }
}

/// Validation of [UserRpcResult] against its contract.
extension UserRpcResultValidation on UserRpcResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UserRpcResultSchema.validate(toJson());
}

/// Validator for [GetUserProfileInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class GetUserProfileInputSchema {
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
      final value153 = json['userId'];
      if (value153 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value153)) {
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
    for (final key in json.keys) {
      if (!const <String>{'userId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [GetUserProfileInput] against its contract.
extension GetUserProfileInputValidation on GetUserProfileInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => GetUserProfileInputSchema.validate(toJson());
}

/// Validator for [ChangePasswordRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ChangePasswordRequestSchema {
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
    if (json.containsKey('currentPassword')) {
      final value154 = json['currentPassword'];
      if (value154 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'currentPassword'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value154.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'currentPassword'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value154.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'currentPassword'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'currentPassword'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('newPassword')) {
      final value155 = json['newPassword'];
      if (value155 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'newPassword'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value155.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'newPassword'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value155.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'newPassword'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'newPassword'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'currentPassword', 'newPassword'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ChangePasswordRequest] against its contract.
extension ChangePasswordRequestValidation on ChangePasswordRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ChangePasswordRequestSchema.validate(toJson());
}

/// Validator for [SetFirstPasswordRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SetFirstPasswordRequestSchema {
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
    if (json.containsKey('newPassword')) {
      final value156 = json['newPassword'];
      if (value156 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'newPassword'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value156.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'newPassword'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value156.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'newPassword'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'newPassword'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'newPassword'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [SetFirstPasswordRequest] against its contract.
extension SetFirstPasswordRequestValidation on SetFirstPasswordRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      SetFirstPasswordRequestSchema.validate(toJson());
}

/// Validator for [PasswordResetRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PasswordResetRequestSchema {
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
    if (json.containsKey('email')) {
      final value157 = json['email'];
      if (value157 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value157.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value157)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'email'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [PasswordResetRequest] against its contract.
extension PasswordResetRequestValidation on PasswordResetRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PasswordResetRequestSchema.validate(toJson());
}

/// Validator for [PasswordResetConfirmRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PasswordResetConfirmRequestSchema {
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
    if (json.containsKey('token')) {
      final value158 = json['token'];
      if (value158 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'token'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value158.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'token'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value158.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'token'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'token'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('newPassword')) {
      final value159 = json['newPassword'];
      if (value159 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'newPassword'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value159.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'newPassword'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value159.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'newPassword'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'newPassword'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'token', 'newPassword'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [PasswordResetConfirmRequest] against its contract.
extension PasswordResetConfirmRequestValidation on PasswordResetConfirmRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      PasswordResetConfirmRequestSchema.validate(toJson());
}

/// Validator for [RemoveDeviceRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RemoveDeviceRequestSchema {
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
    if (json.containsKey('deviceId')) {
      final value160 = json['deviceId'];
      if (value160 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value160)) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'deviceId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RemoveDeviceRequest] against its contract.
extension RemoveDeviceRequestValidation on RemoveDeviceRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RemoveDeviceRequestSchema.validate(toJson());
}

/// Validator for [UntrustDeviceRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UntrustDeviceRequestSchema {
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
    if (json.containsKey('deviceId')) {
      final value161 = json['deviceId'];
      if (value161 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value161)) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'deviceId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [UntrustDeviceRequest] against its contract.
extension UntrustDeviceRequestValidation on UntrustDeviceRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UntrustDeviceRequestSchema.validate(toJson());
}

/// Validator for [PushTokenRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PushTokenRequestSchema {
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
    if (json.containsKey('pushToken')) {
      final value162 = json['pushToken'];
      if (value162 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'pushToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value162.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'pushToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value162.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'pushToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'pushToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'pushToken'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [PushTokenRequest] against its contract.
extension PushTokenRequestValidation on PushTokenRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PushTokenRequestSchema.validate(toJson());
}

/// Validator for [PullDeviceApprovalsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PullDeviceApprovalsRequestSchema {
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
    if (json.containsKey('deviceId')) {
      final value163 = json['deviceId'];
      if (value163 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value163.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value163.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('timestamp')) {
      final value164 = json['timestamp'];
      if (value164 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'timestamp'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value164)) {
          addFieldError(
            errors,
            joinPath(path, 'timestamp'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'timestamp'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('nonce')) {
      final value165 = json['nonce'];
      if (value165 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'nonce'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value165.length < 16) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value165.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value165)) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'nonce'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('signature')) {
      final value166 = json['signature'];
      if (value166 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'signature'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value166.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'signature'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value166.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'signature'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value166)) {
          addFieldError(
            errors,
            joinPath(path, 'signature'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'signature'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'deviceId',
        'timestamp',
        'nonce',
        'signature',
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

/// Validation of [PullDeviceApprovalsRequest] against its contract.
extension PullDeviceApprovalsRequestValidation on PullDeviceApprovalsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      PullDeviceApprovalsRequestSchema.validate(toJson());
}

/// Validator for [DenyDeviceApprovalRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DenyDeviceApprovalRequestSchema {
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
    if (json.containsKey('challengeId')) {
      final value167 = json['challengeId'];
      if (value167 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'challengeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value167)) {
          addFieldError(
            errors,
            joinPath(path, 'challengeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'challengeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('deviceId')) {
      final value168 = json['deviceId'];
      if (value168 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value168.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value168.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('timestamp')) {
      final value169 = json['timestamp'];
      if (value169 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'timestamp'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value169)) {
          addFieldError(
            errors,
            joinPath(path, 'timestamp'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'timestamp'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('nonce')) {
      final value170 = json['nonce'];
      if (value170 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'nonce'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value170.length < 16) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value170.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value170)) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'nonce'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('signature')) {
      final value171 = json['signature'];
      if (value171 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'signature'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value171.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'signature'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value171.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'signature'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value171)) {
          addFieldError(
            errors,
            joinPath(path, 'signature'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'signature'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'challengeId',
        'deviceId',
        'timestamp',
        'nonce',
        'signature',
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

/// Validation of [DenyDeviceApprovalRequest] against its contract.
extension DenyDeviceApprovalRequestValidation on DenyDeviceApprovalRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      DenyDeviceApprovalRequestSchema.validate(toJson());
}

/// Validator for [ApprovalContext] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ApprovalContextSchema {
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
    if (json.containsKey('browser')) {
      final value172 = json['browser'];
      if (value172 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'browser'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value172.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'browser'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value172.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'browser'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('os')) {
      final value173 = json['os'];
      if (value173 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'os'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value173.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'os'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value173.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'os'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('ip')) {
      final value174 = json['ip'];
      if (value174 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ip'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value174.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'ip'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value174.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'ip'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('city')) {
      final value175 = json['city'];
      if (value175 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'city'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value175.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'city'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value175.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'city'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
  }
}

/// Validation of [ApprovalContext] against its contract.
extension ApprovalContextValidation on ApprovalContext {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ApprovalContextSchema.validate(toJson());
}

/// Validator for [DeviceApproval] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeviceApprovalSchema {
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
    if (json.containsKey('challengeId')) {
      final value176 = json['challengeId'];
      if (value176 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'challengeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value176)) {
          addFieldError(
            errors,
            joinPath(path, 'challengeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'challengeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('code')) {
      final value177 = json['code'];
      if (value177 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'code'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value177.length < 6) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value177.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooLong.code,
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
    if (json.containsKey('requestedAt')) {
      final value178 = json['requestedAt'];
      if (value178 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'requestedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value178)) {
          addFieldError(
            errors,
            joinPath(path, 'requestedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'requestedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('expiresAt')) {
      final value179 = json['expiresAt'];
      if (value179 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value179)) {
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
    if (json.containsKey('context')) {
      final value180 = json['context'];
      ApprovalContextSchema.check(
        value180,
        joinPath(path, 'context'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'context'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [DeviceApproval] against its contract.
extension DeviceApprovalValidation on DeviceApproval {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeviceApprovalSchema.validate(toJson());
}

/// Validator for [DeviceApprovals] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeviceApprovalsSchema {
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
    if (json.containsKey('approvals')) {
      final value181 = json['approvals'];
      if (value181 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'approvals'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value181.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'approvals'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i182 = 0; i182 < value181.length; i182++) {
          final item183 = value181[i182];
          DeviceApprovalSchema.check(
            item183,
            joinPath(joinPath(path, 'approvals'), '$i182'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'approvals'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [DeviceApprovals] against its contract.
extension DeviceApprovalsValidation on DeviceApprovals {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeviceApprovalsSchema.validate(toJson());
}

/// Validator for [TotpEnrollment] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TotpEnrollmentSchema {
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
    if (json.containsKey('secret')) {
      final value184 = json['secret'];
      if (value184 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'secret'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value184.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'secret'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value184.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'secret'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'secret'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('otpauthUri')) {
      final value185 = json['otpauthUri'];
      if (value185 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'otpauthUri'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value185.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'otpauthUri'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value185.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'otpauthUri'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'otpauthUri'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TotpEnrollment] against its contract.
extension TotpEnrollmentValidation on TotpEnrollment {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TotpEnrollmentSchema.validate(toJson());
}

/// Validator for [TotpConfirmRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TotpConfirmRequestSchema {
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
    if (json.containsKey('code')) {
      final value186 = json['code'];
      if (value186 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'code'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value186.length < 6) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value186.length > 8) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern9.hasMatch(value186)) {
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
      if (!const <String>{'code'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [TotpConfirmRequest] against its contract.
extension TotpConfirmRequestValidation on TotpConfirmRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TotpConfirmRequestSchema.validate(toJson());
}

/// Validator for [RecoveryCodes] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RecoveryCodesSchema {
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
    if (json.containsKey('codes')) {
      final value187 = json['codes'];
      if (value187 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'codes'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value187.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'codes'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i188 = 0; i188 < value187.length; i188++) {
          final item189 = value187[i188];
          if (item189 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'codes'), '$i188'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item189.length < 8) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'codes'), '$i188'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item189.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'codes'), '$i188'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'codes'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [RecoveryCodes] against its contract.
extension RecoveryCodesValidation on RecoveryCodes {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RecoveryCodesSchema.validate(toJson());
}

/// Validator for [MfaRecoveryStartRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MfaRecoveryStartRequestSchema {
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
    if (json.containsKey('mfaToken')) {
      final value190 = json['mfaToken'];
      if (value190 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value190.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value190.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'mfaToken'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [MfaRecoveryStartRequest] against its contract.
extension MfaRecoveryStartRequestValidation on MfaRecoveryStartRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      MfaRecoveryStartRequestSchema.validate(toJson());
}

/// Validator for [MfaRecoveryStarted] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MfaRecoveryStartedSchema {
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
    if (json.containsKey('availableAt')) {
      final value191 = json['availableAt'];
      if (value191 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'availableAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value191)) {
          addFieldError(
            errors,
            joinPath(path, 'availableAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'availableAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [MfaRecoveryStarted] against its contract.
extension MfaRecoveryStartedValidation on MfaRecoveryStarted {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MfaRecoveryStartedSchema.validate(toJson());
}

/// Validator for [MfaRecoveryConfirmRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MfaRecoveryConfirmRequestSchema {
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
    if (json.containsKey('mfaToken')) {
      final value192 = json['mfaToken'];
      if (value192 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value192.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value192.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('token')) {
      final value193 = json['token'];
      if (value193 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'token'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value193.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'token'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value193.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'token'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'token'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('devicePublicKey')) {
      final value194 = json['devicePublicKey'];
      if (value194 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'devicePublicKey'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value194.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'devicePublicKey'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value194.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'devicePublicKey'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value194)) {
          addFieldError(
            errors,
            joinPath(path, 'devicePublicKey'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'mfaToken',
        'token',
        'devicePublicKey',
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

/// Validation of [MfaRecoveryConfirmRequest] against its contract.
extension MfaRecoveryConfirmRequestValidation on MfaRecoveryConfirmRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      MfaRecoveryConfirmRequestSchema.validate(toJson());
}

/// Validator for [PasskeyOptions] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PasskeyOptionsSchema {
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
    if (json.containsKey('challengeId')) {
      final value195 = json['challengeId'];
      if (value195 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'challengeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value195)) {
          addFieldError(
            errors,
            joinPath(path, 'challengeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'challengeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('optionsJson')) {
      final value196 = json['optionsJson'];
      if (value196 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'optionsJson'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value196.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'optionsJson'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value196.length > 8192) {
          addFieldError(
            errors,
            joinPath(path, 'optionsJson'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value196)) {
          addFieldError(
            errors,
            joinPath(path, 'optionsJson'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'optionsJson'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [PasskeyOptions] against its contract.
extension PasskeyOptionsValidation on PasskeyOptions {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PasskeyOptionsSchema.validate(toJson());
}

/// Validator for [PasskeySignInVerifyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PasskeySignInVerifyRequestSchema {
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
    if (json.containsKey('challengeId')) {
      final value197 = json['challengeId'];
      if (value197 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'challengeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value197)) {
          addFieldError(
            errors,
            joinPath(path, 'challengeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'challengeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('credentialJson')) {
      final value198 = json['credentialJson'];
      if (value198 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'credentialJson'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value198.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value198.length > 16384) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value198)) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'credentialJson'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('device')) {
      final value199 = json['device'];
      DeviceSignatureFieldsSchema.check(
        value199,
        joinPath(path, 'device'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'challengeId',
        'credentialJson',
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

/// Validation of [PasskeySignInVerifyRequest] against its contract.
extension PasskeySignInVerifyRequestValidation on PasskeySignInVerifyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      PasskeySignInVerifyRequestSchema.validate(toJson());
}

/// Validator for [PasskeyMfaOptionsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PasskeyMfaOptionsRequestSchema {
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
    if (json.containsKey('mfaToken')) {
      final value200 = json['mfaToken'];
      if (value200 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value200.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value200.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'mfaToken'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [PasskeyMfaOptionsRequest] against its contract.
extension PasskeyMfaOptionsRequestValidation on PasskeyMfaOptionsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      PasskeyMfaOptionsRequestSchema.validate(toJson());
}

/// Validator for [PasskeyMfaVerifyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PasskeyMfaVerifyRequestSchema {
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
    if (json.containsKey('mfaToken')) {
      final value201 = json['mfaToken'];
      if (value201 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value201.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value201.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('challengeId')) {
      final value202 = json['challengeId'];
      if (value202 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'challengeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value202)) {
          addFieldError(
            errors,
            joinPath(path, 'challengeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'challengeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('credentialJson')) {
      final value203 = json['credentialJson'];
      if (value203 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'credentialJson'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value203.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value203.length > 16384) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value203)) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'credentialJson'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('devicePublicKey')) {
      final value204 = json['devicePublicKey'];
      if (value204 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'devicePublicKey'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value204.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'devicePublicKey'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value204.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'devicePublicKey'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value204)) {
          addFieldError(
            errors,
            joinPath(path, 'devicePublicKey'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'mfaToken',
        'challengeId',
        'credentialJson',
        'devicePublicKey',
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

/// Validation of [PasskeyMfaVerifyRequest] against its contract.
extension PasskeyMfaVerifyRequestValidation on PasskeyMfaVerifyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      PasskeyMfaVerifyRequestSchema.validate(toJson());
}

/// Validator for [PasskeyStepUpOptionsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PasskeyStepUpOptionsRequestSchema {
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
    if (json.containsKey('mfaToken')) {
      final value205 = json['mfaToken'];
      if (value205 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value205.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value205.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'mfaToken'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [PasskeyStepUpOptionsRequest] against its contract.
extension PasskeyStepUpOptionsRequestValidation on PasskeyStepUpOptionsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      PasskeyStepUpOptionsRequestSchema.validate(toJson());
}

/// Validator for [PasskeyStepUpVerifyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PasskeyStepUpVerifyRequestSchema {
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
    if (json.containsKey('mfaToken')) {
      final value206 = json['mfaToken'];
      if (value206 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'mfaToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value206.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value206.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'mfaToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'mfaToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('challengeId')) {
      final value207 = json['challengeId'];
      if (value207 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'challengeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value207)) {
          addFieldError(
            errors,
            joinPath(path, 'challengeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'challengeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('credentialJson')) {
      final value208 = json['credentialJson'];
      if (value208 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'credentialJson'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value208.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value208.length > 16384) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value208)) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'credentialJson'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'mfaToken',
        'challengeId',
        'credentialJson',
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

/// Validation of [PasskeyStepUpVerifyRequest] against its contract.
extension PasskeyStepUpVerifyRequestValidation on PasskeyStepUpVerifyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      PasskeyStepUpVerifyRequestSchema.validate(toJson());
}

/// Validator for [PasskeySummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PasskeySummarySchema {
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
      final value209 = json['id'];
      if (value209 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value209)) {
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
    if (json.containsKey('name')) {
      final value210 = json['name'];
      if (value210 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value210.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value210.length > 120) {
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
    if (json.containsKey('createdAt')) {
      final value211 = json['createdAt'];
      if (value211 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value211)) {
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
    if (json.containsKey('lastUsedAt')) {
      final value212 = json['lastUsedAt'];
      if (value212 != null) {
        if (value212 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'lastUsedAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern2.hasMatch(value212)) {
            addFieldError(
              errors,
              joinPath(path, 'lastUsedAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'lastUsedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('backedUp')) {
      final value213 = json['backedUp'];
      if (value213 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'backedUp'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'backedUp'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [PasskeySummary] against its contract.
extension PasskeySummaryValidation on PasskeySummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PasskeySummarySchema.validate(toJson());
}

/// Validator for [PasskeyPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PasskeyPageSchema {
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
      final value214 = json['items'];
      if (value214 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value214.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i215 = 0; i215 < value214.length; i215++) {
          final item216 = value214[i215];
          PasskeySummarySchema.check(
            item216,
            joinPath(joinPath(path, 'items'), '$i215'),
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
      final value217 = json['nextCursor'];
      if (value217 != null) {
        if (value217 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value217.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value217.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value217)) {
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

/// Validation of [PasskeyPage] against its contract.
extension PasskeyPageValidation on PasskeyPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PasskeyPageSchema.validate(toJson());
}

/// Validator for [RegisterPasskeyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RegisterPasskeyRequestSchema {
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
    if (json.containsKey('challengeId')) {
      final value218 = json['challengeId'];
      if (value218 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'challengeId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value218)) {
          addFieldError(
            errors,
            joinPath(path, 'challengeId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'challengeId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('credentialJson')) {
      final value219 = json['credentialJson'];
      if (value219 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'credentialJson'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value219.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value219.length > 16384) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value219)) {
          addFieldError(
            errors,
            joinPath(path, 'credentialJson'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'credentialJson'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value220 = json['name'];
      if (value220 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value220.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value220.length > 120) {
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
    for (final key in json.keys) {
      if (!const <String>{
        'challengeId',
        'credentialJson',
        'name',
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

/// Validation of [RegisterPasskeyRequest] against its contract.
extension RegisterPasskeyRequestValidation on RegisterPasskeyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RegisterPasskeyRequestSchema.validate(toJson());
}

/// Validator for [RemovePasskeyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RemovePasskeyRequestSchema {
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
    if (json.containsKey('passkeyId')) {
      final value221 = json['passkeyId'];
      if (value221 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'passkeyId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value221)) {
          addFieldError(
            errors,
            joinPath(path, 'passkeyId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'passkeyId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'passkeyId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RemovePasskeyRequest] against its contract.
extension RemovePasskeyRequestValidation on RemovePasskeyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RemovePasskeyRequestSchema.validate(toJson());
}

/// Validator for [TenantSummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantSummarySchema {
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
      final value222 = json['id'];
      if (value222 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value222)) {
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
    if (json.containsKey('slug')) {
      final value223 = json['slug'];
      if (value223 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'slug'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value223.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value223.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value223)) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'slug'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value224 = json['name'];
      if (value224 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value224.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value224.length > 120) {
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
    if (json.containsKey('region')) {
      final value225 = json['region'];
      if (value225 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value225.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value225.length > 32) {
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
    if (json.containsKey('kind')) {
      final value226 = json['kind'];
      if (value226 is! String ||
          !const <String>{
            'organization',
            'shared_customers',
            'platform',
          }.contains(value226)) {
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
    if (json.containsKey('status')) {
      final value227 = json['status'];
      if (value227 is! String ||
          !const <String>{
            'provisioning',
            'active',
            'suspended',
            'deleting',
          }.contains(value227)) {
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
    if (json.containsKey('customerSignUp')) {
      final value228 = json['customerSignUp'];
      if (value228 is! String ||
          !const <String>{'closed', 'open'}.contains(value228)) {
        addFieldError(
          errors,
          joinPath(path, 'customerSignUp'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerSignUp'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('customerGuests')) {
      final value229 = json['customerGuests'];
      if (value229 is! String ||
          !const <String>{'closed', 'open'}.contains(value229)) {
        addFieldError(
          errors,
          joinPath(path, 'customerGuests'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerGuests'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('customerGuestRetentionDays')) {
      final value230 = json['customerGuestRetentionDays'];
      if (value230 != null) {
        if (value230 is! num ||
            !value230.isFinite ||
            value230 != value230.roundToDouble()) {
          addFieldError(
            errors,
            joinPath(path, 'customerGuestRetentionDays'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value230 < 1) {
            addFieldError(
              errors,
              joinPath(path, 'customerGuestRetentionDays'),
              PlatformErrorCode.validationTooSmall.code,
            );
          }
          if (value230 > 3650) {
            addFieldError(
              errors,
              joinPath(path, 'customerGuestRetentionDays'),
              PlatformErrorCode.validationTooLarge.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerGuestRetentionDays'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TenantSummary] against its contract.
extension TenantSummaryValidation on TenantSummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantSummarySchema.validate(toJson());
}

/// Validator for [TenantListItem] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantListItemSchema {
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
      final value231 = json['id'];
      if (value231 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value231)) {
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
    if (json.containsKey('slug')) {
      final value232 = json['slug'];
      if (value232 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'slug'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value232.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value232.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value232)) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'slug'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value233 = json['name'];
      if (value233 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value233.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value233.length > 120) {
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
    if (json.containsKey('region')) {
      final value234 = json['region'];
      if (value234 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value234.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value234.length > 32) {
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
    if (json.containsKey('kind')) {
      final value235 = json['kind'];
      if (value235 is! String ||
          !const <String>{
            'organization',
            'shared_customers',
            'platform',
          }.contains(value235)) {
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
    if (json.containsKey('status')) {
      final value236 = json['status'];
      if (value236 is! String ||
          !const <String>{
            'provisioning',
            'active',
            'suspended',
            'deleting',
          }.contains(value236)) {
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
    if (json.containsKey('customerSignUp')) {
      final value237 = json['customerSignUp'];
      if (value237 is! String ||
          !const <String>{'closed', 'open'}.contains(value237)) {
        addFieldError(
          errors,
          joinPath(path, 'customerSignUp'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerSignUp'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('customerGuests')) {
      final value238 = json['customerGuests'];
      if (value238 is! String ||
          !const <String>{'closed', 'open'}.contains(value238)) {
        addFieldError(
          errors,
          joinPath(path, 'customerGuests'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerGuests'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('customerGuestRetentionDays')) {
      final value239 = json['customerGuestRetentionDays'];
      if (value239 != null) {
        if (value239 is! num ||
            !value239.isFinite ||
            value239 != value239.roundToDouble()) {
          addFieldError(
            errors,
            joinPath(path, 'customerGuestRetentionDays'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value239 < 1) {
            addFieldError(
              errors,
              joinPath(path, 'customerGuestRetentionDays'),
              PlatformErrorCode.validationTooSmall.code,
            );
          }
          if (value239 > 3650) {
            addFieldError(
              errors,
              joinPath(path, 'customerGuestRetentionDays'),
              PlatformErrorCode.validationTooLarge.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerGuestRetentionDays'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value240 = json['createdAt'];
      if (value240 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value240)) {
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

/// Validation of [TenantListItem] against its contract.
extension TenantListItemValidation on TenantListItem {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantListItemSchema.validate(toJson());
}

/// Validator for [TenantListPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantListPageSchema {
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
      final value241 = json['items'];
      if (value241 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value241.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i242 = 0; i242 < value241.length; i242++) {
          final item243 = value241[i242];
          TenantListItemSchema.check(
            item243,
            joinPath(joinPath(path, 'items'), '$i242'),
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
      final value244 = json['nextCursor'];
      if (value244 != null) {
        if (value244 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value244.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value244.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value244)) {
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
      final value245 = json['partial'];
      if (value245 is! bool) {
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

/// Validation of [TenantListPage] against its contract.
extension TenantListPageValidation on TenantListPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantListPageSchema.validate(toJson());
}

/// Validator for [ListTenantsInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListTenantsInputSchema {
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
      final value246 = json['status'];
      if (value246 is! String ||
          !const <String>{
            'provisioning',
            'active',
            'suspended',
            'deleting',
          }.contains(value246)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    }
    if (json.containsKey('search')) {
      final value247 = json['search'];
      if (value247 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'search'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value247.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'search'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value247.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'search'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('limit')) {
      final value248 = json['limit'];
      if (value248 is! num ||
          !value248.isFinite ||
          value248 != value248.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'limit'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value248 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value248 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    if (json.containsKey('after')) {
      final value249 = json['after'];
      if (value249 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'after'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value249.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value249.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value249)) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'status', 'search', 'limit', 'after'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ListTenantsInput] against its contract.
extension ListTenantsInputValidation on ListTenantsInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ListTenantsInputSchema.validate(toJson());
}

/// Validator for [CreateTenantRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateTenantRequestSchema {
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
    if (json.containsKey('slug')) {
      final value250 = json['slug'];
      if (value250 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'slug'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value250.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value250.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value250)) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'slug'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value251 = json['name'];
      if (value251 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value251.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value251.length > 120) {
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
    if (json.containsKey('region')) {
      final value252 = json['region'];
      if (value252 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value252.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value252.length > 32) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'slug', 'name', 'region'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CreateTenantRequest] against its contract.
extension CreateTenantRequestValidation on CreateTenantRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CreateTenantRequestSchema.validate(toJson());
}

/// Validator for [UpdateTenantRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UpdateTenantRequestSchema {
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
      final value253 = json['name'];
      if (value253 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value253.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value253.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('customerSignUp')) {
      final value254 = json['customerSignUp'];
      if (value254 is! String ||
          !const <String>{'closed', 'open'}.contains(value254)) {
        addFieldError(
          errors,
          joinPath(path, 'customerSignUp'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    }
    if (json.containsKey('customerGuests')) {
      final value255 = json['customerGuests'];
      if (value255 is! String ||
          !const <String>{'closed', 'open'}.contains(value255)) {
        addFieldError(
          errors,
          joinPath(path, 'customerGuests'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    }
    if (json.containsKey('customerGuestRetentionDays')) {
      final value256 = json['customerGuestRetentionDays'];
      if (value256 != null) {
        if (value256 is! num ||
            !value256.isFinite ||
            value256 != value256.roundToDouble()) {
          addFieldError(
            errors,
            joinPath(path, 'customerGuestRetentionDays'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value256 < 1) {
            addFieldError(
              errors,
              joinPath(path, 'customerGuestRetentionDays'),
              PlatformErrorCode.validationTooSmall.code,
            );
          }
          if (value256 > 3650) {
            addFieldError(
              errors,
              joinPath(path, 'customerGuestRetentionDays'),
              PlatformErrorCode.validationTooLarge.code,
            );
          }
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'name',
        'customerSignUp',
        'customerGuests',
        'customerGuestRetentionDays',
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

/// Validation of [UpdateTenantRequest] against its contract.
extension UpdateTenantRequestValidation on UpdateTenantRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UpdateTenantRequestSchema.validate(toJson());
}

/// Validator for [MyTenantSummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MyTenantSummarySchema {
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
      final value257 = json['id'];
      if (value257 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value257)) {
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
    if (json.containsKey('slug')) {
      final value258 = json['slug'];
      if (value258 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'slug'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value258.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value258.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value258)) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'slug'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value259 = json['name'];
      if (value259 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value259.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value259.length > 120) {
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
    if (json.containsKey('kind')) {
      final value260 = json['kind'];
      if (value260 is! String ||
          !const <String>{
            'organization',
            'shared_customers',
            'platform',
          }.contains(value260)) {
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
    if (json.containsKey('status')) {
      final value261 = json['status'];
      if (value261 is! String ||
          !const <String>{
            'provisioning',
            'active',
            'suspended',
            'deleting',
          }.contains(value261)) {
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
    if (json.containsKey('joinedAt')) {
      final value262 = json['joinedAt'];
      if (value262 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'joinedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value262)) {
          addFieldError(
            errors,
            joinPath(path, 'joinedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'joinedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [MyTenantSummary] against its contract.
extension MyTenantSummaryValidation on MyTenantSummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MyTenantSummarySchema.validate(toJson());
}

/// Validator for [MyTenantPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MyTenantPageSchema {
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
      final value263 = json['items'];
      if (value263 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value263.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i264 = 0; i264 < value263.length; i264++) {
          final item265 = value263[i264];
          MyTenantSummarySchema.check(
            item265,
            joinPath(joinPath(path, 'items'), '$i264'),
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
      final value266 = json['nextCursor'];
      if (value266 != null) {
        if (value266 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value266.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value266.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value266)) {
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

/// Validation of [MyTenantPage] against its contract.
extension MyTenantPageValidation on MyTenantPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MyTenantPageSchema.validate(toJson());
}

/// Validator for [SwitchTenantRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SwitchTenantRequestSchema {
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
      final value267 = json['tenantId'];
      if (value267 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value267)) {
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

/// Validation of [SwitchTenantRequest] against its contract.
extension SwitchTenantRequestValidation on SwitchTenantRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SwitchTenantRequestSchema.validate(toJson());
}

/// Validator for [TenantRpcResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantRpcResultSchema {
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
      final value268 = json['tenantId'];
      if (value268 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value268)) {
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
      final value269 = json['status'];
      if (value269 is! String ||
          !const <String>{
            'provisioning',
            'active',
            'suspended',
            'deleting',
          }.contains(value269)) {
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
  }
}

/// Validation of [TenantRpcResult] against its contract.
extension TenantRpcResultValidation on TenantRpcResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantRpcResultSchema.validate(toJson());
}

/// Validator for [CreateTenantInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateTenantInputSchema {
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
      final value270 = json['tenantId'];
      if (value270 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value270)) {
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
    if (json.containsKey('slug')) {
      final value271 = json['slug'];
      if (value271 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'slug'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value271.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value271.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value271)) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'slug'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value272 = json['name'];
      if (value272 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value272.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value272.length > 120) {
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
    if (json.containsKey('region')) {
      final value273 = json['region'];
      if (value273 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value273.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value273.length > 32) {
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
    if (json.containsKey('kind')) {
      final value274 = json['kind'];
      if (value274 is! String ||
          !const <String>{
            'organization',
            'shared_customers',
            'platform',
          }.contains(value274)) {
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
    if (json.containsKey('ownerUserId')) {
      final value275 = json['ownerUserId'];
      if (value275 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ownerUserId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value275)) {
          addFieldError(
            errors,
            joinPath(path, 'ownerUserId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'ownerUserId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenantId',
        'slug',
        'name',
        'region',
        'kind',
        'ownerUserId',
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

/// Validation of [CreateTenantInput] against its contract.
extension CreateTenantInputValidation on CreateTenantInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CreateTenantInputSchema.validate(toJson());
}

/// Validator for [TenantRefInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantRefInputSchema {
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
      final value276 = json['tenantId'];
      if (value276 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value276)) {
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

/// Validation of [TenantRefInput] against its contract.
extension TenantRefInputValidation on TenantRefInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantRefInputSchema.validate(toJson());
}

/// Validator for [ReactivateTenantInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ReactivateTenantInputSchema {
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
      final value277 = json['tenantId'];
      if (value277 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value277)) {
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
      final value278 = json['reason'];
      if (value278 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value278.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value278.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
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

/// Validation of [ReactivateTenantInput] against its contract.
extension ReactivateTenantInputValidation on ReactivateTenantInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ReactivateTenantInputSchema.validate(toJson());
}

/// Validator for [SuspendTenantInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SuspendTenantInputSchema {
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
      final value279 = json['tenantId'];
      if (value279 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value279)) {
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
      final value280 = json['reason'];
      if (value280 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value280.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value280.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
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

/// Validation of [SuspendTenantInput] against its contract.
extension SuspendTenantInputValidation on SuspendTenantInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SuspendTenantInputSchema.validate(toJson());
}

/// Validator for [MemberSummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MemberSummarySchema {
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
      final value281 = json['userId'];
      if (value281 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value281)) {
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
    if (json.containsKey('email')) {
      final value282 = json['email'];
      if (value282 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value282.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value282)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('displayName')) {
      final value283 = json['displayName'];
      if (value283 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'displayName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value283.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value283.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'displayName'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('groupIds')) {
      final value284 = json['groupIds'];
      if (value284 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groupIds'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value284.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'groupIds'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i285 = 0; i285 < value284.length; i285++) {
          final item286 = value284[i285];
          if (item286 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groupIds'), '$i285'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (!_pattern0.hasMatch(item286)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groupIds'), '$i285'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupIds'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('joinedAt')) {
      final value287 = json['joinedAt'];
      if (value287 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'joinedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value287)) {
          addFieldError(
            errors,
            joinPath(path, 'joinedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'joinedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [MemberSummary] against its contract.
extension MemberSummaryValidation on MemberSummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MemberSummarySchema.validate(toJson());
}

/// Validator for [MemberPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MemberPageSchema {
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
      final value288 = json['items'];
      if (value288 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value288.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i289 = 0; i289 < value288.length; i289++) {
          final item290 = value288[i289];
          MemberSummarySchema.check(
            item290,
            joinPath(joinPath(path, 'items'), '$i289'),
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
      final value291 = json['nextCursor'];
      if (value291 != null) {
        if (value291 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value291.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value291.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value291)) {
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

/// Validation of [MemberPage] against its contract.
extension MemberPageValidation on MemberPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MemberPageSchema.validate(toJson());
}

/// Validator for [RemoveMemberRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RemoveMemberRequestSchema {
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
      final value292 = json['userId'];
      if (value292 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value292)) {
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
    for (final key in json.keys) {
      if (!const <String>{'userId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RemoveMemberRequest] against its contract.
extension RemoveMemberRequestValidation on RemoveMemberRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RemoveMemberRequestSchema.validate(toJson());
}

/// Validator for [SetMemberGroupsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SetMemberGroupsRequestSchema {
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
      final value293 = json['userId'];
      if (value293 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value293)) {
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
    if (json.containsKey('groupIds')) {
      final value294 = json['groupIds'];
      if (value294 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groupIds'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value294.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'groupIds'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i295 = 0; i295 < value294.length; i295++) {
          final item296 = value294[i295];
          if (item296 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groupIds'), '$i295'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (!_pattern0.hasMatch(item296)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groupIds'), '$i295'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupIds'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'userId', 'groupIds'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [SetMemberGroupsRequest] against its contract.
extension SetMemberGroupsRequestValidation on SetMemberGroupsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      SetMemberGroupsRequestSchema.validate(toJson());
}

/// Validator for [GroupSummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class GroupSummarySchema {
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
      final value297 = json['id'];
      if (value297 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value297)) {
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
    if (json.containsKey('name')) {
      final value298 = json['name'];
      if (value298 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value298.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value298.length > 80) {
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
    if (json.containsKey('system')) {
      final value299 = json['system'];
      if (value299 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'system'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'system'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('roleIds')) {
      final value300 = json['roleIds'];
      if (value300 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'roleIds'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value300.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'roleIds'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i301 = 0; i301 < value300.length; i301++) {
          final item302 = value300[i301];
          if (item302 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'roleIds'), '$i301'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (!_pattern0.hasMatch(item302)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roleIds'), '$i301'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'roleIds'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('memberCount')) {
      final value303 = json['memberCount'];
      if (value303 is! num ||
          !value303.isFinite ||
          value303 != value303.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'memberCount'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value303 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'memberCount'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value303 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'memberCount'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'memberCount'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [GroupSummary] against its contract.
extension GroupSummaryValidation on GroupSummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => GroupSummarySchema.validate(toJson());
}

/// Validator for [GroupPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class GroupPageSchema {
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
      final value304 = json['items'];
      if (value304 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value304.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i305 = 0; i305 < value304.length; i305++) {
          final item306 = value304[i305];
          GroupSummarySchema.check(
            item306,
            joinPath(joinPath(path, 'items'), '$i305'),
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
      final value307 = json['nextCursor'];
      if (value307 != null) {
        if (value307 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value307.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value307.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value307)) {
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

/// Validation of [GroupPage] against its contract.
extension GroupPageValidation on GroupPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => GroupPageSchema.validate(toJson());
}

/// Validator for [CreateGroupRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateGroupRequestSchema {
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
      final value308 = json['name'];
      if (value308 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value308.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value308.length > 80) {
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
    for (final key in json.keys) {
      if (!const <String>{'name'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CreateGroupRequest] against its contract.
extension CreateGroupRequestValidation on CreateGroupRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CreateGroupRequestSchema.validate(toJson());
}

/// Validator for [UpdateGroupRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UpdateGroupRequestSchema {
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
    if (json.containsKey('groupId')) {
      final value309 = json['groupId'];
      if (value309 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'groupId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value309)) {
          addFieldError(
            errors,
            joinPath(path, 'groupId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value310 = json['name'];
      if (value310 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value310.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value310.length > 80) {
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
    for (final key in json.keys) {
      if (!const <String>{'groupId', 'name'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [UpdateGroupRequest] against its contract.
extension UpdateGroupRequestValidation on UpdateGroupRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UpdateGroupRequestSchema.validate(toJson());
}

/// Validator for [DeleteGroupRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeleteGroupRequestSchema {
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
    if (json.containsKey('groupId')) {
      final value311 = json['groupId'];
      if (value311 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'groupId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value311)) {
          addFieldError(
            errors,
            joinPath(path, 'groupId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'groupId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeleteGroupRequest] against its contract.
extension DeleteGroupRequestValidation on DeleteGroupRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeleteGroupRequestSchema.validate(toJson());
}

/// Validator for [SetGroupRolesRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SetGroupRolesRequestSchema {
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
    if (json.containsKey('groupId')) {
      final value312 = json['groupId'];
      if (value312 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'groupId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value312)) {
          addFieldError(
            errors,
            joinPath(path, 'groupId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('roleIds')) {
      final value313 = json['roleIds'];
      if (value313 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'roleIds'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value313.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'roleIds'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i314 = 0; i314 < value313.length; i314++) {
          final item315 = value313[i314];
          if (item315 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'roleIds'), '$i314'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (!_pattern0.hasMatch(item315)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'roleIds'), '$i314'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'roleIds'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'groupId', 'roleIds'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [SetGroupRolesRequest] against its contract.
extension SetGroupRolesRequestValidation on SetGroupRolesRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SetGroupRolesRequestSchema.validate(toJson());
}

/// Validator for [RoleSummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RoleSummarySchema {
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
      final value316 = json['id'];
      if (value316 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value316)) {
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
    if (json.containsKey('name')) {
      final value317 = json['name'];
      if (value317 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value317.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value317.length > 80) {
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
    if (json.containsKey('systemRole')) {
      final value318 = json['systemRole'];
      if (value318 != null) {
        if (value318 is! String ||
            !const <String>{
              'owner',
              'admin',
              'member',
              'billing',
            }.contains(value318)) {
          addFieldError(
            errors,
            joinPath(path, 'systemRole'),
            PlatformErrorCode.validationInvalidEnum.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'systemRole'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('permissions')) {
      final value319 = json['permissions'];
      if (value319 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value319.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i320 = 0; i320 < value319.length; i320++) {
          final item321 = value319[i320];
          if (item321 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'tasks:read',
                    'tasks:write',
                    'billing:read',
                    'billing:write',
                    'reports:read',
                    'reports:write',
                    'backoffice:access',
                    'identity:members:read',
                    'identity:members:manage',
                    'identity:groups:manage',
                    'identity:roles:manage',
                    'identity:invitations:manage',
                    'identity:service-accounts:manage',
                    'identity:api-keys:manage',
                    'identity:tenant:manage',
                    'files:read',
                    'files:write',
                    'agreements:sign',
                    'webhooks:manage',
                    'identity:customers:read',
                    'identity:customer-access:manage',
                  }.contains(item321))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i320'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [RoleSummary] against its contract.
extension RoleSummaryValidation on RoleSummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RoleSummarySchema.validate(toJson());
}

/// Validator for [RolePage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RolePageSchema {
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
      final value322 = json['items'];
      if (value322 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value322.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i323 = 0; i323 < value322.length; i323++) {
          final item324 = value322[i323];
          RoleSummarySchema.check(
            item324,
            joinPath(joinPath(path, 'items'), '$i323'),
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
      final value325 = json['nextCursor'];
      if (value325 != null) {
        if (value325 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value325.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value325.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value325)) {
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

/// Validation of [RolePage] against its contract.
extension RolePageValidation on RolePage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RolePageSchema.validate(toJson());
}

/// Validator for [CreateRoleRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateRoleRequestSchema {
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
      final value326 = json['name'];
      if (value326 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value326.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value326.length > 80) {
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
    if (json.containsKey('permissions')) {
      final value327 = json['permissions'];
      if (value327 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value327.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i328 = 0; i328 < value327.length; i328++) {
          final item329 = value327[i328];
          if (item329 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'tasks:read',
                    'tasks:write',
                    'billing:read',
                    'billing:write',
                    'reports:read',
                    'reports:write',
                    'backoffice:access',
                    'identity:members:read',
                    'identity:members:manage',
                    'identity:groups:manage',
                    'identity:roles:manage',
                    'identity:invitations:manage',
                    'identity:service-accounts:manage',
                    'identity:api-keys:manage',
                    'identity:tenant:manage',
                    'files:read',
                    'files:write',
                    'agreements:sign',
                    'webhooks:manage',
                    'identity:customers:read',
                    'identity:customer-access:manage',
                  }.contains(item329))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i328'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'name', 'permissions'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CreateRoleRequest] against its contract.
extension CreateRoleRequestValidation on CreateRoleRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CreateRoleRequestSchema.validate(toJson());
}

/// Validator for [UpdateRoleRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UpdateRoleRequestSchema {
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
    if (json.containsKey('roleId')) {
      final value330 = json['roleId'];
      if (value330 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'roleId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value330)) {
          addFieldError(
            errors,
            joinPath(path, 'roleId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'roleId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value331 = json['name'];
      if (value331 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value331.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value331.length > 80) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('permissions')) {
      final value332 = json['permissions'];
      if (value332 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value332.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i333 = 0; i333 < value332.length; i333++) {
          final item334 = value332[i333];
          if (item334 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'tasks:read',
                    'tasks:write',
                    'billing:read',
                    'billing:write',
                    'reports:read',
                    'reports:write',
                    'backoffice:access',
                    'identity:members:read',
                    'identity:members:manage',
                    'identity:groups:manage',
                    'identity:roles:manage',
                    'identity:invitations:manage',
                    'identity:service-accounts:manage',
                    'identity:api-keys:manage',
                    'identity:tenant:manage',
                    'files:read',
                    'files:write',
                    'agreements:sign',
                    'webhooks:manage',
                    'identity:customers:read',
                    'identity:customer-access:manage',
                  }.contains(item334))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i333'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'roleId', 'name', 'permissions'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [UpdateRoleRequest] against its contract.
extension UpdateRoleRequestValidation on UpdateRoleRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UpdateRoleRequestSchema.validate(toJson());
}

/// Validator for [DeleteRoleRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeleteRoleRequestSchema {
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
    if (json.containsKey('roleId')) {
      final value335 = json['roleId'];
      if (value335 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'roleId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value335)) {
          addFieldError(
            errors,
            joinPath(path, 'roleId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'roleId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'roleId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeleteRoleRequest] against its contract.
extension DeleteRoleRequestValidation on DeleteRoleRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeleteRoleRequestSchema.validate(toJson());
}

/// Validator for [InvitationSummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class InvitationSummarySchema {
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
      final value336 = json['id'];
      if (value336 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value336)) {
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
    if (json.containsKey('email')) {
      final value337 = json['email'];
      if (value337 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value337.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value337)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('groupIds')) {
      final value338 = json['groupIds'];
      if (value338 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groupIds'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value338.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'groupIds'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i339 = 0; i339 < value338.length; i339++) {
          final item340 = value338[i339];
          if (item340 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groupIds'), '$i339'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (!_pattern0.hasMatch(item340)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groupIds'), '$i339'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupIds'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value341 = json['status'];
      if (value341 is! String ||
          !const <String>{
            'pending',
            'accepted',
            'revoked',
            'expired',
          }.contains(value341)) {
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
    if (json.containsKey('expiresAt')) {
      final value342 = json['expiresAt'];
      if (value342 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value342)) {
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
    if (json.containsKey('invitedBy')) {
      final value343 = json['invitedBy'];
      if (value343 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'invitedBy'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value343)) {
          addFieldError(
            errors,
            joinPath(path, 'invitedBy'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'invitedBy'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [InvitationSummary] against its contract.
extension InvitationSummaryValidation on InvitationSummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => InvitationSummarySchema.validate(toJson());
}

/// Validator for [InvitationPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class InvitationPageSchema {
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
      final value344 = json['items'];
      if (value344 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value344.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i345 = 0; i345 < value344.length; i345++) {
          final item346 = value344[i345];
          InvitationSummarySchema.check(
            item346,
            joinPath(joinPath(path, 'items'), '$i345'),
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
      final value347 = json['nextCursor'];
      if (value347 != null) {
        if (value347 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value347.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value347.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value347)) {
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

/// Validation of [InvitationPage] against its contract.
extension InvitationPageValidation on InvitationPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => InvitationPageSchema.validate(toJson());
}

/// Validator for [InviteUserRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class InviteUserRequestSchema {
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
    if (json.containsKey('email')) {
      final value348 = json['email'];
      if (value348 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value348.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value348)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('groupIds')) {
      final value349 = json['groupIds'];
      if (value349 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groupIds'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value349.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'groupIds'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i350 = 0; i350 < value349.length; i350++) {
          final item351 = value349[i350];
          if (item351 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groupIds'), '$i350'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (!_pattern0.hasMatch(item351)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groupIds'), '$i350'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupIds'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'email', 'groupIds'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [InviteUserRequest] against its contract.
extension InviteUserRequestValidation on InviteUserRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => InviteUserRequestSchema.validate(toJson());
}

/// Validator for [RevokeInvitationRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RevokeInvitationRequestSchema {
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
    if (json.containsKey('invitationId')) {
      final value352 = json['invitationId'];
      if (value352 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'invitationId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value352)) {
          addFieldError(
            errors,
            joinPath(path, 'invitationId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'invitationId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'invitationId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RevokeInvitationRequest] against its contract.
extension RevokeInvitationRequestValidation on RevokeInvitationRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RevokeInvitationRequestSchema.validate(toJson());
}

/// Validator for [AcceptInvitationRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AcceptInvitationRequestSchema {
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
    if (json.containsKey('token')) {
      final value353 = json['token'];
      if (value353 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'token'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value353.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'token'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value353.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'token'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'token'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'token'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [AcceptInvitationRequest] against its contract.
extension AcceptInvitationRequestValidation on AcceptInvitationRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      AcceptInvitationRequestSchema.validate(toJson());
}

/// Validator for [ServiceAccountSummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceAccountSummarySchema {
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
      final value354 = json['id'];
      if (value354 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value354)) {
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
    if (json.containsKey('name')) {
      final value355 = json['name'];
      if (value355 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value355.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value355.length > 120) {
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
    if (json.containsKey('permissions')) {
      final value356 = json['permissions'];
      if (value356 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value356.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i357 = 0; i357 < value356.length; i357++) {
          final item358 = value356[i357];
          if (item358 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'tasks:read',
                    'tasks:write',
                    'billing:read',
                    'billing:write',
                    'reports:read',
                    'reports:write',
                    'backoffice:access',
                    'identity:members:read',
                    'identity:members:manage',
                    'identity:groups:manage',
                    'identity:roles:manage',
                    'identity:invitations:manage',
                    'identity:service-accounts:manage',
                    'identity:api-keys:manage',
                    'identity:tenant:manage',
                    'files:read',
                    'files:write',
                    'agreements:sign',
                    'webhooks:manage',
                    'identity:customers:read',
                    'identity:customer-access:manage',
                  }.contains(item358))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i357'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value359 = json['status'];
      if (value359 is! String ||
          !const <String>{'active', 'disabled'}.contains(value359)) {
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
    if (json.containsKey('pinnedApiVersion')) {
      final value360 = json['pinnedApiVersion'];
      if (value360 != null) {
        if (value360 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'pinnedApiVersion'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value360.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'pinnedApiVersion'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value360.length > 16) {
            addFieldError(
              errors,
              joinPath(path, 'pinnedApiVersion'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'pinnedApiVersion'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value361 = json['createdAt'];
      if (value361 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value361)) {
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

/// Validation of [ServiceAccountSummary] against its contract.
extension ServiceAccountSummaryValidation on ServiceAccountSummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ServiceAccountSummarySchema.validate(toJson());
}

/// Validator for [ServiceAccountPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceAccountPageSchema {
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
      final value362 = json['items'];
      if (value362 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value362.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i363 = 0; i363 < value362.length; i363++) {
          final item364 = value362[i363];
          ServiceAccountSummarySchema.check(
            item364,
            joinPath(joinPath(path, 'items'), '$i363'),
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
      final value365 = json['nextCursor'];
      if (value365 != null) {
        if (value365 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value365.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value365.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value365)) {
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

/// Validation of [ServiceAccountPage] against its contract.
extension ServiceAccountPageValidation on ServiceAccountPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ServiceAccountPageSchema.validate(toJson());
}

/// Validator for [CreateServiceAccountRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateServiceAccountRequestSchema {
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
      final value366 = json['name'];
      if (value366 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value366.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value366.length > 120) {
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
    if (json.containsKey('permissions')) {
      final value367 = json['permissions'];
      if (value367 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value367.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i368 = 0; i368 < value367.length; i368++) {
          final item369 = value367[i368];
          if (item369 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'tasks:read',
                    'tasks:write',
                    'billing:read',
                    'billing:write',
                    'reports:read',
                    'reports:write',
                    'backoffice:access',
                    'identity:members:read',
                    'identity:members:manage',
                    'identity:groups:manage',
                    'identity:roles:manage',
                    'identity:invitations:manage',
                    'identity:service-accounts:manage',
                    'identity:api-keys:manage',
                    'identity:tenant:manage',
                    'files:read',
                    'files:write',
                    'agreements:sign',
                    'webhooks:manage',
                    'identity:customers:read',
                    'identity:customer-access:manage',
                  }.contains(item369))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i368'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('pinnedApiVersion')) {
      final value370 = json['pinnedApiVersion'];
      if (value370 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'pinnedApiVersion'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value370.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'pinnedApiVersion'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value370.length > 16) {
          addFieldError(
            errors,
            joinPath(path, 'pinnedApiVersion'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'name',
        'permissions',
        'pinnedApiVersion',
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

/// Validation of [CreateServiceAccountRequest] against its contract.
extension CreateServiceAccountRequestValidation on CreateServiceAccountRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CreateServiceAccountRequestSchema.validate(toJson());
}

/// Validator for [UpdateServiceAccountRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UpdateServiceAccountRequestSchema {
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
    if (json.containsKey('serviceAccountId')) {
      final value371 = json['serviceAccountId'];
      if (value371 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'serviceAccountId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value371)) {
          addFieldError(
            errors,
            joinPath(path, 'serviceAccountId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'serviceAccountId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value372 = json['name'];
      if (value372 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value372.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value372.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('permissions')) {
      final value373 = json['permissions'];
      if (value373 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value373.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i374 = 0; i374 < value373.length; i374++) {
          final item375 = value373[i374];
          if (item375 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'tasks:read',
                    'tasks:write',
                    'billing:read',
                    'billing:write',
                    'reports:read',
                    'reports:write',
                    'backoffice:access',
                    'identity:members:read',
                    'identity:members:manage',
                    'identity:groups:manage',
                    'identity:roles:manage',
                    'identity:invitations:manage',
                    'identity:service-accounts:manage',
                    'identity:api-keys:manage',
                    'identity:tenant:manage',
                    'files:read',
                    'files:write',
                    'agreements:sign',
                    'webhooks:manage',
                    'identity:customers:read',
                    'identity:customer-access:manage',
                  }.contains(item375))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i374'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'serviceAccountId',
        'name',
        'permissions',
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

/// Validation of [UpdateServiceAccountRequest] against its contract.
extension UpdateServiceAccountRequestValidation on UpdateServiceAccountRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      UpdateServiceAccountRequestSchema.validate(toJson());
}

/// Validator for [DeleteServiceAccountRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeleteServiceAccountRequestSchema {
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
    if (json.containsKey('serviceAccountId')) {
      final value376 = json['serviceAccountId'];
      if (value376 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'serviceAccountId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value376)) {
          addFieldError(
            errors,
            joinPath(path, 'serviceAccountId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'serviceAccountId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'serviceAccountId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeleteServiceAccountRequest] against its contract.
extension DeleteServiceAccountRequestValidation on DeleteServiceAccountRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      DeleteServiceAccountRequestSchema.validate(toJson());
}

/// Validator for [ApiKeySummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ApiKeySummarySchema {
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
      final value377 = json['id'];
      if (value377 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value377)) {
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
    if (json.containsKey('serviceAccountId')) {
      final value378 = json['serviceAccountId'];
      if (value378 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'serviceAccountId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value378)) {
          addFieldError(
            errors,
            joinPath(path, 'serviceAccountId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'serviceAccountId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('prefix')) {
      final value379 = json['prefix'];
      if (value379 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'prefix'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value379.length < 12) {
          addFieldError(
            errors,
            joinPath(path, 'prefix'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value379.length > 12) {
          addFieldError(
            errors,
            joinPath(path, 'prefix'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern11.hasMatch(value379)) {
          addFieldError(
            errors,
            joinPath(path, 'prefix'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'prefix'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('environment')) {
      final value380 = json['environment'];
      if (value380 is! String ||
          !const <String>{'live', 'test'}.contains(value380)) {
        addFieldError(
          errors,
          joinPath(path, 'environment'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'environment'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value381 = json['status'];
      if (value381 is! String ||
          !const <String>{'active', 'rotated', 'revoked'}.contains(value381)) {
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
    if (json.containsKey('expiresAt')) {
      final value382 = json['expiresAt'];
      if (value382 != null) {
        if (value382 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'expiresAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern2.hasMatch(value382)) {
            addFieldError(
              errors,
              joinPath(path, 'expiresAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'expiresAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('validUntil')) {
      final value383 = json['validUntil'];
      if (value383 != null) {
        if (value383 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'validUntil'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern2.hasMatch(value383)) {
            addFieldError(
              errors,
              joinPath(path, 'validUntil'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'validUntil'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('allowedCidrs')) {
      final value384 = json['allowedCidrs'];
      if (value384 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'allowedCidrs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value384.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'allowedCidrs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i385 = 0; i385 < value384.length; i385++) {
          final item386 = value384[i385];
          if (item386 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'allowedCidrs'), '$i385'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item386.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'allowedCidrs'), '$i385'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item386.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'allowedCidrs'), '$i385'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'allowedCidrs'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('lastUsedAt')) {
      final value387 = json['lastUsedAt'];
      if (value387 != null) {
        if (value387 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'lastUsedAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern2.hasMatch(value387)) {
            addFieldError(
              errors,
              joinPath(path, 'lastUsedAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'lastUsedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value388 = json['createdAt'];
      if (value388 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value388)) {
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

/// Validation of [ApiKeySummary] against its contract.
extension ApiKeySummaryValidation on ApiKeySummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ApiKeySummarySchema.validate(toJson());
}

/// Validator for [ApiKeyPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ApiKeyPageSchema {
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
      final value389 = json['items'];
      if (value389 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value389.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i390 = 0; i390 < value389.length; i390++) {
          final item391 = value389[i390];
          ApiKeySummarySchema.check(
            item391,
            joinPath(joinPath(path, 'items'), '$i390'),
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
      final value392 = json['nextCursor'];
      if (value392 != null) {
        if (value392 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value392.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value392.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value392)) {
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

/// Validation of [ApiKeyPage] against its contract.
extension ApiKeyPageValidation on ApiKeyPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ApiKeyPageSchema.validate(toJson());
}

/// Validator for [ListApiKeysRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListApiKeysRequestSchema {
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
    if (json.containsKey('serviceAccountId')) {
      final value393 = json['serviceAccountId'];
      if (value393 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'serviceAccountId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value393)) {
          addFieldError(
            errors,
            joinPath(path, 'serviceAccountId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'serviceAccountId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('limit')) {
      final value394 = json['limit'];
      if (value394 is! num ||
          !value394.isFinite ||
          value394 != value394.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'limit'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value394 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value394 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    if (json.containsKey('after')) {
      final value395 = json['after'];
      if (value395 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'after'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value395.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value395.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value395)) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'serviceAccountId', 'limit', 'after'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ListApiKeysRequest] against its contract.
extension ListApiKeysRequestValidation on ListApiKeysRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ListApiKeysRequestSchema.validate(toJson());
}

/// Validator for [CreateApiKeyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateApiKeyRequestSchema {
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
    if (json.containsKey('serviceAccountId')) {
      final value396 = json['serviceAccountId'];
      if (value396 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'serviceAccountId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value396)) {
          addFieldError(
            errors,
            joinPath(path, 'serviceAccountId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'serviceAccountId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('environment')) {
      final value397 = json['environment'];
      if (value397 is! String ||
          !const <String>{'live', 'test'}.contains(value397)) {
        addFieldError(
          errors,
          joinPath(path, 'environment'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'environment'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('expiresAt')) {
      final value398 = json['expiresAt'];
      if (value398 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value398)) {
          addFieldError(
            errors,
            joinPath(path, 'expiresAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('allowedCidrs')) {
      final value399 = json['allowedCidrs'];
      if (value399 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'allowedCidrs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value399.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'allowedCidrs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i400 = 0; i400 < value399.length; i400++) {
          final item401 = value399[i400];
          if (item401 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'allowedCidrs'), '$i400'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item401.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'allowedCidrs'), '$i400'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item401.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'allowedCidrs'), '$i400'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'serviceAccountId',
        'environment',
        'expiresAt',
        'allowedCidrs',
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

/// Validation of [CreateApiKeyRequest] against its contract.
extension CreateApiKeyRequestValidation on CreateApiKeyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CreateApiKeyRequestSchema.validate(toJson());
}

/// Validator for [CreatedApiKey] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreatedApiKeySchema {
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
    if (json.containsKey('apiKey')) {
      final value402 = json['apiKey'];
      ApiKeySummarySchema.check(
        value402,
        joinPath(path, 'apiKey'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'apiKey'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('secret')) {
      final value403 = json['secret'];
      if (value403 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'secret'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value403.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'secret'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value403.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'secret'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'secret'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CreatedApiKey] against its contract.
extension CreatedApiKeyValidation on CreatedApiKey {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CreatedApiKeySchema.validate(toJson());
}

/// Validator for [RotateApiKeyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RotateApiKeyRequestSchema {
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
    if (json.containsKey('apiKeyId')) {
      final value404 = json['apiKeyId'];
      if (value404 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'apiKeyId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value404)) {
          addFieldError(
            errors,
            joinPath(path, 'apiKeyId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'apiKeyId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'apiKeyId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RotateApiKeyRequest] against its contract.
extension RotateApiKeyRequestValidation on RotateApiKeyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RotateApiKeyRequestSchema.validate(toJson());
}

/// Validator for [RevokeApiKeyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RevokeApiKeyRequestSchema {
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
    if (json.containsKey('apiKeyId')) {
      final value405 = json['apiKeyId'];
      if (value405 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'apiKeyId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value405)) {
          addFieldError(
            errors,
            joinPath(path, 'apiKeyId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'apiKeyId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'apiKeyId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RevokeApiKeyRequest] against its contract.
extension RevokeApiKeyRequestValidation on RevokeApiKeyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RevokeApiKeyRequestSchema.validate(toJson());
}

/// Validator for [AuthenticateApiKeyInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AuthenticateApiKeyInputSchema {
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
    if (json.containsKey('apiKey')) {
      final value406 = json['apiKey'];
      if (value406 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'apiKey'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value406.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'apiKey'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value406.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'apiKey'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'apiKey'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('clientIp')) {
      final value407 = json['clientIp'];
      if (value407 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'clientIp'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value407.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'clientIp'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value407.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'clientIp'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'apiKey', 'clientIp'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [AuthenticateApiKeyInput] against its contract.
extension AuthenticateApiKeyInputValidation on AuthenticateApiKeyInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      AuthenticateApiKeyInputSchema.validate(toJson());
}

/// Validator for [ApiKeyPrincipal] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ApiKeyPrincipalSchema {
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
    if (json.containsKey('apiKeyId')) {
      final value408 = json['apiKeyId'];
      if (value408 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'apiKeyId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value408)) {
          addFieldError(
            errors,
            joinPath(path, 'apiKeyId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'apiKeyId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('serviceAccountId')) {
      final value409 = json['serviceAccountId'];
      if (value409 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'serviceAccountId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value409)) {
          addFieldError(
            errors,
            joinPath(path, 'serviceAccountId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'serviceAccountId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenantId')) {
      final value410 = json['tenantId'];
      if (value410 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value410)) {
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
    if (json.containsKey('permissions')) {
      final value411 = json['permissions'];
      if (value411 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value411.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i412 = 0; i412 < value411.length; i412++) {
          final item413 = value411[i412];
          if (item413 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'tasks:read',
                    'tasks:write',
                    'billing:read',
                    'billing:write',
                    'reports:read',
                    'reports:write',
                    'backoffice:access',
                    'identity:members:read',
                    'identity:members:manage',
                    'identity:groups:manage',
                    'identity:roles:manage',
                    'identity:invitations:manage',
                    'identity:service-accounts:manage',
                    'identity:api-keys:manage',
                    'identity:tenant:manage',
                    'files:read',
                    'files:write',
                    'agreements:sign',
                    'webhooks:manage',
                    'identity:customers:read',
                    'identity:customer-access:manage',
                  }.contains(item413))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i412'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('environment')) {
      final value414 = json['environment'];
      if (value414 is! String ||
          !const <String>{'live', 'test'}.contains(value414)) {
        addFieldError(
          errors,
          joinPath(path, 'environment'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'environment'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('expiresAt')) {
      final value415 = json['expiresAt'];
      if (value415 != null) {
        if (value415 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'expiresAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern2.hasMatch(value415)) {
            addFieldError(
              errors,
              joinPath(path, 'expiresAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'expiresAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('pinnedApiVersion')) {
      final value416 = json['pinnedApiVersion'];
      if (value416 != null) {
        if (value416 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'pinnedApiVersion'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value416.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'pinnedApiVersion'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value416.length > 16) {
            addFieldError(
              errors,
              joinPath(path, 'pinnedApiVersion'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'pinnedApiVersion'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [ApiKeyPrincipal] against its contract.
extension ApiKeyPrincipalValidation on ApiKeyPrincipal {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ApiKeyPrincipalSchema.validate(toJson());
}

/// Validator for [Jwk] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class JwkSchema {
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
    if (json.containsKey('kty')) {
      final value417 = json['kty'];
      if (value417 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'kty'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value417.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'kty'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value417.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'kty'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'kty'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('crv')) {
      final value418 = json['crv'];
      if (value418 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'crv'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value418.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'crv'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value418.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'crv'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'crv'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('kid')) {
      final value419 = json['kid'];
      if (value419 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'kid'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value419.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'kid'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value419.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'kid'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'kid'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('use')) {
      final value420 = json['use'];
      if (value420 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'use'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value420.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'use'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value420.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'use'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'use'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('alg')) {
      final value421 = json['alg'];
      if (value421 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'alg'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value421.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'alg'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value421.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'alg'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'alg'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('x')) {
      final value422 = json['x'];
      if (value422 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'x'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value422.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'x'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value422.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'x'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'x'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('y')) {
      final value423 = json['y'];
      if (value423 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'y'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value423.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'y'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value423.length > 256) {
          addFieldError(
            errors,
            joinPath(path, 'y'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'y'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [Jwk] against its contract.
extension JwkValidation on Jwk {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => JwkSchema.validate(toJson());
}

/// Validator for [Jwks] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class JwksSchema {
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
    if (json.containsKey('keys')) {
      final value424 = json['keys'];
      if (value424 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'keys'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value424.length > 10) {
          addFieldError(
            errors,
            joinPath(path, 'keys'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i425 = 0; i425 < value424.length; i425++) {
          final item426 = value424[i425];
          JwkSchema.check(
            item426,
            joinPath(joinPath(path, 'keys'), '$i425'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'keys'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [Jwks] against its contract.
extension JwksValidation on Jwks {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => JwksSchema.validate(toJson());
}

/// Validator for [UserRegisteredPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UserRegisteredPayloadSchema {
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
      final value427 = json['userId'];
      if (value427 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value427)) {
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
      final value428 = json['homeTenantId'];
      if (value428 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'homeTenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value428)) {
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
    if (json.containsKey('registeredAt')) {
      final value429 = json['registeredAt'];
      if (value429 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'registeredAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value429)) {
          addFieldError(
            errors,
            joinPath(path, 'registeredAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'registeredAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [UserRegisteredPayload] against its contract.
extension UserRegisteredPayloadValidation on UserRegisteredPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UserRegisteredPayloadSchema.validate(toJson());
}

/// Validator for [UserSuspendedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UserSuspendedPayloadSchema {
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
      final value430 = json['userId'];
      if (value430 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value430)) {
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
    if (json.containsKey('reason')) {
      final value431 = json['reason'];
      if (value431 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value431.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value431.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('suspendedAt')) {
      final value432 = json['suspendedAt'];
      if (value432 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'suspendedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value432)) {
          addFieldError(
            errors,
            joinPath(path, 'suspendedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'suspendedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [UserSuspendedPayload] against its contract.
extension UserSuspendedPayloadValidation on UserSuspendedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UserSuspendedPayloadSchema.validate(toJson());
}

/// Validator for [UserReactivatedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UserReactivatedPayloadSchema {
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
      final value433 = json['userId'];
      if (value433 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value433)) {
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
    if (json.containsKey('reactivatedAt')) {
      final value434 = json['reactivatedAt'];
      if (value434 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reactivatedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value434)) {
          addFieldError(
            errors,
            joinPath(path, 'reactivatedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reactivatedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [UserReactivatedPayload] against its contract.
extension UserReactivatedPayloadValidation on UserReactivatedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      UserReactivatedPayloadSchema.validate(toJson());
}

/// Validator for [UserEmailChangedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UserEmailChangedPayloadSchema {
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
      final value435 = json['userId'];
      if (value435 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value435)) {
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
    if (json.containsKey('changedAt')) {
      final value436 = json['changedAt'];
      if (value436 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'changedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value436)) {
          addFieldError(
            errors,
            joinPath(path, 'changedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'changedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [UserEmailChangedPayload] against its contract.
extension UserEmailChangedPayloadValidation on UserEmailChangedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      UserEmailChangedPayloadSchema.validate(toJson());
}

/// Validator for [DeviceRegisteredPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeviceRegisteredPayloadSchema {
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
      final value437 = json['userId'];
      if (value437 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value437)) {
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
    if (json.containsKey('deviceId')) {
      final value438 = json['deviceId'];
      if (value438 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value438)) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('platform')) {
      final value439 = json['platform'];
      if (value439 is! String ||
          !const <String>{
            'ios',
            'android',
            'web',
            'macos',
            'windows',
            'linux',
          }.contains(value439)) {
        addFieldError(
          errors,
          joinPath(path, 'platform'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'platform'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('verifier')) {
      final value440 = json['verifier'];
      if (value440 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'verifier'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'verifier'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('registeredAt')) {
      final value441 = json['registeredAt'];
      if (value441 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'registeredAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value441)) {
          addFieldError(
            errors,
            joinPath(path, 'registeredAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'registeredAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [DeviceRegisteredPayload] against its contract.
extension DeviceRegisteredPayloadValidation on DeviceRegisteredPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      DeviceRegisteredPayloadSchema.validate(toJson());
}

/// Validator for [DeviceRemovedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeviceRemovedPayloadSchema {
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
      final value442 = json['userId'];
      if (value442 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value442)) {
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
    if (json.containsKey('deviceId')) {
      final value443 = json['deviceId'];
      if (value443 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value443)) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('removedAt')) {
      final value444 = json['removedAt'];
      if (value444 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'removedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value444)) {
          addFieldError(
            errors,
            joinPath(path, 'removedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'removedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [DeviceRemovedPayload] against its contract.
extension DeviceRemovedPayloadValidation on DeviceRemovedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeviceRemovedPayloadSchema.validate(toJson());
}

/// Validator for [TenantCreatedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantCreatedPayloadSchema {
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
      final value445 = json['tenantId'];
      if (value445 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value445)) {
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
    if (json.containsKey('slug')) {
      final value446 = json['slug'];
      if (value446 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'slug'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value446.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value446.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'slug'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'slug'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('kind')) {
      final value447 = json['kind'];
      if (value447 is! String ||
          !const <String>{
            'organization',
            'shared_customers',
            'platform',
          }.contains(value447)) {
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
    if (json.containsKey('region')) {
      final value448 = json['region'];
      if (value448 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value448.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value448.length > 32) {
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
    if (json.containsKey('ownerUserId')) {
      final value449 = json['ownerUserId'];
      if (value449 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ownerUserId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value449)) {
          addFieldError(
            errors,
            joinPath(path, 'ownerUserId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('createdAt')) {
      final value450 = json['createdAt'];
      if (value450 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value450)) {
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

/// Validation of [TenantCreatedPayload] against its contract.
extension TenantCreatedPayloadValidation on TenantCreatedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantCreatedPayloadSchema.validate(toJson());
}

/// Validator for [TenantSuspendedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantSuspendedPayloadSchema {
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
      final value451 = json['tenantId'];
      if (value451 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value451)) {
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
    if (json.containsKey('suspendedAt')) {
      final value452 = json['suspendedAt'];
      if (value452 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'suspendedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value452)) {
          addFieldError(
            errors,
            joinPath(path, 'suspendedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'suspendedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TenantSuspendedPayload] against its contract.
extension TenantSuspendedPayloadValidation on TenantSuspendedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      TenantSuspendedPayloadSchema.validate(toJson());
}

/// Validator for [TenantReactivatedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantReactivatedPayloadSchema {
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
      final value453 = json['tenantId'];
      if (value453 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value453)) {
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
    if (json.containsKey('reactivatedAt')) {
      final value454 = json['reactivatedAt'];
      if (value454 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reactivatedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value454)) {
          addFieldError(
            errors,
            joinPath(path, 'reactivatedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reactivatedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TenantReactivatedPayload] against its contract.
extension TenantReactivatedPayloadValidation on TenantReactivatedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      TenantReactivatedPayloadSchema.validate(toJson());
}

/// Validator for [MembershipChangedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MembershipChangedPayloadSchema {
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
      final value455 = json['tenantId'];
      if (value455 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value455)) {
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
      final value456 = json['userId'];
      if (value456 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value456)) {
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
    if (json.containsKey('kind')) {
      final value457 = json['kind'];
      if (value457 is! String ||
          !const <String>{
            'added',
            'removed',
            'groups_changed',
          }.contains(value457)) {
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
    if (json.containsKey('groupIds')) {
      final value458 = json['groupIds'];
      if (value458 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groupIds'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value458.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'groupIds'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i459 = 0; i459 < value458.length; i459++) {
          final item460 = value458[i459];
          if (item460 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groupIds'), '$i459'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (!_pattern0.hasMatch(item460)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groupIds'), '$i459'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupIds'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('changedAt')) {
      final value461 = json['changedAt'];
      if (value461 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'changedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value461)) {
          addFieldError(
            errors,
            joinPath(path, 'changedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'changedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [MembershipChangedPayload] against its contract.
extension MembershipChangedPayloadValidation on MembershipChangedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      MembershipChangedPayloadSchema.validate(toJson());
}

/// Validator for [PermissionsChangedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PermissionsChangedPayloadSchema {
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
      final value462 = json['tenantId'];
      if (value462 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value462)) {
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
      final value463 = json['userId'];
      if (value463 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value463)) {
          addFieldError(
            errors,
            joinPath(path, 'userId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('permissionVersion')) {
      final value464 = json['permissionVersion'];
      if (value464 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'permissionVersion'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value464.length > 32) {
          addFieldError(
            errors,
            joinPath(path, 'permissionVersion'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern7.hasMatch(value464)) {
          addFieldError(
            errors,
            joinPath(path, 'permissionVersion'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissionVersion'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('changedAt')) {
      final value465 = json['changedAt'];
      if (value465 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'changedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value465)) {
          addFieldError(
            errors,
            joinPath(path, 'changedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'changedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [PermissionsChangedPayload] against its contract.
extension PermissionsChangedPayloadValidation on PermissionsChangedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      PermissionsChangedPayloadSchema.validate(toJson());
}

/// Validator for [ApiKeyCreatedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ApiKeyCreatedPayloadSchema {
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
    if (json.containsKey('apiKeyId')) {
      final value466 = json['apiKeyId'];
      if (value466 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'apiKeyId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value466)) {
          addFieldError(
            errors,
            joinPath(path, 'apiKeyId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'apiKeyId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('serviceAccountId')) {
      final value467 = json['serviceAccountId'];
      if (value467 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'serviceAccountId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value467)) {
          addFieldError(
            errors,
            joinPath(path, 'serviceAccountId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'serviceAccountId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenantId')) {
      final value468 = json['tenantId'];
      if (value468 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value468)) {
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
    if (json.containsKey('prefix')) {
      final value469 = json['prefix'];
      if (value469 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'prefix'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value469.length < 12) {
          addFieldError(
            errors,
            joinPath(path, 'prefix'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value469.length > 12) {
          addFieldError(
            errors,
            joinPath(path, 'prefix'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'prefix'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('environment')) {
      final value470 = json['environment'];
      if (value470 is! String ||
          !const <String>{'live', 'test'}.contains(value470)) {
        addFieldError(
          errors,
          joinPath(path, 'environment'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'environment'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdBy')) {
      final value471 = json['createdBy'];
      if (value471 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdBy'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value471)) {
          addFieldError(
            errors,
            joinPath(path, 'createdBy'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'createdBy'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value472 = json['createdAt'];
      if (value472 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value472)) {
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

/// Validation of [ApiKeyCreatedPayload] against its contract.
extension ApiKeyCreatedPayloadValidation on ApiKeyCreatedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ApiKeyCreatedPayloadSchema.validate(toJson());
}

/// Validator for [ApiKeyRevokedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ApiKeyRevokedPayloadSchema {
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
    if (json.containsKey('apiKeyId')) {
      final value473 = json['apiKeyId'];
      if (value473 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'apiKeyId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value473)) {
          addFieldError(
            errors,
            joinPath(path, 'apiKeyId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'apiKeyId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenantId')) {
      final value474 = json['tenantId'];
      if (value474 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value474)) {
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
    if (json.containsKey('prefix')) {
      final value475 = json['prefix'];
      if (value475 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'prefix'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value475.length < 12) {
          addFieldError(
            errors,
            joinPath(path, 'prefix'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value475.length > 12) {
          addFieldError(
            errors,
            joinPath(path, 'prefix'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'prefix'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('revokedAt')) {
      final value476 = json['revokedAt'];
      if (value476 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'revokedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value476)) {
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

/// Validation of [ApiKeyRevokedPayload] against its contract.
extension ApiKeyRevokedPayloadValidation on ApiKeyRevokedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ApiKeyRevokedPayloadSchema.validate(toJson());
}

/// Validator for [SecurityAlertRaisedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SecurityAlertRaisedPayloadSchema {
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
    if (json.containsKey('alertId')) {
      final value477 = json['alertId'];
      if (value477 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'alertId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value477)) {
          addFieldError(
            errors,
            joinPath(path, 'alertId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'alertId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('userId')) {
      final value478 = json['userId'];
      if (value478 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value478)) {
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
    if (json.containsKey('type')) {
      final value479 = json['type'];
      if (value479 is! String ||
          !const <String>{
            'new_device_sign_in',
            'verifier_registered',
            'password_changed',
            'password_recovered',
            'mfa_recovery_started',
            'mfa_recovery_completed',
            'email_changed',
            'mfa_factor_removed',
            'recovery_code_used',
            'api_key_created',
            'api_key_revoked',
            'account_locked',
            'protected_mode_enabled',
            'device_approval_denied',
          }.contains(value479)) {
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
    if (json.containsKey('raisedAt')) {
      final value480 = json['raisedAt'];
      if (value480 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'raisedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value480)) {
          addFieldError(
            errors,
            joinPath(path, 'raisedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'raisedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [SecurityAlertRaisedPayload] against its contract.
extension SecurityAlertRaisedPayloadValidation on SecurityAlertRaisedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      SecurityAlertRaisedPayloadSchema.validate(toJson());
}

/// Validator for [TenantCreation] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantCreationSchema {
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
      final value481 = json['tenantId'];
      if (value481 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value481)) {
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
      final value482 = json['sagaId'];
      if (value482 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sagaId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value482)) {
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
  }
}

/// Validation of [TenantCreation] against its contract.
extension TenantCreationValidation on TenantCreation {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantCreationSchema.validate(toJson());
}

/// Validator for [AccountDeletionStarted] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AccountDeletionStartedSchema {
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
    if (json.containsKey('sagaId')) {
      final value483 = json['sagaId'];
      if (value483 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sagaId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value483)) {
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
  }
}

/// Validation of [AccountDeletionStarted] against its contract.
extension AccountDeletionStartedValidation on AccountDeletionStarted {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      AccountDeletionStartedSchema.validate(toJson());
}

/// Validator for [EraseUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EraseUserInputSchema {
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
      final value484 = json['userId'];
      if (value484 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value484)) {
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
    for (final key in json.keys) {
      if (!const <String>{'userId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EraseUserInput] against its contract.
extension EraseUserInputValidation on EraseUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EraseUserInputSchema.validate(toJson());
}

/// Validator for [EraseUserResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EraseUserResultSchema {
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
      final value485 = json['userId'];
      if (value485 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value485)) {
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
      final value486 = json['erasedAt'];
      if (value486 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'erasedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value486)) {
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

/// Validation of [EraseUserResult] against its contract.
extension EraseUserResultValidation on EraseUserResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EraseUserResultSchema.validate(toJson());
}

/// Validator for [RestoreUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RestoreUserInputSchema {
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
      final value487 = json['userId'];
      if (value487 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value487)) {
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
    for (final key in json.keys) {
      if (!const <String>{'userId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RestoreUserInput] against its contract.
extension RestoreUserInputValidation on RestoreUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RestoreUserInputSchema.validate(toJson());
}

/// Validator for [RestoreUserResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RestoreUserResultSchema {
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
      final value488 = json['userId'];
      if (value488 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value488)) {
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
      final value489 = json['restored'];
      if (value489 is! bool) {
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

/// Validation of [RestoreUserResult] against its contract.
extension RestoreUserResultValidation on RestoreUserResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RestoreUserResultSchema.validate(toJson());
}

/// Validator for [ListPushTargetsInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListPushTargetsInputSchema {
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
      final value490 = json['user'];
      UserRefSchema.check(
        value490,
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

/// Validation of [ListPushTargetsInput] against its contract.
extension ListPushTargetsInputValidation on ListPushTargetsInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ListPushTargetsInputSchema.validate(toJson());
}

/// Validator for [PushTarget] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PushTargetSchema {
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
    if (json.containsKey('deviceId')) {
      final value491 = json['deviceId'];
      if (value491 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value491)) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('platform')) {
      final value492 = json['platform'];
      if (value492 is! String ||
          !const <String>{
            'ios',
            'android',
            'web',
            'macos',
            'windows',
            'linux',
          }.contains(value492)) {
        addFieldError(
          errors,
          joinPath(path, 'platform'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'platform'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('pushToken')) {
      final value493 = json['pushToken'];
      if (value493 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'pushToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value493.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'pushToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value493.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'pushToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'pushToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [PushTarget] against its contract.
extension PushTargetValidation on PushTarget {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PushTargetSchema.validate(toJson());
}

/// Validator for [PushTargets] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PushTargetsSchema {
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
    if (json.containsKey('targets')) {
      final value494 = json['targets'];
      if (value494 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'targets'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value494.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'targets'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i495 = 0; i495 < value494.length; i495++) {
          final item496 = value494[i495];
          PushTargetSchema.check(
            item496,
            joinPath(joinPath(path, 'targets'), '$i495'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'targets'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [PushTargets] against its contract.
extension PushTargetsValidation on PushTargets {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PushTargetsSchema.validate(toJson());
}

/// Validator for [DropPushTokenInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DropPushTokenInputSchema {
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
      final value497 = json['user'];
      UserRefSchema.check(
        value497,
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
    if (json.containsKey('deviceId')) {
      final value498 = json['deviceId'];
      if (value498 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value498)) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('pushToken')) {
      final value499 = json['pushToken'];
      if (value499 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'pushToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value499.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'pushToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value499.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'pushToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'pushToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'user', 'deviceId', 'pushToken'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DropPushTokenInput] against its contract.
extension DropPushTokenInputValidation on DropPushTokenInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DropPushTokenInputSchema.validate(toJson());
}

/// Validator for [DropPushTokenResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DropPushTokenResultSchema {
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
    if (json.containsKey('dropped')) {
      final value500 = json['dropped'];
      if (value500 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'dropped'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'dropped'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [DropPushTokenResult] against its contract.
extension DropPushTokenResultValidation on DropPushTokenResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DropPushTokenResultSchema.validate(toJson());
}

/// Validator for [VerifyDeviceSignatureInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class VerifyDeviceSignatureInputSchema {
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
      final value501 = json['userId'];
      if (value501 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value501)) {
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
    if (json.containsKey('action')) {
      final value502 = json['action'];
      if (value502 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'action'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value502.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'action'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value502.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'action'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'action'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('bound')) {
      final value503 = json['bound'];
      if (value503 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'bound'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value503.length > 8) {
          addFieldError(
            errors,
            joinPath(path, 'bound'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i504 = 0; i504 < value503.length; i504++) {
          final item505 = value503[i504];
          if (item505 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'bound'), '$i504'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item505.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'bound'), '$i504'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item505.length > 128) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'bound'), '$i504'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'bound'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('signature')) {
      final value506 = json['signature'];
      DeviceSignatureFieldsSchema.check(
        value506,
        joinPath(path, 'signature'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'signature'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'userId',
        'action',
        'bound',
        'signature',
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

/// Validation of [VerifyDeviceSignatureInput] against its contract.
extension VerifyDeviceSignatureInputValidation on VerifyDeviceSignatureInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      VerifyDeviceSignatureInputSchema.validate(toJson());
}

/// Validator for [VerifyDeviceSignatureResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class VerifyDeviceSignatureResultSchema {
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
    if (json.containsKey('deviceId')) {
      final value507 = json['deviceId'];
      if (value507 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deviceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value507.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'deviceId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deviceId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [VerifyDeviceSignatureResult] against its contract.
extension VerifyDeviceSignatureResultValidation on VerifyDeviceSignatureResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      VerifyDeviceSignatureResultSchema.validate(toJson());
}

/// Validator for [ListMembersByPermissionInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListMembersByPermissionInputSchema {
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
      final value508 = json['tenantId'];
      if (value508 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value508)) {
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
    if (json.containsKey('permission')) {
      final value509 = json['permission'];
      if (value509 is! String ||
          !const <String>{
            'tasks:read',
            'tasks:write',
            'billing:read',
            'billing:write',
            'reports:read',
            'reports:write',
            'backoffice:access',
            'identity:members:read',
            'identity:members:manage',
            'identity:groups:manage',
            'identity:roles:manage',
            'identity:invitations:manage',
            'identity:service-accounts:manage',
            'identity:api-keys:manage',
            'identity:tenant:manage',
            'files:read',
            'files:write',
            'agreements:sign',
            'webhooks:manage',
            'identity:customers:read',
            'identity:customer-access:manage',
          }.contains(value509)) {
        addFieldError(
          errors,
          joinPath(path, 'permission'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permission'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('limit')) {
      final value510 = json['limit'];
      if (value510 is! num ||
          !value510.isFinite ||
          value510 != value510.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'limit'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value510 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value510 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    if (json.containsKey('after')) {
      final value511 = json['after'];
      if (value511 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'after'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value511.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value511.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value511)) {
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
        'permission',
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

/// Validation of [ListMembersByPermissionInput] against its contract.
extension ListMembersByPermissionInputValidation
    on ListMembersByPermissionInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ListMembersByPermissionInputSchema.validate(toJson());
}

/// Validator for [UserRefPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UserRefPageSchema {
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
      final value512 = json['items'];
      if (value512 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value512.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i513 = 0; i513 < value512.length; i513++) {
          final item514 = value512[i513];
          UserRefSchema.check(
            item514,
            joinPath(joinPath(path, 'items'), '$i513'),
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
      final value515 = json['nextCursor'];
      if (value515 != null) {
        if (value515 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value515.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value515.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value515)) {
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

/// Validation of [UserRefPage] against its contract.
extension UserRefPageValidation on UserRefPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UserRefPageSchema.validate(toJson());
}

/// Validator for [UserErasedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UserErasedPayloadSchema {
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
      final value516 = json['userId'];
      if (value516 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value516)) {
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
      final value517 = json['homeTenantId'];
      if (value517 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'homeTenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value517)) {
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
    if (json.containsKey('erasedAt')) {
      final value518 = json['erasedAt'];
      if (value518 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'erasedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value518)) {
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

/// Validation of [UserErasedPayload] against its contract.
extension UserErasedPayloadValidation on UserErasedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UserErasedPayloadSchema.validate(toJson());
}

/// Validator for [CustomerGuestClaimedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerGuestClaimedPayloadSchema {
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
      final value519 = json['tenantId'];
      if (value519 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value519)) {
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
    if (json.containsKey('guestId')) {
      final value520 = json['guestId'];
      if (value520 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'guestId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value520)) {
          addFieldError(
            errors,
            joinPath(path, 'guestId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'guestId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('customerId')) {
      final value521 = json['customerId'];
      if (value521 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'customerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value521)) {
          addFieldError(
            errors,
            joinPath(path, 'customerId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('claimedAt')) {
      final value522 = json['claimedAt'];
      if (value522 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'claimedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value522)) {
          addFieldError(
            errors,
            joinPath(path, 'claimedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'claimedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CustomerGuestClaimedPayload] against its contract.
extension CustomerGuestClaimedPayloadValidation on CustomerGuestClaimedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerGuestClaimedPayloadSchema.validate(toJson());
}

/// Validator for [StartTenantMoveInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class StartTenantMoveInputSchema {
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
      final value523 = json['tenantId'];
      if (value523 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value523)) {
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
      final value524 = json['targetGroup'];
      if (value524 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'targetGroup'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value524.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'targetGroup'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value524.length > 64) {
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
    if (json.containsKey('requestedBy')) {
      final value525 = json['requestedBy'];
      if (value525 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'requestedBy'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value525)) {
          addFieldError(
            errors,
            joinPath(path, 'requestedBy'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'requestedBy'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('reason')) {
      final value526 = json['reason'];
      if (value526 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value526.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value526.length > 200) {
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
        'targetGroup',
        'requestedBy',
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

/// Validation of [StartTenantMoveInput] against its contract.
extension StartTenantMoveInputValidation on StartTenantMoveInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => StartTenantMoveInputSchema.validate(toJson());
}

/// Validator for [TenantMoveLaunch] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantMoveLaunchSchema {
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
    if (json.containsKey('moveId')) {
      final value527 = json['moveId'];
      if (value527 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'moveId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value527)) {
          addFieldError(
            errors,
            joinPath(path, 'moveId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'moveId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sagaId')) {
      final value528 = json['sagaId'];
      if (value528 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sagaId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value528)) {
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
  }
}

/// Validation of [TenantMoveLaunch] against its contract.
extension TenantMoveLaunchValidation on TenantMoveLaunch {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantMoveLaunchSchema.validate(toJson());
}

/// Validator for [TenantMoveTargetOption] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantMoveTargetOptionSchema {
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
    if (json.containsKey('group')) {
      final value529 = json['group'];
      if (value529 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'group'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value529.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'group'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value529.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'group'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'group'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('region')) {
      final value530 = json['region'];
      if (value530 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value530.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value530.length > 64) {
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
  }
}

/// Validation of [TenantMoveTargetOption] against its contract.
extension TenantMoveTargetOptionValidation on TenantMoveTargetOption {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      TenantMoveTargetOptionSchema.validate(toJson());
}

/// Validator for [TenantMoveTargetList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantMoveTargetListSchema {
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
    if (json.containsKey('targets')) {
      final value531 = json['targets'];
      if (value531 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'targets'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i532 = 0; i532 < value531.length; i532++) {
          final item533 = value531[i532];
          TenantMoveTargetOptionSchema.check(
            item533,
            joinPath(joinPath(path, 'targets'), '$i532'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'targets'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TenantMoveTargetList] against its contract.
extension TenantMoveTargetListValidation on TenantMoveTargetList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantMoveTargetListSchema.validate(toJson());
}

/// Validator for [CustomerSocialSignInRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerSocialSignInRequestSchema {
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
    if (json.containsKey('tenant')) {
      final value534 = json['tenant'];
      if (value534 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenant'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value534.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value534.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value534)) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('provider')) {
      final value535 = json['provider'];
      if (value535 is! String ||
          !const <String>{'google', 'apple'}.contains(value535)) {
        addFieldError(
          errors,
          joinPath(path, 'provider'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'provider'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('idToken')) {
      final value536 = json['idToken'];
      if (value536 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'idToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value536.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'idToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value536.length > 8192) {
          addFieldError(
            errors,
            joinPath(path, 'idToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'idToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('nonce')) {
      final value537 = json['nonce'];
      if (value537 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'nonce'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value537.length < 16) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value537.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'nonce'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('displayName')) {
      final value538 = json['displayName'];
      if (value538 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'displayName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value538.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value538.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('locale')) {
      final value539 = json['locale'];
      if (value539 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'locale'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value539.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value539.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern8.hasMatch(value539)) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'locale'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenant',
        'provider',
        'idToken',
        'nonce',
        'displayName',
        'locale',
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

/// Validation of [CustomerSocialSignInRequest] against its contract.
extension CustomerSocialSignInRequestValidation on CustomerSocialSignInRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerSocialSignInRequestSchema.validate(toJson());
}

/// Validator for [CustomerSocialLinkRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerSocialLinkRequestSchema {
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
    if (json.containsKey('provider')) {
      final value540 = json['provider'];
      if (value540 is! String ||
          !const <String>{'google', 'apple'}.contains(value540)) {
        addFieldError(
          errors,
          joinPath(path, 'provider'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'provider'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('idToken')) {
      final value541 = json['idToken'];
      if (value541 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'idToken'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value541.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'idToken'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value541.length > 8192) {
          addFieldError(
            errors,
            joinPath(path, 'idToken'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'idToken'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('nonce')) {
      final value542 = json['nonce'];
      if (value542 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'nonce'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value542.length < 16) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value542.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'nonce'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'nonce'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'provider', 'idToken', 'nonce'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CustomerSocialLinkRequest] against its contract.
extension CustomerSocialLinkRequestValidation on CustomerSocialLinkRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerSocialLinkRequestSchema.validate(toJson());
}

/// Validator for [CustomerSocialUnlinkRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerSocialUnlinkRequestSchema {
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
    if (json.containsKey('provider')) {
      final value543 = json['provider'];
      if (value543 is! String ||
          !const <String>{'google', 'apple'}.contains(value543)) {
        addFieldError(
          errors,
          joinPath(path, 'provider'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'provider'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'provider'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CustomerSocialUnlinkRequest] against its contract.
extension CustomerSocialUnlinkRequestValidation on CustomerSocialUnlinkRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerSocialUnlinkRequestSchema.validate(toJson());
}

/// Validator for [CustomerSocialIdentity] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerSocialIdentitySchema {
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
    if (json.containsKey('provider')) {
      final value544 = json['provider'];
      if (value544 is! String ||
          !const <String>{'google', 'apple'}.contains(value544)) {
        addFieldError(
          errors,
          joinPath(path, 'provider'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'provider'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('email')) {
      final value545 = json['email'];
      if (value545 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value545.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value545)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('linkedAt')) {
      final value546 = json['linkedAt'];
      if (value546 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'linkedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value546)) {
          addFieldError(
            errors,
            joinPath(path, 'linkedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'linkedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CustomerSocialIdentity] against its contract.
extension CustomerSocialIdentityValidation on CustomerSocialIdentity {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerSocialIdentitySchema.validate(toJson());
}

/// Validator for [CustomerSocialIdentityList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerSocialIdentityListSchema {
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
      final value547 = json['items'];
      if (value547 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i548 = 0; i548 < value547.length; i548++) {
          final item549 = value547[i548];
          CustomerSocialIdentitySchema.check(
            item549,
            joinPath(joinPath(path, 'items'), '$i548'),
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

/// Validation of [CustomerSocialIdentityList] against its contract.
extension CustomerSocialIdentityListValidation on CustomerSocialIdentityList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerSocialIdentityListSchema.validate(toJson());
}

/// Validator for [CustomerSignUpRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerSignUpRequestSchema {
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
    if (json.containsKey('tenant')) {
      final value550 = json['tenant'];
      if (value550 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenant'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value550.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value550.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value550)) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('email')) {
      final value551 = json['email'];
      if (value551 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value551.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value551)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('password')) {
      final value552 = json['password'];
      if (value552 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'password'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value552.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'password'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value552.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'password'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'password'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('displayName')) {
      final value553 = json['displayName'];
      if (value553 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'displayName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value553.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value553.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'displayName'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('locale')) {
      final value554 = json['locale'];
      if (value554 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'locale'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value554.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value554.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern8.hasMatch(value554)) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'locale'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenant',
        'email',
        'password',
        'displayName',
        'locale',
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

/// Validation of [CustomerSignUpRequest] against its contract.
extension CustomerSignUpRequestValidation on CustomerSignUpRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerSignUpRequestSchema.validate(toJson());
}

/// Validator for [CustomerSignInRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerSignInRequestSchema {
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
    if (json.containsKey('tenant')) {
      final value555 = json['tenant'];
      if (value555 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenant'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value555.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value555.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value555)) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('email')) {
      final value556 = json['email'];
      if (value556 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value556.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value556)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('password')) {
      final value557 = json['password'];
      if (value557 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'password'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value557.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'password'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value557.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'password'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'password'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenant', 'email', 'password'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CustomerSignInRequest] against its contract.
extension CustomerSignInRequestValidation on CustomerSignInRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerSignInRequestSchema.validate(toJson());
}

/// Validator for [CustomerGuestSessionRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerGuestSessionRequestSchema {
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
    if (json.containsKey('tenant')) {
      final value558 = json['tenant'];
      if (value558 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenant'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value558.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value558.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value558)) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('email')) {
      final value559 = json['email'];
      if (value559 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value559.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value559)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('displayName')) {
      final value560 = json['displayName'];
      if (value560 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'displayName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value560.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value560.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'displayName'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('locale')) {
      final value561 = json['locale'];
      if (value561 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'locale'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value561.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value561.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern8.hasMatch(value561)) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'locale'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenant',
        'email',
        'displayName',
        'locale',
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

/// Validation of [CustomerGuestSessionRequest] against its contract.
extension CustomerGuestSessionRequestValidation on CustomerGuestSessionRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerGuestSessionRequestSchema.validate(toJson());
}

/// Validator for [CustomerGuestClaims] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerGuestClaimsSchema {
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
    if (json.containsKey('guestIds')) {
      final value562 = json['guestIds'];
      if (value562 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'guestIds'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i563 = 0; i563 < value562.length; i563++) {
          final item564 = value562[i563];
          if (item564 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'guestIds'), '$i563'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (!_pattern0.hasMatch(item564)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'guestIds'), '$i563'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'guestIds'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CustomerGuestClaims] against its contract.
extension CustomerGuestClaimsValidation on CustomerGuestClaims {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerGuestClaimsSchema.validate(toJson());
}

/// Validator for [CustomerPhoneVerificationRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerPhoneVerificationRequestSchema {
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
    if (json.containsKey('phone')) {
      final value565 = json['phone'];
      if (value565 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'phone'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern12.hasMatch(value565)) {
          addFieldError(
            errors,
            joinPath(path, 'phone'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'phone'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'phone'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CustomerPhoneVerificationRequest] against its contract.
extension CustomerPhoneVerificationRequestValidation
    on CustomerPhoneVerificationRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerPhoneVerificationRequestSchema.validate(toJson());
}

/// Validator for [CustomerPhoneCodeRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerPhoneCodeRequestSchema {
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
    if (json.containsKey('code')) {
      final value566 = json['code'];
      if (value566 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'code'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern13.hasMatch(value566)) {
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
      if (!const <String>{'code'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CustomerPhoneCodeRequest] against its contract.
extension CustomerPhoneCodeRequestValidation on CustomerPhoneCodeRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerPhoneCodeRequestSchema.validate(toJson());
}

/// Validator for [CustomerSignInCodeRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerSignInCodeRequestSchema {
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
    if (json.containsKey('tenant')) {
      final value567 = json['tenant'];
      if (value567 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenant'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value567.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value567.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value567)) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('phone')) {
      final value568 = json['phone'];
      if (value568 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'phone'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern12.hasMatch(value568)) {
          addFieldError(
            errors,
            joinPath(path, 'phone'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'phone'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenant', 'phone'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CustomerSignInCodeRequest] against its contract.
extension CustomerSignInCodeRequestValidation on CustomerSignInCodeRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerSignInCodeRequestSchema.validate(toJson());
}

/// Validator for [CustomerCodeSignInRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerCodeSignInRequestSchema {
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
    if (json.containsKey('tenant')) {
      final value569 = json['tenant'];
      if (value569 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenant'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value569.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value569.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value569)) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('phone')) {
      final value570 = json['phone'];
      if (value570 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'phone'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern12.hasMatch(value570)) {
          addFieldError(
            errors,
            joinPath(path, 'phone'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'phone'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('code')) {
      final value571 = json['code'];
      if (value571 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'code'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern13.hasMatch(value571)) {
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
      if (!const <String>{'tenant', 'phone', 'code'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CustomerCodeSignInRequest] against its contract.
extension CustomerCodeSignInRequestValidation on CustomerCodeSignInRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerCodeSignInRequestSchema.validate(toJson());
}

/// Validator for [CustomerProfile] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerProfileSchema {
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
      final value572 = json['id'];
      if (value572 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value572)) {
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
    if (json.containsKey('tenantId')) {
      final value573 = json['tenantId'];
      if (value573 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value573)) {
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
    if (json.containsKey('email')) {
      final value574 = json['email'];
      if (value574 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'email'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value574.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value574)) {
          addFieldError(
            errors,
            joinPath(path, 'email'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'email'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('displayName')) {
      final value575 = json['displayName'];
      if (value575 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'displayName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value575.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value575.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'displayName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'displayName'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('locale')) {
      final value576 = json['locale'];
      if (value576 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'locale'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value576.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value576.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern8.hasMatch(value576)) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'locale'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value577 = json['status'];
      if (value577 is! String ||
          !const <String>{
            'pending_verification',
            'active',
            'guest',
            'claimed',
          }.contains(value577)) {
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
      final value578 = json['createdAt'];
      if (value578 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value578)) {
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
    if (json.containsKey('emailVerifiedAt')) {
      final value579 = json['emailVerifiedAt'];
      if (value579 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'emailVerifiedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value579)) {
          addFieldError(
            errors,
            joinPath(path, 'emailVerifiedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('phone')) {
      final value580 = json['phone'];
      if (value580 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'phone'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern12.hasMatch(value580)) {
          addFieldError(
            errors,
            joinPath(path, 'phone'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('phoneVerifiedAt')) {
      final value581 = json['phoneVerifiedAt'];
      if (value581 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'phoneVerifiedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value581)) {
          addFieldError(
            errors,
            joinPath(path, 'phoneVerifiedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
  }
}

/// Validation of [CustomerProfile] against its contract.
extension CustomerProfileValidation on CustomerProfile {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerProfileSchema.validate(toJson());
}

/// Validator for [CustomerPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerPageSchema {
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
      final value582 = json['items'];
      if (value582 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value582.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i583 = 0; i583 < value582.length; i583++) {
          final item584 = value582[i583];
          CustomerProfileSchema.check(
            item584,
            joinPath(joinPath(path, 'items'), '$i583'),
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
      final value585 = json['nextCursor'];
      if (value585 != null) {
        if (value585 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value585.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value585.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value585)) {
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

/// Validation of [CustomerPage] against its contract.
extension CustomerPageValidation on CustomerPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerPageSchema.validate(toJson());
}

/// Validator for [CustomerPermissionDefinition] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerPermissionDefinitionSchema {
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
      final value586 = json['key'];
      if (value586 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value586.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value586.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern14.hasMatch(value586)) {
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
    if (json.containsKey('description')) {
      final value587 = json['description'];
      if (value587 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'description'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value587.length > 200) {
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
  }
}

/// Validation of [CustomerPermissionDefinition] against its contract.
extension CustomerPermissionDefinitionValidation
    on CustomerPermissionDefinition {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerPermissionDefinitionSchema.validate(toJson());
}

/// Validator for [CustomerPermissionList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerPermissionListSchema {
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
      final value588 = json['items'];
      if (value588 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value588.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i589 = 0; i589 < value588.length; i589++) {
          final item590 = value588[i589];
          CustomerPermissionDefinitionSchema.check(
            item590,
            joinPath(joinPath(path, 'items'), '$i589'),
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

/// Validation of [CustomerPermissionList] against its contract.
extension CustomerPermissionListValidation on CustomerPermissionList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerPermissionListSchema.validate(toJson());
}

/// Validator for [DefineCustomerPermissionRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DefineCustomerPermissionRequestSchema {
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
      final value591 = json['key'];
      if (value591 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value591.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value591.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern14.hasMatch(value591)) {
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
    if (json.containsKey('description')) {
      final value592 = json['description'];
      if (value592 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'description'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value592.length > 200) {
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
    for (final key in json.keys) {
      if (!const <String>{'key', 'description'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DefineCustomerPermissionRequest] against its contract.
extension DefineCustomerPermissionRequestValidation
    on DefineCustomerPermissionRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      DefineCustomerPermissionRequestSchema.validate(toJson());
}

/// Validator for [DeleteCustomerPermissionRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeleteCustomerPermissionRequestSchema {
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
      final value593 = json['key'];
      if (value593 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'key'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value593.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value593.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern14.hasMatch(value593)) {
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
    for (final key in json.keys) {
      if (!const <String>{'key'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeleteCustomerPermissionRequest] against its contract.
extension DeleteCustomerPermissionRequestValidation
    on DeleteCustomerPermissionRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      DeleteCustomerPermissionRequestSchema.validate(toJson());
}

/// Validator for [CustomerRuleSet] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerRuleSetSchema {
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
      final value594 = json['id'];
      if (value594 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value594)) {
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
    if (json.containsKey('name')) {
      final value595 = json['name'];
      if (value595 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value595.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value595.length > 80) {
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
    if (json.containsKey('permissions')) {
      final value596 = json['permissions'];
      if (value596 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value596.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i597 = 0; i597 < value596.length; i597++) {
          final item598 = value596[i597];
          if (item598 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i597'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item598.length < 3) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i597'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item598.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i597'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
            if (!_pattern14.hasMatch(item598)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i597'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CustomerRuleSet] against its contract.
extension CustomerRuleSetValidation on CustomerRuleSet {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerRuleSetSchema.validate(toJson());
}

/// Validator for [CustomerRuleSetList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerRuleSetListSchema {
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
      final value599 = json['items'];
      if (value599 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value599.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i600 = 0; i600 < value599.length; i600++) {
          final item601 = value599[i600];
          CustomerRuleSetSchema.check(
            item601,
            joinPath(joinPath(path, 'items'), '$i600'),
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

/// Validation of [CustomerRuleSetList] against its contract.
extension CustomerRuleSetListValidation on CustomerRuleSetList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerRuleSetListSchema.validate(toJson());
}

/// Validator for [CreateCustomerRuleSetRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateCustomerRuleSetRequestSchema {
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
      final value602 = json['name'];
      if (value602 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value602.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value602.length > 80) {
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
    if (json.containsKey('permissions')) {
      final value603 = json['permissions'];
      if (value603 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value603.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i604 = 0; i604 < value603.length; i604++) {
          final item605 = value603[i604];
          if (item605 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i604'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item605.length < 3) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i604'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item605.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i604'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
            if (!_pattern14.hasMatch(item605)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i604'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'name', 'permissions'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CreateCustomerRuleSetRequest] against its contract.
extension CreateCustomerRuleSetRequestValidation
    on CreateCustomerRuleSetRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CreateCustomerRuleSetRequestSchema.validate(toJson());
}

/// Validator for [UpdateCustomerRuleSetRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UpdateCustomerRuleSetRequestSchema {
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
    if (json.containsKey('ruleSetId')) {
      final value606 = json['ruleSetId'];
      if (value606 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ruleSetId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value606)) {
          addFieldError(
            errors,
            joinPath(path, 'ruleSetId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'ruleSetId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value607 = json['name'];
      if (value607 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value607.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value607.length > 80) {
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
    if (json.containsKey('permissions')) {
      final value608 = json['permissions'];
      if (value608 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value608.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i609 = 0; i609 < value608.length; i609++) {
          final item610 = value608[i609];
          if (item610 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i609'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item610.length < 3) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i609'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item610.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i609'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
            if (!_pattern14.hasMatch(item610)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i609'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'ruleSetId', 'name', 'permissions'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [UpdateCustomerRuleSetRequest] against its contract.
extension UpdateCustomerRuleSetRequestValidation
    on UpdateCustomerRuleSetRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      UpdateCustomerRuleSetRequestSchema.validate(toJson());
}

/// Validator for [DeleteCustomerRuleSetRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeleteCustomerRuleSetRequestSchema {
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
    if (json.containsKey('ruleSetId')) {
      final value611 = json['ruleSetId'];
      if (value611 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ruleSetId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value611)) {
          addFieldError(
            errors,
            joinPath(path, 'ruleSetId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'ruleSetId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'ruleSetId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeleteCustomerRuleSetRequest] against its contract.
extension DeleteCustomerRuleSetRequestValidation
    on DeleteCustomerRuleSetRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      DeleteCustomerRuleSetRequestSchema.validate(toJson());
}

/// Validator for [CustomerGroup] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerGroupSchema {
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
      final value612 = json['id'];
      if (value612 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value612)) {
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
    if (json.containsKey('name')) {
      final value613 = json['name'];
      if (value613 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value613.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value613.length > 80) {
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
    if (json.containsKey('everyCustomer')) {
      final value614 = json['everyCustomer'];
      if (value614 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'everyCustomer'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'everyCustomer'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CustomerGroup] against its contract.
extension CustomerGroupValidation on CustomerGroup {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerGroupSchema.validate(toJson());
}

/// Validator for [CustomerGroupList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerGroupListSchema {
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
      final value615 = json['items'];
      if (value615 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value615.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i616 = 0; i616 < value615.length; i616++) {
          final item617 = value615[i616];
          CustomerGroupSchema.check(
            item617,
            joinPath(joinPath(path, 'items'), '$i616'),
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

/// Validation of [CustomerGroupList] against its contract.
extension CustomerGroupListValidation on CustomerGroupList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerGroupListSchema.validate(toJson());
}

/// Validator for [CreateCustomerGroupRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateCustomerGroupRequestSchema {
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
      final value618 = json['name'];
      if (value618 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value618.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value618.length > 80) {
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
    if (json.containsKey('everyCustomer')) {
      final value619 = json['everyCustomer'];
      if (value619 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'everyCustomer'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'everyCustomer'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'name', 'everyCustomer'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CreateCustomerGroupRequest] against its contract.
extension CreateCustomerGroupRequestValidation on CreateCustomerGroupRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CreateCustomerGroupRequestSchema.validate(toJson());
}

/// Validator for [UpdateCustomerGroupRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UpdateCustomerGroupRequestSchema {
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
    if (json.containsKey('groupId')) {
      final value620 = json['groupId'];
      if (value620 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'groupId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value620)) {
          addFieldError(
            errors,
            joinPath(path, 'groupId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('name')) {
      final value621 = json['name'];
      if (value621 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value621.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value621.length > 80) {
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
    if (json.containsKey('everyCustomer')) {
      final value622 = json['everyCustomer'];
      if (value622 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'everyCustomer'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'everyCustomer'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'groupId', 'name', 'everyCustomer'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [UpdateCustomerGroupRequest] against its contract.
extension UpdateCustomerGroupRequestValidation on UpdateCustomerGroupRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      UpdateCustomerGroupRequestSchema.validate(toJson());
}

/// Validator for [DeleteCustomerGroupRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeleteCustomerGroupRequestSchema {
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
    if (json.containsKey('groupId')) {
      final value623 = json['groupId'];
      if (value623 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'groupId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value623)) {
          addFieldError(
            errors,
            joinPath(path, 'groupId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'groupId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeleteCustomerGroupRequest] against its contract.
extension DeleteCustomerGroupRequestValidation on DeleteCustomerGroupRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      DeleteCustomerGroupRequestSchema.validate(toJson());
}

/// Validator for [CustomerGroupMember] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerGroupMemberSchema {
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
    if (json.containsKey('customerId')) {
      final value624 = json['customerId'];
      if (value624 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'customerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value624)) {
          addFieldError(
            errors,
            joinPath(path, 'customerId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('addedAt')) {
      final value625 = json['addedAt'];
      if (value625 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'addedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value625)) {
          addFieldError(
            errors,
            joinPath(path, 'addedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'addedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('expiresAt')) {
      final value626 = json['expiresAt'];
      if (value626 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value626)) {
          addFieldError(
            errors,
            joinPath(path, 'expiresAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
  }
}

/// Validation of [CustomerGroupMember] against its contract.
extension CustomerGroupMemberValidation on CustomerGroupMember {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerGroupMemberSchema.validate(toJson());
}

/// Validator for [CustomerGroupMemberPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerGroupMemberPageSchema {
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
      final value627 = json['items'];
      if (value627 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value627.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i628 = 0; i628 < value627.length; i628++) {
          final item629 = value627[i628];
          CustomerGroupMemberSchema.check(
            item629,
            joinPath(joinPath(path, 'items'), '$i628'),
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
      final value630 = json['nextCursor'];
      if (value630 != null) {
        if (value630 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value630.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value630.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern3.hasMatch(value630)) {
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

/// Validation of [CustomerGroupMemberPage] against its contract.
extension CustomerGroupMemberPageValidation on CustomerGroupMemberPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CustomerGroupMemberPageSchema.validate(toJson());
}

/// Validator for [ListCustomerGroupMembersRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListCustomerGroupMembersRequestSchema {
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
    if (json.containsKey('groupId')) {
      final value631 = json['groupId'];
      if (value631 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'groupId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value631)) {
          addFieldError(
            errors,
            joinPath(path, 'groupId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('limit')) {
      final value632 = json['limit'];
      if (value632 is! num ||
          !value632.isFinite ||
          value632 != value632.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'limit'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value632 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value632 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    if (json.containsKey('after')) {
      final value633 = json['after'];
      if (value633 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'after'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value633.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value633.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value633)) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'groupId', 'limit', 'after'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ListCustomerGroupMembersRequest] against its contract.
extension ListCustomerGroupMembersRequestValidation
    on ListCustomerGroupMembersRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ListCustomerGroupMembersRequestSchema.validate(toJson());
}

/// Validator for [AddCustomerGroupMemberRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AddCustomerGroupMemberRequestSchema {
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
    if (json.containsKey('groupId')) {
      final value634 = json['groupId'];
      if (value634 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'groupId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value634)) {
          addFieldError(
            errors,
            joinPath(path, 'groupId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('customerId')) {
      final value635 = json['customerId'];
      if (value635 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'customerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value635)) {
          addFieldError(
            errors,
            joinPath(path, 'customerId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('expiresAt')) {
      final value636 = json['expiresAt'];
      if (value636 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value636)) {
          addFieldError(
            errors,
            joinPath(path, 'expiresAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'groupId', 'customerId', 'expiresAt'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [AddCustomerGroupMemberRequest] against its contract.
extension AddCustomerGroupMemberRequestValidation
    on AddCustomerGroupMemberRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      AddCustomerGroupMemberRequestSchema.validate(toJson());
}

/// Validator for [RemoveCustomerGroupMemberRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RemoveCustomerGroupMemberRequestSchema {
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
    if (json.containsKey('groupId')) {
      final value637 = json['groupId'];
      if (value637 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'groupId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value637)) {
          addFieldError(
            errors,
            joinPath(path, 'groupId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('customerId')) {
      final value638 = json['customerId'];
      if (value638 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'customerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value638)) {
          addFieldError(
            errors,
            joinPath(path, 'customerId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'groupId', 'customerId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RemoveCustomerGroupMemberRequest] against its contract.
extension RemoveCustomerGroupMemberRequestValidation
    on RemoveCustomerGroupMemberRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RemoveCustomerGroupMemberRequestSchema.validate(toJson());
}

/// Validator for [CustomerGrant] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerGrantSchema {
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
      final value639 = json['id'];
      if (value639 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value639)) {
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
    if (json.containsKey('subject')) {
      final value640 = json['subject'];
      if (value640 is! String ||
          !const <String>{'group', 'customer'}.contains(value640)) {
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
    if (json.containsKey('subjectId')) {
      final value641 = json['subjectId'];
      if (value641 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'subjectId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value641)) {
          addFieldError(
            errors,
            joinPath(path, 'subjectId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'subjectId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('ruleSetId')) {
      final value642 = json['ruleSetId'];
      if (value642 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ruleSetId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value642)) {
          addFieldError(
            errors,
            joinPath(path, 'ruleSetId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('permission')) {
      final value643 = json['permission'];
      if (value643 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'permission'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value643.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'permission'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value643.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'permission'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern14.hasMatch(value643)) {
          addFieldError(
            errors,
            joinPath(path, 'permission'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('expiresAt')) {
      final value644 = json['expiresAt'];
      if (value644 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value644)) {
          addFieldError(
            errors,
            joinPath(path, 'expiresAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('createdAt')) {
      final value645 = json['createdAt'];
      if (value645 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value645)) {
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

/// Validation of [CustomerGrant] against its contract.
extension CustomerGrantValidation on CustomerGrant {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerGrantSchema.validate(toJson());
}

/// Validator for [CustomerGrantList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerGrantListSchema {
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
      final value646 = json['items'];
      if (value646 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value646.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i647 = 0; i647 < value646.length; i647++) {
          final item648 = value646[i647];
          CustomerGrantSchema.check(
            item648,
            joinPath(joinPath(path, 'items'), '$i647'),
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

/// Validation of [CustomerGrantList] against its contract.
extension CustomerGrantListValidation on CustomerGrantList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerGrantListSchema.validate(toJson());
}

/// Validator for [ListCustomerGrantsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListCustomerGrantsRequestSchema {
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
    if (json.containsKey('subject')) {
      final value649 = json['subject'];
      if (value649 is! String ||
          !const <String>{'group', 'customer'}.contains(value649)) {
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
    if (json.containsKey('subjectId')) {
      final value650 = json['subjectId'];
      if (value650 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'subjectId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value650)) {
          addFieldError(
            errors,
            joinPath(path, 'subjectId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'subjectId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'subject', 'subjectId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ListCustomerGrantsRequest] against its contract.
extension ListCustomerGrantsRequestValidation on ListCustomerGrantsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ListCustomerGrantsRequestSchema.validate(toJson());
}

/// Validator for [CreateCustomerGrantRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateCustomerGrantRequestSchema {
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
    if (json.containsKey('subject')) {
      final value651 = json['subject'];
      if (value651 is! String ||
          !const <String>{'group', 'customer'}.contains(value651)) {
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
    if (json.containsKey('subjectId')) {
      final value652 = json['subjectId'];
      if (value652 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'subjectId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value652)) {
          addFieldError(
            errors,
            joinPath(path, 'subjectId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'subjectId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('ruleSetId')) {
      final value653 = json['ruleSetId'];
      if (value653 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ruleSetId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value653)) {
          addFieldError(
            errors,
            joinPath(path, 'ruleSetId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('permission')) {
      final value654 = json['permission'];
      if (value654 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'permission'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value654.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'permission'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value654.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'permission'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern14.hasMatch(value654)) {
          addFieldError(
            errors,
            joinPath(path, 'permission'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    if (json.containsKey('expiresAt')) {
      final value655 = json['expiresAt'];
      if (value655 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'expiresAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value655)) {
          addFieldError(
            errors,
            joinPath(path, 'expiresAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{
        'subject',
        'subjectId',
        'ruleSetId',
        'permission',
        'expiresAt',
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

/// Validation of [CreateCustomerGrantRequest] against its contract.
extension CreateCustomerGrantRequestValidation on CreateCustomerGrantRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CreateCustomerGrantRequestSchema.validate(toJson());
}

/// Validator for [RevokeCustomerGrantRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RevokeCustomerGrantRequestSchema {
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
    if (json.containsKey('grantId')) {
      final value656 = json['grantId'];
      if (value656 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'grantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value656)) {
          addFieldError(
            errors,
            joinPath(path, 'grantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'grantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'grantId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RevokeCustomerGrantRequest] against its contract.
extension RevokeCustomerGrantRequestValidation on RevokeCustomerGrantRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RevokeCustomerGrantRequestSchema.validate(toJson());
}

/// Validator for [GetCustomerAccessRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class GetCustomerAccessRequestSchema {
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
    if (json.containsKey('customerId')) {
      final value657 = json['customerId'];
      if (value657 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'customerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value657)) {
          addFieldError(
            errors,
            joinPath(path, 'customerId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'customerId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [GetCustomerAccessRequest] against its contract.
extension GetCustomerAccessRequestValidation on GetCustomerAccessRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      GetCustomerAccessRequestSchema.validate(toJson());
}

/// Validator for [CustomerAccess] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerAccessSchema {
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
    if (json.containsKey('customerId')) {
      final value658 = json['customerId'];
      if (value658 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'customerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value658)) {
          addFieldError(
            errors,
            joinPath(path, 'customerId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('permissions')) {
      final value659 = json['permissions'];
      if (value659 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value659.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i660 = 0; i660 < value659.length; i660++) {
          final item661 = value659[i660];
          if (item661 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i660'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item661.length < 3) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i660'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item661.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i660'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
            if (!_pattern14.hasMatch(item661)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i660'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('groupIds')) {
      final value662 = json['groupIds'];
      if (value662 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groupIds'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value662.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'groupIds'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i663 = 0; i663 < value662.length; i663++) {
          final item664 = value662[i663];
          if (item664 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groupIds'), '$i663'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (!_pattern0.hasMatch(item664)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groupIds'), '$i663'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groupIds'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('grants')) {
      final value665 = json['grants'];
      if (value665 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'grants'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value665.length > 10100) {
          addFieldError(
            errors,
            joinPath(path, 'grants'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i666 = 0; i666 < value665.length; i666++) {
          final item667 = value665[i666];
          CustomerGrantSchema.check(
            item667,
            joinPath(joinPath(path, 'grants'), '$i666'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'grants'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CustomerAccess] against its contract.
extension CustomerAccessValidation on CustomerAccess {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerAccessSchema.validate(toJson());
}

/// Validator for [CustomerPermissionSet] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerPermissionSetSchema {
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
    if (json.containsKey('permissions')) {
      final value668 = json['permissions'];
      if (value668 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'permissions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value668.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'permissions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i669 = 0; i669 < value668.length; i669++) {
          final item670 = value668[i669];
          if (item670 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'permissions'), '$i669'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item670.length < 3) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i669'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item670.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i669'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
            if (!_pattern14.hasMatch(item670)) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'permissions'), '$i669'),
                PlatformErrorCode.validationInvalidFormat.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'permissions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CustomerPermissionSet] against its contract.
extension CustomerPermissionSetValidation on CustomerPermissionSet {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerPermissionSetSchema.validate(toJson());
}

/// Validator for [GetCustomerPermissionsInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class GetCustomerPermissionsInputSchema {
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
      final value671 = json['tenantId'];
      if (value671 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value671)) {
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
    if (json.containsKey('customerId')) {
      final value672 = json['customerId'];
      if (value672 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'customerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value672)) {
          addFieldError(
            errors,
            joinPath(path, 'customerId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'customerId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [GetCustomerPermissionsInput] against its contract.
extension GetCustomerPermissionsInputValidation on GetCustomerPermissionsInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      GetCustomerPermissionsInputSchema.validate(toJson());
}

/// Validator for [CustomerLinkedAccount] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerLinkedAccountSchema {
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
      final value673 = json['tenantId'];
      if (value673 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value673)) {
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
    if (json.containsKey('tenantSlug')) {
      final value674 = json['tenantSlug'];
      if (value674 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantSlug'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value674.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'tenantSlug'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value674.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'tenantSlug'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value674)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantSlug'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantSlug'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenantName')) {
      final value675 = json['tenantName'];
      if (value675 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantName'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value675.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'tenantName'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value675.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'tenantName'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantName'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('customerId')) {
      final value676 = json['customerId'];
      if (value676 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'customerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value676)) {
          addFieldError(
            errors,
            joinPath(path, 'customerId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'customerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('linkedAt')) {
      final value677 = json['linkedAt'];
      if (value677 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'linkedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value677)) {
          addFieldError(
            errors,
            joinPath(path, 'linkedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'linkedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('current')) {
      final value678 = json['current'];
      if (value678 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'current'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'current'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CustomerLinkedAccount] against its contract.
extension CustomerLinkedAccountValidation on CustomerLinkedAccount {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerLinkedAccountSchema.validate(toJson());
}

/// Validator for [CustomerLinkList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CustomerLinkListSchema {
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
      final value679 = json['items'];
      if (value679 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value679.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i680 = 0; i680 < value679.length; i680++) {
          final item681 = value679[i680];
          CustomerLinkedAccountSchema.check(
            item681,
            joinPath(joinPath(path, 'items'), '$i680'),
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

/// Validation of [CustomerLinkList] against its contract.
extension CustomerLinkListValidation on CustomerLinkList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CustomerLinkListSchema.validate(toJson());
}

/// Validator for [LinkCustomerAccountRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class LinkCustomerAccountRequestSchema {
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
    if (json.containsKey('tenant')) {
      final value682 = json['tenant'];
      if (value682 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenant'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value682.length < 3) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value682.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern10.hasMatch(value682)) {
          addFieldError(
            errors,
            joinPath(path, 'tenant'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('password')) {
      final value683 = json['password'];
      if (value683 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'password'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value683.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'password'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value683.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'password'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'password'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenant', 'password'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [LinkCustomerAccountRequest] against its contract.
extension LinkCustomerAccountRequestValidation on LinkCustomerAccountRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      LinkCustomerAccountRequestSchema.validate(toJson());
}

/// Validator for [UnlinkCustomerAccountRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UnlinkCustomerAccountRequestSchema {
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
      final value684 = json['tenantId'];
      if (value684 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value684)) {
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

/// Validation of [UnlinkCustomerAccountRequest] against its contract.
extension UnlinkCustomerAccountRequestValidation
    on UnlinkCustomerAccountRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      UnlinkCustomerAccountRequestSchema.validate(toJson());
}

/// Validator for [SwitchCustomerBusinessRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SwitchCustomerBusinessRequestSchema {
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
      final value685 = json['tenantId'];
      if (value685 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value685)) {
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

/// Validation of [SwitchCustomerBusinessRequest] against its contract.
extension SwitchCustomerBusinessRequestValidation
    on SwitchCustomerBusinessRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      SwitchCustomerBusinessRequestSchema.validate(toJson());
}
