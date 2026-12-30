// ignore_for_file: deprecated_member_use
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_es.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('es'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In es, this message translates to:
  /// **'Plataforma'**
  String get appTitle;

  /// No description provided for @actionRetry.
  ///
  /// In es, this message translates to:
  /// **'Reintentar'**
  String get actionRetry;

  /// No description provided for @actionCancel.
  ///
  /// In es, this message translates to:
  /// **'Cancelar'**
  String get actionCancel;

  /// No description provided for @actionSave.
  ///
  /// In es, this message translates to:
  /// **'Guardar'**
  String get actionSave;

  /// No description provided for @actionSignIn.
  ///
  /// In es, this message translates to:
  /// **'Iniciar sesión'**
  String get actionSignIn;

  /// No description provided for @actionSignInWithPasskey.
  ///
  /// In es, this message translates to:
  /// **'Iniciar sesión con passkey'**
  String get actionSignInWithPasskey;

  /// No description provided for @actionSignOut.
  ///
  /// In es, this message translates to:
  /// **'Cerrar sesión'**
  String get actionSignOut;

  /// No description provided for @menuMore.
  ///
  /// In es, this message translates to:
  /// **'Más'**
  String get menuMore;

  /// No description provided for @demoModeTitle.
  ///
  /// In es, this message translates to:
  /// **'Modo demostración'**
  String get demoModeTitle;

  /// No description provided for @demoModeHint.
  ///
  /// In es, this message translates to:
  /// **'Estás viendo datos de ejemplo. Elige un perfil para entrar.'**
  String get demoModeHint;

  /// No description provided for @demoSignInCustomer.
  ///
  /// In es, this message translates to:
  /// **'Entrar como cliente'**
  String get demoSignInCustomer;

  /// No description provided for @demoSignInCustomerNoAssistant.
  ///
  /// In es, this message translates to:
  /// **'Entrar como cliente sin asistente'**
  String get demoSignInCustomerNoAssistant;

  /// No description provided for @demoSignInTenantAdmin.
  ///
  /// In es, this message translates to:
  /// **'Entrar como administrador del tenant'**
  String get demoSignInTenantAdmin;

  /// No description provided for @demoSignInSuperAdmin.
  ///
  /// In es, this message translates to:
  /// **'Entrar como superadministrador'**
  String get demoSignInSuperAdmin;

  /// No description provided for @forbiddenTitle.
  ///
  /// In es, this message translates to:
  /// **'Acceso denegado'**
  String get forbiddenTitle;

  /// No description provided for @forbiddenMessage.
  ///
  /// In es, this message translates to:
  /// **'No tienes permiso para ver esta página.'**
  String get forbiddenMessage;

  /// No description provided for @stepUpTitle.
  ///
  /// In es, this message translates to:
  /// **'Verificación adicional'**
  String get stepUpTitle;

  /// No description provided for @stepUpMessage.
  ///
  /// In es, this message translates to:
  /// **'Esta sección exige que confirmes tu identidad con un segundo factor.'**
  String get stepUpMessage;

  /// No description provided for @stepUpDemoVerify.
  ///
  /// In es, this message translates to:
  /// **'Verificar (demostración)'**
  String get stepUpDemoVerify;

  /// No description provided for @signInEmail.
  ///
  /// In es, this message translates to:
  /// **'Email'**
  String get signInEmail;

  /// No description provided for @signInPassword.
  ///
  /// In es, this message translates to:
  /// **'Contraseña'**
  String get signInPassword;

  /// No description provided for @mfaChooseMethod.
  ///
  /// In es, this message translates to:
  /// **'Elige cómo quieres recibir el código de verificación.'**
  String get mfaChooseMethod;

  /// No description provided for @mfaMethodDeviceOtp.
  ///
  /// In es, this message translates to:
  /// **'Código en tu dispositivo de confianza'**
  String get mfaMethodDeviceOtp;

  /// No description provided for @mfaMethodEmailOtp.
  ///
  /// In es, this message translates to:
  /// **'Código por email'**
  String get mfaMethodEmailOtp;

  /// No description provided for @mfaMethodTotp.
  ///
  /// In es, this message translates to:
  /// **'App de autenticación'**
  String get mfaMethodTotp;

  /// No description provided for @mfaMethodRecoveryCode.
  ///
  /// In es, this message translates to:
  /// **'Código de recuperación'**
  String get mfaMethodRecoveryCode;

  /// No description provided for @mfaCode.
  ///
  /// In es, this message translates to:
  /// **'Código de verificación'**
  String get mfaCode;

  /// No description provided for @mfaVerify.
  ///
  /// In es, this message translates to:
  /// **'Verificar'**
  String get mfaVerify;

  /// No description provided for @signInDisplayName.
  ///
  /// In es, this message translates to:
  /// **'Nombre'**
  String get signInDisplayName;

  /// No description provided for @signUpTitle.
  ///
  /// In es, this message translates to:
  /// **'Crear cuenta'**
  String get signUpTitle;

  /// No description provided for @signUpAction.
  ///
  /// In es, this message translates to:
  /// **'Crear cuenta'**
  String get signUpAction;

  /// No description provided for @signUpLink.
  ///
  /// In es, this message translates to:
  /// **'¿No tienes cuenta? Crea una'**
  String get signUpLink;

  /// No description provided for @signUpCodeMessage.
  ///
  /// In es, this message translates to:
  /// **'Te enviamos un código a {email}. Escríbelo para confirmar tu correo.'**
  String signUpCodeMessage(String email);

  /// No description provided for @signUpResend.
  ///
  /// In es, this message translates to:
  /// **'Enviar otro código'**
  String get signUpResend;

  /// No description provided for @signUpResent.
  ///
  /// In es, this message translates to:
  /// **'Te enviamos un código nuevo.'**
  String get signUpResent;

  /// No description provided for @signUpDone.
  ///
  /// In es, this message translates to:
  /// **'Tu correo está confirmado. Ya puedes entrar.'**
  String get signUpDone;

  /// No description provided for @passwordResetTitle.
  ///
  /// In es, this message translates to:
  /// **'Restablecer contraseña'**
  String get passwordResetTitle;

  /// No description provided for @passwordResetLink.
  ///
  /// In es, this message translates to:
  /// **'¿Olvidaste tu contraseña?'**
  String get passwordResetLink;

  /// No description provided for @passwordResetAction.
  ///
  /// In es, this message translates to:
  /// **'Enviar código'**
  String get passwordResetAction;

  /// No description provided for @passwordResetCodeMessage.
  ///
  /// In es, this message translates to:
  /// **'Si el correo tiene una cuenta, te enviamos un código. Escríbelo con tu nueva contraseña.'**
  String get passwordResetCodeMessage;

  /// No description provided for @passwordResetNewPassword.
  ///
  /// In es, this message translates to:
  /// **'Nueva contraseña'**
  String get passwordResetNewPassword;

  /// No description provided for @passwordResetConfirm.
  ///
  /// In es, this message translates to:
  /// **'Cambiar contraseña'**
  String get passwordResetConfirm;

  /// No description provided for @passwordResetDone.
  ///
  /// In es, this message translates to:
  /// **'Tu contraseña cambió. Entra con la nueva.'**
  String get passwordResetDone;

  /// No description provided for @backToSignIn.
  ///
  /// In es, this message translates to:
  /// **'Volver a entrar'**
  String get backToSignIn;

  /// No description provided for @tenantsTitle.
  ///
  /// In es, this message translates to:
  /// **'Tus empresas'**
  String get tenantsTitle;

  /// No description provided for @tenantsCurrent.
  ///
  /// In es, this message translates to:
  /// **'Actual'**
  String get tenantsCurrent;

  /// No description provided for @tenantsSwitch.
  ///
  /// In es, this message translates to:
  /// **'Cambiar'**
  String get tenantsSwitch;

  /// No description provided for @tenantsInvitation.
  ///
  /// In es, this message translates to:
  /// **'Aceptar una invitación'**
  String get tenantsInvitation;

  /// No description provided for @tenantsInvitationAccept.
  ///
  /// In es, this message translates to:
  /// **'Aceptar'**
  String get tenantsInvitationAccept;

  /// No description provided for @goHome.
  ///
  /// In es, this message translates to:
  /// **'Ir al inicio'**
  String get goHome;

  /// No description provided for @loading.
  ///
  /// In es, this message translates to:
  /// **'Cargando'**
  String get loading;

  /// No description provided for @errorCodeLabel.
  ///
  /// In es, this message translates to:
  /// **'Código'**
  String get errorCodeLabel;

  /// No description provided for @errorTraceIdLabel.
  ///
  /// In es, this message translates to:
  /// **'ID de traza'**
  String get errorTraceIdLabel;

  /// No description provided for @errorCodeLine.
  ///
  /// In es, this message translates to:
  /// **'Código: {code}'**
  String errorCodeLine(String code);

  /// No description provided for @errorTraceIdLine.
  ///
  /// In es, this message translates to:
  /// **'ID de traza: {traceId}'**
  String errorTraceIdLine(String traceId);

  /// No description provided for @metaSeparator.
  ///
  /// In es, this message translates to:
  /// **' · '**
  String get metaSeparator;

  /// No description provided for @notFound.
  ///
  /// In es, this message translates to:
  /// **'Página no encontrada.'**
  String get notFound;

  /// No description provided for @confirm.
  ///
  /// In es, this message translates to:
  /// **'Confirmar'**
  String get confirm;

  /// No description provided for @delete.
  ///
  /// In es, this message translates to:
  /// **'Eliminar'**
  String get delete;

  /// No description provided for @edit.
  ///
  /// In es, this message translates to:
  /// **'Editar'**
  String get edit;

  /// No description provided for @close.
  ///
  /// In es, this message translates to:
  /// **'Cerrar'**
  String get close;

  /// No description provided for @back.
  ///
  /// In es, this message translates to:
  /// **'Volver'**
  String get back;

  /// No description provided for @search.
  ///
  /// In es, this message translates to:
  /// **'Buscar'**
  String get search;

  /// No description provided for @loadMore.
  ///
  /// In es, this message translates to:
  /// **'Cargar más'**
  String get loadMore;

  /// No description provided for @emptyListTitle.
  ///
  /// In es, this message translates to:
  /// **'Todavía no hay elementos.'**
  String get emptyListTitle;

  /// No description provided for @error_platform_validation_invalid_input.
  ///
  /// In es, this message translates to:
  /// **'Revisa los datos. Algún campo tiene un formato no válido.'**
  String get error_platform_validation_invalid_input;

  /// No description provided for @error_platform_validation_required.
  ///
  /// In es, this message translates to:
  /// **'Falta completar un campo obligatorio.'**
  String get error_platform_validation_required;

  /// No description provided for @error_platform_internal_unexpected.
  ///
  /// In es, this message translates to:
  /// **'Ocurrió un error inesperado. Intenta de nuevo.'**
  String get error_platform_internal_unexpected;

  /// No description provided for @error_platform_auth_unauthenticated.
  ///
  /// In es, this message translates to:
  /// **'Inicia sesión para continuar.'**
  String get error_platform_auth_unauthenticated;

  /// No description provided for @error_platform_auth_forbidden.
  ///
  /// In es, this message translates to:
  /// **'No tienes permiso para realizar esta acción.'**
  String get error_platform_auth_forbidden;

  /// No description provided for @error_platform_rate_limit_exceeded.
  ///
  /// In es, this message translates to:
  /// **'Hiciste demasiadas solicitudes. Espera un momento.'**
  String get error_platform_rate_limit_exceeded;

  /// No description provided for @error_platform_api_version_sunset.
  ///
  /// In es, this message translates to:
  /// **'Esta versión de la aplicación ya no está disponible. Actualízala.'**
  String get error_platform_api_version_sunset;

  /// No description provided for @error_platform_resource_not_found.
  ///
  /// In es, this message translates to:
  /// **'No encontramos lo que buscas.'**
  String get error_platform_resource_not_found;

  /// No description provided for @error_platform_conflict_version_mismatch.
  ///
  /// In es, this message translates to:
  /// **'El contenido cambió. Vuelve a cargarlo.'**
  String get error_platform_conflict_version_mismatch;

  /// No description provided for @error_platform_kernel_invalid_id.
  ///
  /// In es, this message translates to:
  /// **'El identificador no es válido.'**
  String get error_platform_kernel_invalid_id;

  /// No description provided for @error_platform_sharding_key_missing.
  ///
  /// In es, this message translates to:
  /// **'Falta un dato necesario para procesar la solicitud.'**
  String get error_platform_sharding_key_missing;

  /// No description provided for @error_platform_sharding_cross_shard_tx.
  ///
  /// In es, this message translates to:
  /// **'No podemos completar esta operación con datos guardados en lugares distintos.'**
  String get error_platform_sharding_cross_shard_tx;

  /// No description provided for @error_platform_sharding_tenant_migrating.
  ///
  /// In es, this message translates to:
  /// **'Estamos actualizando tus datos. Intenta de nuevo en unos minutos.'**
  String get error_platform_sharding_tenant_migrating;

  /// No description provided for @error_platform_validation_invalid_type.
  ///
  /// In es, this message translates to:
  /// **'Un campo tiene un tipo de dato no válido.'**
  String get error_platform_validation_invalid_type;

  /// No description provided for @error_platform_validation_invalid_format.
  ///
  /// In es, this message translates to:
  /// **'Un campo no tiene el formato esperado.'**
  String get error_platform_validation_invalid_format;

  /// No description provided for @error_platform_validation_invalid_enum.
  ///
  /// In es, this message translates to:
  /// **'Elige una de las opciones permitidas.'**
  String get error_platform_validation_invalid_enum;

  /// No description provided for @error_platform_validation_too_short.
  ///
  /// In es, this message translates to:
  /// **'El valor es demasiado corto.'**
  String get error_platform_validation_too_short;

  /// No description provided for @error_platform_validation_too_long.
  ///
  /// In es, this message translates to:
  /// **'El valor es demasiado largo.'**
  String get error_platform_validation_too_long;

  /// No description provided for @error_platform_validation_too_small.
  ///
  /// In es, this message translates to:
  /// **'El valor es menor que el mínimo permitido.'**
  String get error_platform_validation_too_small;

  /// No description provided for @error_platform_validation_too_large.
  ///
  /// In es, this message translates to:
  /// **'El valor es mayor que el máximo permitido.'**
  String get error_platform_validation_too_large;

  /// No description provided for @error_platform_validation_unknown_field.
  ///
  /// In es, this message translates to:
  /// **'La solicitud incluye un dato que no se esperaba.'**
  String get error_platform_validation_unknown_field;

  /// No description provided for @error_platform_sharding_tenant_not_writable.
  ///
  /// In es, this message translates to:
  /// **'Estamos haciendo mantenimiento. Por ahora solo puedes consultar.'**
  String get error_platform_sharding_tenant_not_writable;

  /// No description provided for @error_platform_sharding_wrong_region.
  ///
  /// In es, this message translates to:
  /// **'Tu organización vive en otra región. Reintentando allá.'**
  String get error_platform_sharding_wrong_region;

  /// No description provided for @error_platform_criteria_unknown_field.
  ///
  /// In es, this message translates to:
  /// **'No se puede filtrar ni ordenar por ese campo.'**
  String get error_platform_criteria_unknown_field;

  /// No description provided for @error_platform_criteria_invalid_value.
  ///
  /// In es, this message translates to:
  /// **'La búsqueda tiene un valor no válido.'**
  String get error_platform_criteria_invalid_value;

  /// No description provided for @error_platform_criteria_invalid_limit.
  ///
  /// In es, this message translates to:
  /// **'La cantidad de resultados por página no es válida.'**
  String get error_platform_criteria_invalid_limit;

  /// No description provided for @error_platform_resilience_circuit_open.
  ///
  /// In es, this message translates to:
  /// **'Un servicio no está disponible por ahora. Intenta en unos minutos.'**
  String get error_platform_resilience_circuit_open;

  /// No description provided for @error_platform_resilience_timeout.
  ///
  /// In es, this message translates to:
  /// **'La operación tardó demasiado. Intenta de nuevo.'**
  String get error_platform_resilience_timeout;

  /// No description provided for @error_platform_resilience_bulkhead_full.
  ///
  /// In es, this message translates to:
  /// **'Hay muchas operaciones en curso. Intenta en unos instantes.'**
  String get error_platform_resilience_bulkhead_full;

  /// No description provided for @error_platform_resilience_overloaded.
  ///
  /// In es, this message translates to:
  /// **'El servicio está ocupado. Intenta en unos instantes.'**
  String get error_platform_resilience_overloaded;

  /// No description provided for @error_platform_dependency_unavailable.
  ///
  /// In es, this message translates to:
  /// **'Un servicio no está disponible temporalmente. Intenta de nuevo en un momento.'**
  String get error_platform_dependency_unavailable;

  /// No description provided for @error_platform_auth_token_expired.
  ///
  /// In es, this message translates to:
  /// **'Tu acceso venció. Actualizando la sesión.'**
  String get error_platform_auth_token_expired;

  /// No description provided for @error_platform_auth_origin_rejected.
  ///
  /// In es, this message translates to:
  /// **'Esta solicitud no viene de un origen permitido.'**
  String get error_platform_auth_origin_rejected;

  /// No description provided for @error_platform_api_unsupported_version.
  ///
  /// In es, this message translates to:
  /// **'Esta versión de la aplicación no es compatible. Actualízala.'**
  String get error_platform_api_unsupported_version;

  /// No description provided for @error_platform_http_payload_too_large.
  ///
  /// In es, this message translates to:
  /// **'Lo que enviaste es demasiado grande.'**
  String get error_platform_http_payload_too_large;

  /// No description provided for @error_platform_http_unsupported_media_type.
  ///
  /// In es, this message translates to:
  /// **'No se pudo enviar ese tipo de contenido.'**
  String get error_platform_http_unsupported_media_type;

  /// No description provided for @error_platform_http_malformed_body.
  ///
  /// In es, this message translates to:
  /// **'No se pudo leer lo que enviaste. Inténtalo de nuevo.'**
  String get error_platform_http_malformed_body;

  /// No description provided for @error_platform_http_idempotency_key_missing.
  ///
  /// In es, this message translates to:
  /// **'Algo falló al enviar la solicitud. Inténtalo de nuevo.'**
  String get error_platform_http_idempotency_key_missing;

  /// No description provided for @error_platform_http_idempotency_key_invalid.
  ///
  /// In es, this message translates to:
  /// **'Algo falló al enviar la solicitud. Inténtalo de nuevo.'**
  String get error_platform_http_idempotency_key_invalid;

  /// No description provided for @error_platform_http_idempotency_key_reuse.
  ///
  /// In es, this message translates to:
  /// **'Esta solicitud ya se envió con otros datos. Empieza de nuevo.'**
  String get error_platform_http_idempotency_key_reuse;

  /// No description provided for @error_platform_http_idempotency_in_progress.
  ///
  /// In es, this message translates to:
  /// **'Tu solicitud anterior aún se está procesando. Espera un momento.'**
  String get error_platform_http_idempotency_in_progress;

  /// No description provided for @error_identity_auth_invalid_credentials.
  ///
  /// In es, this message translates to:
  /// **'El email o la contraseña no son correctos.'**
  String get error_identity_auth_invalid_credentials;

  /// No description provided for @error_identity_mfa_token_invalid.
  ///
  /// In es, this message translates to:
  /// **'La verificación venció. Inicia sesión de nuevo.'**
  String get error_identity_mfa_token_invalid;

  /// No description provided for @error_identity_mfa_code_invalid.
  ///
  /// In es, this message translates to:
  /// **'El código no es correcto.'**
  String get error_identity_mfa_code_invalid;

  /// No description provided for @error_identity_mfa_code_expired.
  ///
  /// In es, this message translates to:
  /// **'El código expiró. Solicita uno nuevo.'**
  String get error_identity_mfa_code_expired;

  /// No description provided for @error_identity_mfa_too_many_attempts.
  ///
  /// In es, this message translates to:
  /// **'Agotaste los intentos. Solicita un código nuevo.'**
  String get error_identity_mfa_too_many_attempts;

  /// No description provided for @error_identity_mfa_step_up_required.
  ///
  /// In es, this message translates to:
  /// **'Confirma tu identidad para continuar.'**
  String get error_identity_mfa_step_up_required;

  /// No description provided for @error_identity_session_revoked.
  ///
  /// In es, this message translates to:
  /// **'Tu sesión se cerró. Inicia sesión de nuevo.'**
  String get error_identity_session_revoked;

  /// No description provided for @error_identity_token_stale_permissions.
  ///
  /// In es, this message translates to:
  /// **'Tus permisos cambiaron. Actualizando la sesión.'**
  String get error_identity_token_stale_permissions;

  /// No description provided for @error_identity_mfa_method_unavailable.
  ///
  /// In es, this message translates to:
  /// **'Ese método de verificación no está disponible. Elige otro.'**
  String get error_identity_mfa_method_unavailable;

  /// No description provided for @error_identity_session_expired.
  ///
  /// In es, this message translates to:
  /// **'Tu sesión venció. Inicia sesión de nuevo.'**
  String get error_identity_session_expired;

  /// No description provided for @error_identity_session_reused.
  ///
  /// In es, this message translates to:
  /// **'Por seguridad cerramos tu sesión. Inicia sesión de nuevo.'**
  String get error_identity_session_reused;

  /// No description provided for @error_identity_token_revoked.
  ///
  /// In es, this message translates to:
  /// **'Tu acceso fue revocado. Inicia sesión de nuevo.'**
  String get error_identity_token_revoked;

  /// No description provided for @error_identity_user_suspended.
  ///
  /// In es, this message translates to:
  /// **'Tu cuenta está suspendida. Contacta al soporte.'**
  String get error_identity_user_suspended;

  /// No description provided for @error_identity_tenant_suspended.
  ///
  /// In es, this message translates to:
  /// **'Tu organización está suspendida. Contacta al soporte.'**
  String get error_identity_tenant_suspended;

  /// No description provided for @error_identity_auth_email_not_verified.
  ///
  /// In es, this message translates to:
  /// **'Verifica tu correo para continuar. Revisa el enlace que te enviamos.'**
  String get error_identity_auth_email_not_verified;

  /// No description provided for @error_identity_user_email_verification_invalid.
  ///
  /// In es, this message translates to:
  /// **'El enlace de verificación no es válido o venció. Solicita uno nuevo.'**
  String get error_identity_user_email_verification_invalid;

  /// No description provided for @error_identity_password_policy_violation.
  ///
  /// In es, this message translates to:
  /// **'La contraseña debe tener entre 12 y 128 caracteres y ser distinta de tu correo.'**
  String get error_identity_password_policy_violation;

  /// No description provided for @error_identity_password_breached.
  ///
  /// In es, this message translates to:
  /// **'Esa contraseña apareció en filtraciones conocidas. Elige otra.'**
  String get error_identity_password_breached;

  /// No description provided for @error_identity_password_current_invalid.
  ///
  /// In es, this message translates to:
  /// **'La contraseña actual no es correcta.'**
  String get error_identity_password_current_invalid;

  /// No description provided for @error_identity_password_reset_invalid.
  ///
  /// In es, this message translates to:
  /// **'El enlace para restablecer la contraseña no es válido o venció. Solicita uno nuevo.'**
  String get error_identity_password_reset_invalid;

  /// No description provided for @error_identity_device_signature_invalid.
  ///
  /// In es, this message translates to:
  /// **'No se pudo comprobar este dispositivo.'**
  String get error_identity_device_signature_invalid;

  /// No description provided for @error_identity_device_key_invalid.
  ///
  /// In es, this message translates to:
  /// **'La clave de este dispositivo no es válida.'**
  String get error_identity_device_key_invalid;

  /// No description provided for @error_identity_mfa_recovery_not_ready.
  ///
  /// In es, this message translates to:
  /// **'La recuperación todavía no está disponible. Vuelve a intentarlo cuando termine la espera.'**
  String get error_identity_mfa_recovery_not_ready;

  /// No description provided for @error_identity_mfa_factor_already_enrolled.
  ///
  /// In es, this message translates to:
  /// **'Ese método de verificación ya está activo.'**
  String get error_identity_mfa_factor_already_enrolled;

  /// No description provided for @error_identity_mfa_factor_not_enrolled.
  ///
  /// In es, this message translates to:
  /// **'Ese método de verificación no está activo.'**
  String get error_identity_mfa_factor_not_enrolled;

  /// No description provided for @error_identity_passkey_verification_failed.
  ///
  /// In es, this message translates to:
  /// **'No se pudo verificar la passkey.'**
  String get error_identity_passkey_verification_failed;

  /// No description provided for @error_identity_passkey_challenge_expired.
  ///
  /// In es, this message translates to:
  /// **'La verificación de la passkey venció. Inténtalo de nuevo.'**
  String get error_identity_passkey_challenge_expired;

  /// No description provided for @error_identity_tenant_slug_taken.
  ///
  /// In es, this message translates to:
  /// **'Ese identificador ya está en uso. Elige otro.'**
  String get error_identity_tenant_slug_taken;

  /// No description provided for @error_identity_tenant_not_member.
  ///
  /// In es, this message translates to:
  /// **'No eres miembro de esa organización.'**
  String get error_identity_tenant_not_member;

  /// No description provided for @error_identity_access_last_owner.
  ///
  /// In es, this message translates to:
  /// **'La organización debe conservar al menos un propietario.'**
  String get error_identity_access_last_owner;

  /// No description provided for @error_identity_access_system_role_immutable.
  ///
  /// In es, this message translates to:
  /// **'Los roles del sistema no se pueden modificar ni borrar.'**
  String get error_identity_access_system_role_immutable;

  /// No description provided for @error_identity_access_name_taken.
  ///
  /// In es, this message translates to:
  /// **'Ya existe un grupo o rol con ese nombre.'**
  String get error_identity_access_name_taken;

  /// No description provided for @error_identity_invitation_invalid.
  ///
  /// In es, this message translates to:
  /// **'La invitación no es válida, venció o ya se usó.'**
  String get error_identity_invitation_invalid;

  /// No description provided for @error_identity_invitation_email_mismatch.
  ///
  /// In es, this message translates to:
  /// **'El correo verificado de tu cuenta no coincide con el de la invitación.'**
  String get error_identity_invitation_email_mismatch;

  /// No description provided for @error_identity_api_key_invalid.
  ///
  /// In es, this message translates to:
  /// **'La API key no es válida.'**
  String get error_identity_api_key_invalid;

  /// No description provided for @error_identity_api_key_expired.
  ///
  /// In es, this message translates to:
  /// **'La API key venció.'**
  String get error_identity_api_key_expired;

  /// No description provided for @error_identity_api_key_ip_not_allowed.
  ///
  /// In es, this message translates to:
  /// **'La API key no puede usarse desde esta dirección IP.'**
  String get error_identity_api_key_ip_not_allowed;

  /// No description provided for @error_identity_api_key_permission_not_grantable.
  ///
  /// In es, this message translates to:
  /// **'No puedes otorgar permisos que tu cuenta no tiene.'**
  String get error_identity_api_key_permission_not_grantable;

  /// No description provided for @error_identity_service_account_disabled.
  ///
  /// In es, this message translates to:
  /// **'La cuenta de servicio está deshabilitada.'**
  String get error_identity_service_account_disabled;

  /// No description provided for @error_identity_customer_sign_up_closed.
  ///
  /// In es, this message translates to:
  /// **'Este negocio no está aceptando nuevas cuentas de clientes.'**
  String get error_identity_customer_sign_up_closed;

  /// No description provided for @error_identity_customer_guests_closed.
  ///
  /// In es, this message translates to:
  /// **'Este negocio no vende a invitados. Inicia sesión o crea una cuenta para comprar.'**
  String get error_identity_customer_guests_closed;

  /// No description provided for @error_identity_customer_phone_code_invalid.
  ///
  /// In es, this message translates to:
  /// **'El código es incorrecto o venció. Pide uno nuevo.'**
  String get error_identity_customer_phone_code_invalid;

  /// No description provided for @error_identity_customer_phone_taken.
  ///
  /// In es, this message translates to:
  /// **'Otra cuenta de este negocio ya usa este teléfono.'**
  String get error_identity_customer_phone_taken;

  /// No description provided for @error_identity_customer_social_provider_unavailable.
  ///
  /// In es, this message translates to:
  /// **'El inicio de sesión con este proveedor no está disponible aquí.'**
  String get error_identity_customer_social_provider_unavailable;

  /// No description provided for @error_identity_customer_social_identity_taken.
  ///
  /// In es, this message translates to:
  /// **'Esta cuenta ya inicia sesión en otra cuenta de este negocio.'**
  String get error_identity_customer_social_identity_taken;

  /// No description provided for @error_identity_customer_last_sign_in_method.
  ///
  /// In es, this message translates to:
  /// **'Es la única forma que queda para iniciar sesión. Agrega primero una contraseña, un teléfono u otra cuenta.'**
  String get error_identity_customer_last_sign_in_method;

  /// No description provided for @error_identity_customer_password_already_set.
  ///
  /// In es, this message translates to:
  /// **'Esta cuenta ya tiene contraseña. Cámbiala con la actual.'**
  String get error_identity_customer_password_already_set;

  /// No description provided for @error_identity_customer_recent_sign_in_required.
  ///
  /// In es, this message translates to:
  /// **'Vuelve a iniciar sesión con tu proveedor o un código por SMS y luego crea la contraseña.'**
  String get error_identity_customer_recent_sign_in_required;

  /// No description provided for @error_identity_customer_access_permission_unknown.
  ///
  /// In es, this message translates to:
  /// **'Ese permiso no está en el catálogo de permisos de clientes de este negocio.'**
  String get error_identity_customer_access_permission_unknown;

  /// No description provided for @error_identity_customer_access_permission_in_use.
  ///
  /// In es, this message translates to:
  /// **'Un conjunto de reglas o una concesión todavía usa este permiso.'**
  String get error_identity_customer_access_permission_in_use;

  /// No description provided for @error_identity_customer_access_grant_invalid.
  ///
  /// In es, this message translates to:
  /// **'Una concesión debe dar exactamente un conjunto de reglas o un permiso.'**
  String get error_identity_customer_access_grant_invalid;

  /// No description provided for @error_identity_customer_access_expiry_in_past.
  ///
  /// In es, this message translates to:
  /// **'La fecha de vencimiento debe estar en el futuro.'**
  String get error_identity_customer_access_expiry_in_past;

  /// No description provided for @error_identity_customer_access_limit_reached.
  ///
  /// In es, this message translates to:
  /// **'Este negocio alcanzó el límite para este tipo de elemento.'**
  String get error_identity_customer_access_limit_reached;

  /// No description provided for @error_identity_customer_login_same_business.
  ///
  /// In es, this message translates to:
  /// **'Esa cuenta es del negocio en el que ya iniciaste sesión.'**
  String get error_identity_customer_login_same_business;

  /// No description provided for @error_identity_customer_login_already_joined.
  ///
  /// In es, this message translates to:
  /// **'Esa cuenta ya está unida a otro inicio de sesión. Desvincúlala allí primero.'**
  String get error_identity_customer_login_already_joined;

  /// No description provided for @error_identity_customer_login_not_linked.
  ///
  /// In es, this message translates to:
  /// **'Ninguna cuenta de ese negocio está unida a tu inicio de sesión.'**
  String get error_identity_customer_login_not_linked;

  /// No description provided for @error_identity_customer_login_limit_reached.
  ///
  /// In es, this message translates to:
  /// **'Tu inicio de sesión ya une el máximo de cuentas posible.'**
  String get error_identity_customer_login_limit_reached;

  /// No description provided for @error_platform_access_feature_not_included.
  ///
  /// In es, this message translates to:
  /// **'Tu plan no incluye esta función.'**
  String get error_platform_access_feature_not_included;

  /// No description provided for @error_platform_access_flag_disabled.
  ///
  /// In es, this message translates to:
  /// **'Esta función todavía no está disponible para ti.'**
  String get error_platform_access_flag_disabled;

  /// No description provided for @error_tasks_task_not_found.
  ///
  /// In es, this message translates to:
  /// **'No encontramos esa tarea.'**
  String get error_tasks_task_not_found;

  /// No description provided for @error_tasks_task_version_conflict.
  ///
  /// In es, this message translates to:
  /// **'La tarea cambió mientras la editabas. Vuelve a cargarla.'**
  String get error_tasks_task_version_conflict;

  /// No description provided for @error_tasks_search_query_too_short.
  ///
  /// In es, this message translates to:
  /// **'Escribe al menos dos caracteres para buscar.'**
  String get error_tasks_search_query_too_short;

  /// No description provided for @error_tasks_assistant_unavailable.
  ///
  /// In es, this message translates to:
  /// **'El asistente no está disponible en este momento. Inténtalo de nuevo en un momento.'**
  String get error_tasks_assistant_unavailable;

  /// No description provided for @error_tasks_assistant_declined.
  ///
  /// In es, this message translates to:
  /// **'El asistente no pudo responder esa pregunta.'**
  String get error_tasks_assistant_declined;

  /// No description provided for @error_tasks_assistant_user_limit_reached.
  ///
  /// In es, this message translates to:
  /// **'Usaste los tokens del asistente de hoy. Vuelve a preguntar más tarde.'**
  String get error_tasks_assistant_user_limit_reached;

  /// No description provided for @error_files_file_not_found.
  ///
  /// In es, this message translates to:
  /// **'No encontramos ese archivo.'**
  String get error_files_file_not_found;

  /// No description provided for @error_files_file_not_ready.
  ///
  /// In es, this message translates to:
  /// **'El archivo todavía se está subiendo. Espera un momento.'**
  String get error_files_file_not_ready;

  /// No description provided for @error_files_upload_missing.
  ///
  /// In es, this message translates to:
  /// **'El archivo no terminó de subirse. Súbelo de nuevo.'**
  String get error_files_upload_missing;

  /// No description provided for @error_files_upload_mismatch.
  ///
  /// In es, this message translates to:
  /// **'El archivo subido no coincide con lo anunciado. Súbelo de nuevo.'**
  String get error_files_upload_mismatch;

  /// No description provided for @error_files_file_locked.
  ///
  /// In es, this message translates to:
  /// **'Este archivo es un registro legal bloqueado: no se puede borrar hasta que termine su bloqueo.'**
  String get error_files_file_locked;

  /// No description provided for @error_files_upload_malware.
  ///
  /// In es, this message translates to:
  /// **'El análisis de seguridad rechazó el archivo subido. Sube otro.'**
  String get error_files_upload_malware;

  /// No description provided for @error_notifications_inbox_not_found.
  ///
  /// In es, this message translates to:
  /// **'No encontramos esa notificación.'**
  String get error_notifications_inbox_not_found;

  /// No description provided for @error_notifications_preferences_invalid_quiet_hours.
  ///
  /// In es, this message translates to:
  /// **'Revisa el horario de silencio: usa horas en formato 24 horas y elige tu zona horaria.'**
  String get error_notifications_preferences_invalid_quiet_hours;

  /// No description provided for @error_notifications_realtime_unauthenticated.
  ///
  /// In es, this message translates to:
  /// **'No se pudo abrir la conexión en vivo. Inicia sesión de nuevo.'**
  String get error_notifications_realtime_unauthenticated;

  /// No description provided for @error_reports_run_not_found.
  ///
  /// In es, this message translates to:
  /// **'No encontramos esa ejecución del reporte.'**
  String get error_reports_run_not_found;

  /// No description provided for @error_reports_run_not_ready.
  ///
  /// In es, this message translates to:
  /// **'El reporte todavía se está generando. Espera un momento.'**
  String get error_reports_run_not_ready;

  /// No description provided for @error_reports_run_expired.
  ///
  /// In es, this message translates to:
  /// **'Este reporte venció. Genera uno nuevo.'**
  String get error_reports_run_expired;

  /// No description provided for @error_reports_type_unknown.
  ///
  /// In es, this message translates to:
  /// **'Ese reporte no existe.'**
  String get error_reports_type_unknown;

  /// No description provided for @error_reports_params_invalid_range.
  ///
  /// In es, this message translates to:
  /// **'Revisa las fechas: el fin debe ser posterior al inicio y el rango no puede ser demasiado largo.'**
  String get error_reports_params_invalid_range;

  /// No description provided for @error_reports_result_too_large.
  ///
  /// In es, this message translates to:
  /// **'El reporte es demasiado grande. Acota el rango de fechas.'**
  String get error_reports_result_too_large;

  /// No description provided for @error_agreements_agreement_not_found.
  ///
  /// In es, this message translates to:
  /// **'Ese acuerdo no existe.'**
  String get error_agreements_agreement_not_found;

  /// No description provided for @error_agreements_agreement_conflict.
  ///
  /// In es, this message translates to:
  /// **'Esa clave ya nombra otro acuerdo.'**
  String get error_agreements_agreement_conflict;

  /// No description provided for @error_agreements_version_not_found.
  ///
  /// In es, this message translates to:
  /// **'Esa versión del acuerdo no existe.'**
  String get error_agreements_version_not_found;

  /// No description provided for @error_agreements_version_not_current.
  ///
  /// In es, this message translates to:
  /// **'Hay una versión más reciente de este acuerdo. Revísala y acepta esa.'**
  String get error_agreements_version_not_current;

  /// No description provided for @error_agreements_version_hash_mismatch.
  ///
  /// In es, this message translates to:
  /// **'El documento que viste no coincide con esta versión. Ábrelo de nuevo y acepta.'**
  String get error_agreements_version_hash_mismatch;

  /// No description provided for @error_agreements_version_out_of_order.
  ///
  /// In es, this message translates to:
  /// **'Una versión nueva no puede entrar en vigor antes que la última.'**
  String get error_agreements_version_out_of_order;

  /// No description provided for @error_agreements_acceptance_not_in_audience.
  ///
  /// In es, this message translates to:
  /// **'Este acuerdo no aplica para ti ni para tu organización.'**
  String get error_agreements_acceptance_not_in_audience;

  /// No description provided for @error_agreements_acceptance_wrong_subject.
  ///
  /// In es, this message translates to:
  /// **'Este acuerdo se acepta por la otra parte: tú o tu organización.'**
  String get error_agreements_acceptance_wrong_subject;

  /// No description provided for @error_agreements_acceptance_not_revocable.
  ///
  /// In es, this message translates to:
  /// **'Este acuerdo no se puede retirar.'**
  String get error_agreements_acceptance_not_revocable;

  /// No description provided for @error_agreements_acceptance_not_accepted.
  ///
  /// In es, this message translates to:
  /// **'No has aceptado este acuerdo.'**
  String get error_agreements_acceptance_not_accepted;

  /// No description provided for @error_agreements_acceptance_required.
  ///
  /// In es, this message translates to:
  /// **'Acepta los acuerdos pendientes para continuar.'**
  String get error_agreements_acceptance_required;

  /// No description provided for @error_agreements_code_required.
  ///
  /// In es, this message translates to:
  /// **'Este acuerdo se acepta con un código. Pide uno e ingrésalo.'**
  String get error_agreements_code_required;

  /// No description provided for @error_agreements_code_invalid.
  ///
  /// In es, this message translates to:
  /// **'El código es incorrecto, venció o ya se usó. Pide uno nuevo.'**
  String get error_agreements_code_invalid;

  /// No description provided for @error_agreements_code_not_needed.
  ///
  /// In es, this message translates to:
  /// **'Este acuerdo no necesita código.'**
  String get error_agreements_code_not_needed;

  /// No description provided for @error_agreements_signature_required.
  ///
  /// In es, this message translates to:
  /// **'Este acuerdo se firma con tu dispositivo registrado. Fírmalo desde la app.'**
  String get error_agreements_signature_required;

  /// No description provided for @error_agreements_signature_invalid.
  ///
  /// In es, this message translates to:
  /// **'No se pudo verificar la firma de tu dispositivo. Intenta de nuevo desde la app.'**
  String get error_agreements_signature_invalid;

  /// No description provided for @error_billing_subscription_not_found.
  ///
  /// In es, this message translates to:
  /// **'Tu organización todavía no tiene una suscripción.'**
  String get error_billing_subscription_not_found;

  /// No description provided for @error_billing_subscription_not_changeable.
  ///
  /// In es, this message translates to:
  /// **'No puedes cambiar de plan mientras la suscripción esté suspendida o cancelada.'**
  String get error_billing_subscription_not_changeable;

  /// No description provided for @error_billing_plan_not_available.
  ///
  /// In es, this message translates to:
  /// **'Ese plan no está disponible.'**
  String get error_billing_plan_not_available;

  /// No description provided for @error_billing_plan_usage_exceeds_limit.
  ///
  /// In es, this message translates to:
  /// **'Tu uso actual supera los límites de ese plan. Reduce el uso o elige otro plan.'**
  String get error_billing_plan_usage_exceeds_limit;

  /// No description provided for @error_billing_invoice_not_found.
  ///
  /// In es, this message translates to:
  /// **'No encontramos esa factura.'**
  String get error_billing_invoice_not_found;

  /// No description provided for @error_billing_invoice_invalid_state.
  ///
  /// In es, this message translates to:
  /// **'Esa factura no admite esta operación en su estado actual.'**
  String get error_billing_invoice_invalid_state;

  /// No description provided for @error_billing_invoice_amount_mismatch.
  ///
  /// In es, this message translates to:
  /// **'El monto pagado no coincide con el total de la factura.'**
  String get error_billing_invoice_amount_mismatch;

  /// No description provided for @error_billing_quota_exceeded.
  ///
  /// In es, this message translates to:
  /// **'Alcanzaste el límite de tu plan. Cambia de plan para continuar.'**
  String get error_billing_quota_exceeded;

  /// No description provided for @error_webhooks_endpoint_not_found.
  ///
  /// In es, this message translates to:
  /// **'Ese endpoint no existe.'**
  String get error_webhooks_endpoint_not_found;

  /// No description provided for @error_webhooks_endpoint_url_not_allowed.
  ///
  /// In es, this message translates to:
  /// **'Usa una dirección HTTPS de internet pública, sin usuario ni contraseña.'**
  String get error_webhooks_endpoint_url_not_allowed;

  /// No description provided for @error_webhooks_endpoint_limit_reached.
  ///
  /// In es, this message translates to:
  /// **'Tu organización ya tiene todos los endpoints que puede. Elimina uno primero.'**
  String get error_webhooks_endpoint_limit_reached;

  /// No description provided for @error_webhooks_endpoint_disabled.
  ///
  /// In es, this message translates to:
  /// **'Ese endpoint está desactivado. Actívalo primero.'**
  String get error_webhooks_endpoint_disabled;

  /// No description provided for @error_webhooks_delivery_not_found.
  ///
  /// In es, this message translates to:
  /// **'Esa entrega no existe en el endpoint.'**
  String get error_webhooks_delivery_not_found;

  /// No description provided for @error_webhooks_delivery_not_failed.
  ///
  /// In es, this message translates to:
  /// **'Solo se puede reenviar una entrega fallida.'**
  String get error_webhooks_delivery_not_failed;

  /// No description provided for @errorFallback.
  ///
  /// In es, this message translates to:
  /// **'Algo salió mal. Intenta de nuevo.'**
  String get errorFallback;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'es'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return AppLocalizationsEn();
    case 'es':
      return AppLocalizationsEs();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
