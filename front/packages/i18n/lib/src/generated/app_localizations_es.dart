// ignore_for_file: deprecated_member_use

// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class AppLocalizationsEs extends AppLocalizations {
  AppLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get appTitle => 'Plataforma';

  @override
  String get actionRetry => 'Reintentar';

  @override
  String get actionCancel => 'Cancelar';

  @override
  String get actionSave => 'Guardar';

  @override
  String get actionSignIn => 'Iniciar sesión';

  @override
  String get actionSignInWithPasskey => 'Iniciar sesión con passkey';

  @override
  String get actionSignOut => 'Cerrar sesión';

  @override
  String get menuMore => 'Más';

  @override
  String get demoModeTitle => 'Modo demostración';

  @override
  String get demoModeHint =>
      'Estás viendo datos de ejemplo. Elige un perfil para entrar.';

  @override
  String get demoSignInCustomer => 'Entrar como cliente';

  @override
  String get demoSignInCustomerNoAssistant =>
      'Entrar como cliente sin asistente';

  @override
  String get demoSignInTenantAdmin => 'Entrar como administrador del tenant';

  @override
  String get demoSignInSuperAdmin => 'Entrar como superadministrador';

  @override
  String get forbiddenTitle => 'Acceso denegado';

  @override
  String get forbiddenMessage => 'No tienes permiso para ver esta página.';

  @override
  String get stepUpTitle => 'Verificación adicional';

  @override
  String get stepUpMessage =>
      'Esta sección exige que confirmes tu identidad con un segundo factor.';

  @override
  String get stepUpDemoVerify => 'Verificar (demostración)';

  @override
  String get signInEmail => 'Email';

  @override
  String get signInPassword => 'Contraseña';

  @override
  String get mfaChooseMethod =>
      'Elige cómo quieres recibir el código de verificación.';

  @override
  String get mfaMethodDeviceOtp => 'Código en tu dispositivo de confianza';

  @override
  String get mfaMethodEmailOtp => 'Código por email';

  @override
  String get mfaMethodTotp => 'App de autenticación';

  @override
  String get mfaMethodRecoveryCode => 'Código de recuperación';

  @override
  String get mfaCode => 'Código de verificación';

  @override
  String get mfaVerify => 'Verificar';

  @override
  String get signInDisplayName => 'Nombre';

  @override
  String get signUpTitle => 'Crear cuenta';

  @override
  String get signUpAction => 'Crear cuenta';

  @override
  String get signUpLink => '¿No tienes cuenta? Crea una';

  @override
  String signUpCodeMessage(String email) {
    return 'Te enviamos un código a $email. Escríbelo para confirmar tu correo.';
  }

  @override
  String get signUpResend => 'Enviar otro código';

  @override
  String get signUpResent => 'Te enviamos un código nuevo.';

  @override
  String get signUpDone => 'Tu correo está confirmado. Ya puedes entrar.';

  @override
  String get passwordResetTitle => 'Restablecer contraseña';

  @override
  String get passwordResetLink => '¿Olvidaste tu contraseña?';

  @override
  String get passwordResetAction => 'Enviar código';

  @override
  String get passwordResetCodeMessage =>
      'Si el correo tiene una cuenta, te enviamos un código. Escríbelo con tu nueva contraseña.';

  @override
  String get passwordResetNewPassword => 'Nueva contraseña';

  @override
  String get passwordResetConfirm => 'Cambiar contraseña';

  @override
  String get passwordResetDone => 'Tu contraseña cambió. Entra con la nueva.';

  @override
  String get backToSignIn => 'Volver a entrar';

  @override
  String get tenantsTitle => 'Tus empresas';

  @override
  String get tenantsCurrent => 'Actual';

  @override
  String get tenantsSwitch => 'Cambiar';

  @override
  String get tenantsInvitation => 'Aceptar una invitación';

  @override
  String get tenantsInvitationAccept => 'Aceptar';

  @override
  String get goHome => 'Ir al inicio';

  @override
  String get loading => 'Cargando';

  @override
  String get errorCodeLabel => 'Código';

  @override
  String get errorTraceIdLabel => 'ID de traza';

  @override
  String errorCodeLine(String code) {
    return 'Código: $code';
  }

  @override
  String errorTraceIdLine(String traceId) {
    return 'ID de traza: $traceId';
  }

  @override
  String get metaSeparator => ' · ';

  @override
  String get notFound => 'Página no encontrada.';

  @override
  String get confirm => 'Confirmar';

  @override
  String get delete => 'Eliminar';

  @override
  String get edit => 'Editar';

  @override
  String get close => 'Cerrar';

  @override
  String get back => 'Volver';

  @override
  String get search => 'Buscar';

  @override
  String get loadMore => 'Cargar más';

  @override
  String get emptyListTitle => 'Todavía no hay elementos.';

  @override
  String get error_platform_validation_invalid_input =>
      'Revisa los datos. Algún campo tiene un formato no válido.';

  @override
  String get error_platform_validation_required =>
      'Falta completar un campo obligatorio.';

  @override
  String get error_platform_internal_unexpected =>
      'Ocurrió un error inesperado. Intenta de nuevo.';

  @override
  String get error_platform_auth_unauthenticated =>
      'Inicia sesión para continuar.';

  @override
  String get error_platform_auth_forbidden =>
      'No tienes permiso para realizar esta acción.';

  @override
  String get error_platform_rate_limit_exceeded =>
      'Hiciste demasiadas solicitudes. Espera un momento.';

  @override
  String get error_platform_api_version_sunset =>
      'Esta versión de la aplicación ya no está disponible. Actualízala.';

  @override
  String get error_platform_resource_not_found =>
      'No encontramos lo que buscas.';

  @override
  String get error_platform_conflict_version_mismatch =>
      'El contenido cambió. Vuelve a cargarlo.';

  @override
  String get error_platform_kernel_invalid_id =>
      'El identificador no es válido.';

  @override
  String get error_platform_sharding_key_missing =>
      'Falta un dato necesario para procesar la solicitud.';

  @override
  String get error_platform_sharding_cross_shard_tx =>
      'No podemos completar esta operación con datos guardados en lugares distintos.';

  @override
  String get error_platform_sharding_tenant_migrating =>
      'Estamos actualizando tus datos. Intenta de nuevo en unos minutos.';

  @override
  String get error_platform_validation_invalid_type =>
      'Un campo tiene un tipo de dato no válido.';

  @override
  String get error_platform_validation_invalid_format =>
      'Un campo no tiene el formato esperado.';

  @override
  String get error_platform_validation_invalid_enum =>
      'Elige una de las opciones permitidas.';

  @override
  String get error_platform_validation_too_short =>
      'El valor es demasiado corto.';

  @override
  String get error_platform_validation_too_long =>
      'El valor es demasiado largo.';

  @override
  String get error_platform_validation_too_small =>
      'El valor es menor que el mínimo permitido.';

  @override
  String get error_platform_validation_too_large =>
      'El valor es mayor que el máximo permitido.';

  @override
  String get error_platform_validation_unknown_field =>
      'La solicitud incluye un dato que no se esperaba.';

  @override
  String get error_platform_sharding_tenant_not_writable =>
      'Estamos haciendo mantenimiento. Por ahora solo puedes consultar.';

  @override
  String get error_platform_sharding_wrong_region =>
      'Tu organización vive en otra región. Reintentando allá.';

  @override
  String get error_platform_criteria_unknown_field =>
      'No se puede filtrar ni ordenar por ese campo.';

  @override
  String get error_platform_criteria_invalid_value =>
      'La búsqueda tiene un valor no válido.';

  @override
  String get error_platform_criteria_invalid_limit =>
      'La cantidad de resultados por página no es válida.';

  @override
  String get error_platform_resilience_circuit_open =>
      'Un servicio no está disponible por ahora. Intenta en unos minutos.';

  @override
  String get error_platform_resilience_timeout =>
      'La operación tardó demasiado. Intenta de nuevo.';

  @override
  String get error_platform_resilience_bulkhead_full =>
      'Hay muchas operaciones en curso. Intenta en unos instantes.';

  @override
  String get error_platform_resilience_overloaded =>
      'El servicio está ocupado. Intenta en unos instantes.';

  @override
  String get error_platform_dependency_unavailable =>
      'Un servicio no está disponible temporalmente. Intenta de nuevo en un momento.';

  @override
  String get error_platform_auth_token_expired =>
      'Tu acceso venció. Actualizando la sesión.';

  @override
  String get error_platform_auth_origin_rejected =>
      'Esta solicitud no viene de un origen permitido.';

  @override
  String get error_platform_api_unsupported_version =>
      'Esta versión de la aplicación no es compatible. Actualízala.';

  @override
  String get error_platform_http_payload_too_large =>
      'Lo que enviaste es demasiado grande.';

  @override
  String get error_platform_http_unsupported_media_type =>
      'No se pudo enviar ese tipo de contenido.';

  @override
  String get error_platform_http_malformed_body =>
      'No se pudo leer lo que enviaste. Inténtalo de nuevo.';

  @override
  String get error_platform_http_idempotency_key_missing =>
      'Algo falló al enviar la solicitud. Inténtalo de nuevo.';

  @override
  String get error_platform_http_idempotency_key_invalid =>
      'Algo falló al enviar la solicitud. Inténtalo de nuevo.';

  @override
  String get error_platform_http_idempotency_key_reuse =>
      'Esta solicitud ya se envió con otros datos. Empieza de nuevo.';

  @override
  String get error_platform_http_idempotency_in_progress =>
      'Tu solicitud anterior aún se está procesando. Espera un momento.';

  @override
  String get error_identity_auth_invalid_credentials =>
      'El email o la contraseña no son correctos.';

  @override
  String get error_identity_mfa_token_invalid =>
      'La verificación venció. Inicia sesión de nuevo.';

  @override
  String get error_identity_mfa_code_invalid => 'El código no es correcto.';

  @override
  String get error_identity_mfa_code_expired =>
      'El código expiró. Solicita uno nuevo.';

  @override
  String get error_identity_mfa_too_many_attempts =>
      'Agotaste los intentos. Solicita un código nuevo.';

  @override
  String get error_identity_mfa_step_up_required =>
      'Confirma tu identidad para continuar.';

  @override
  String get error_identity_session_revoked =>
      'Tu sesión se cerró. Inicia sesión de nuevo.';

  @override
  String get error_identity_token_stale_permissions =>
      'Tus permisos cambiaron. Actualizando la sesión.';

  @override
  String get error_identity_mfa_method_unavailable =>
      'Ese método de verificación no está disponible. Elige otro.';

  @override
  String get error_identity_session_expired =>
      'Tu sesión venció. Inicia sesión de nuevo.';

  @override
  String get error_identity_session_reused =>
      'Por seguridad cerramos tu sesión. Inicia sesión de nuevo.';

  @override
  String get error_identity_token_revoked =>
      'Tu acceso fue revocado. Inicia sesión de nuevo.';

  @override
  String get error_identity_user_suspended =>
      'Tu cuenta está suspendida. Contacta al soporte.';

  @override
  String get error_identity_tenant_suspended =>
      'Tu organización está suspendida. Contacta al soporte.';

  @override
  String get error_identity_auth_email_not_verified =>
      'Verifica tu correo para continuar. Revisa el enlace que te enviamos.';

  @override
  String get error_identity_user_email_verification_invalid =>
      'El enlace de verificación no es válido o venció. Solicita uno nuevo.';

  @override
  String get error_identity_password_policy_violation =>
      'La contraseña debe tener entre 12 y 128 caracteres y ser distinta de tu correo.';

  @override
  String get error_identity_password_breached =>
      'Esa contraseña apareció en filtraciones conocidas. Elige otra.';

  @override
  String get error_identity_password_current_invalid =>
      'La contraseña actual no es correcta.';

  @override
  String get error_identity_password_reset_invalid =>
      'El enlace para restablecer la contraseña no es válido o venció. Solicita uno nuevo.';

  @override
  String get error_identity_device_signature_invalid =>
      'No se pudo comprobar este dispositivo.';

  @override
  String get error_identity_device_key_invalid =>
      'La clave de este dispositivo no es válida.';

  @override
  String get error_identity_mfa_recovery_not_ready =>
      'La recuperación todavía no está disponible. Vuelve a intentarlo cuando termine la espera.';

  @override
  String get error_identity_mfa_factor_already_enrolled =>
      'Ese método de verificación ya está activo.';

  @override
  String get error_identity_mfa_factor_not_enrolled =>
      'Ese método de verificación no está activo.';

  @override
  String get error_identity_passkey_verification_failed =>
      'No se pudo verificar la passkey.';

  @override
  String get error_identity_passkey_challenge_expired =>
      'La verificación de la passkey venció. Inténtalo de nuevo.';

  @override
  String get error_identity_tenant_slug_taken =>
      'Ese identificador ya está en uso. Elige otro.';

  @override
  String get error_identity_tenant_not_member =>
      'No eres miembro de esa organización.';

  @override
  String get error_identity_access_last_owner =>
      'La organización debe conservar al menos un propietario.';

  @override
  String get error_identity_access_system_role_immutable =>
      'Los roles del sistema no se pueden modificar ni borrar.';

  @override
  String get error_identity_access_name_taken =>
      'Ya existe un grupo o rol con ese nombre.';

  @override
  String get error_identity_invitation_invalid =>
      'La invitación no es válida, venció o ya se usó.';

  @override
  String get error_identity_invitation_email_mismatch =>
      'El correo verificado de tu cuenta no coincide con el de la invitación.';

  @override
  String get error_identity_api_key_invalid => 'La API key no es válida.';

  @override
  String get error_identity_api_key_expired => 'La API key venció.';

  @override
  String get error_identity_api_key_ip_not_allowed =>
      'La API key no puede usarse desde esta dirección IP.';

  @override
  String get error_identity_api_key_permission_not_grantable =>
      'No puedes otorgar permisos que tu cuenta no tiene.';

  @override
  String get error_identity_service_account_disabled =>
      'La cuenta de servicio está deshabilitada.';

  @override
  String get error_identity_customer_sign_up_closed =>
      'Este negocio no está aceptando nuevas cuentas de clientes.';

  @override
  String get error_identity_customer_guests_closed =>
      'Este negocio no vende a invitados. Inicia sesión o crea una cuenta para comprar.';

  @override
  String get error_identity_customer_phone_code_invalid =>
      'El código es incorrecto o venció. Pide uno nuevo.';

  @override
  String get error_identity_customer_phone_taken =>
      'Otra cuenta de este negocio ya usa este teléfono.';

  @override
  String get error_identity_customer_social_provider_unavailable =>
      'El inicio de sesión con este proveedor no está disponible aquí.';

  @override
  String get error_identity_customer_social_identity_taken =>
      'Esta cuenta ya inicia sesión en otra cuenta de este negocio.';

  @override
  String get error_identity_customer_last_sign_in_method =>
      'Es la única forma que queda para iniciar sesión. Agrega primero una contraseña, un teléfono u otra cuenta.';

  @override
  String get error_identity_customer_password_already_set =>
      'Esta cuenta ya tiene contraseña. Cámbiala con la actual.';

  @override
  String get error_identity_customer_recent_sign_in_required =>
      'Vuelve a iniciar sesión con tu proveedor o un código por SMS y luego crea la contraseña.';

  @override
  String get error_identity_customer_access_permission_unknown =>
      'Ese permiso no está en el catálogo de permisos de clientes de este negocio.';

  @override
  String get error_identity_customer_access_permission_in_use =>
      'Un conjunto de reglas o una concesión todavía usa este permiso.';

  @override
  String get error_identity_customer_access_grant_invalid =>
      'Una concesión debe dar exactamente un conjunto de reglas o un permiso.';

  @override
  String get error_identity_customer_access_expiry_in_past =>
      'La fecha de vencimiento debe estar en el futuro.';

  @override
  String get error_identity_customer_access_limit_reached =>
      'Este negocio alcanzó el límite para este tipo de elemento.';

  @override
  String get error_identity_customer_login_same_business =>
      'Esa cuenta es del negocio en el que ya iniciaste sesión.';

  @override
  String get error_identity_customer_login_already_joined =>
      'Esa cuenta ya está unida a otro inicio de sesión. Desvincúlala allí primero.';

  @override
  String get error_identity_customer_login_not_linked =>
      'Ninguna cuenta de ese negocio está unida a tu inicio de sesión.';

  @override
  String get error_identity_customer_login_limit_reached =>
      'Tu inicio de sesión ya une el máximo de cuentas posible.';

  @override
  String get error_platform_access_feature_not_included =>
      'Tu plan no incluye esta función.';

  @override
  String get error_platform_access_flag_disabled =>
      'Esta función todavía no está disponible para ti.';

  @override
  String get error_tasks_task_not_found => 'No encontramos esa tarea.';

  @override
  String get error_tasks_task_version_conflict =>
      'La tarea cambió mientras la editabas. Vuelve a cargarla.';

  @override
  String get error_tasks_search_query_too_short =>
      'Escribe al menos dos caracteres para buscar.';

  @override
  String get error_tasks_assistant_unavailable =>
      'El asistente no está disponible en este momento. Inténtalo de nuevo en un momento.';

  @override
  String get error_tasks_assistant_declined =>
      'El asistente no pudo responder esa pregunta.';

  @override
  String get error_tasks_assistant_user_limit_reached =>
      'Usaste los tokens del asistente de hoy. Vuelve a preguntar más tarde.';

  @override
  String get error_files_file_not_found => 'No encontramos ese archivo.';

  @override
  String get error_files_file_not_ready =>
      'El archivo todavía se está subiendo. Espera un momento.';

  @override
  String get error_files_upload_missing =>
      'El archivo no terminó de subirse. Súbelo de nuevo.';

  @override
  String get error_files_upload_mismatch =>
      'El archivo subido no coincide con lo anunciado. Súbelo de nuevo.';

  @override
  String get error_files_file_locked =>
      'Este archivo es un registro legal bloqueado: no se puede borrar hasta que termine su bloqueo.';

  @override
  String get error_files_upload_malware =>
      'El análisis de seguridad rechazó el archivo subido. Sube otro.';

  @override
  String get error_notifications_inbox_not_found =>
      'No encontramos esa notificación.';

  @override
  String get error_notifications_preferences_invalid_quiet_hours =>
      'Revisa el horario de silencio: usa horas en formato 24 horas y elige tu zona horaria.';

  @override
  String get error_notifications_realtime_unauthenticated =>
      'No se pudo abrir la conexión en vivo. Inicia sesión de nuevo.';

  @override
  String get error_reports_run_not_found =>
      'No encontramos esa ejecución del reporte.';

  @override
  String get error_reports_run_not_ready =>
      'El reporte todavía se está generando. Espera un momento.';

  @override
  String get error_reports_run_expired =>
      'Este reporte venció. Genera uno nuevo.';

  @override
  String get error_reports_type_unknown => 'Ese reporte no existe.';

  @override
  String get error_reports_params_invalid_range =>
      'Revisa las fechas: el fin debe ser posterior al inicio y el rango no puede ser demasiado largo.';

  @override
  String get error_reports_result_too_large =>
      'El reporte es demasiado grande. Acota el rango de fechas.';

  @override
  String get error_agreements_agreement_not_found => 'Ese acuerdo no existe.';

  @override
  String get error_agreements_agreement_conflict =>
      'Esa clave ya nombra otro acuerdo.';

  @override
  String get error_agreements_version_not_found =>
      'Esa versión del acuerdo no existe.';

  @override
  String get error_agreements_version_not_current =>
      'Hay una versión más reciente de este acuerdo. Revísala y acepta esa.';

  @override
  String get error_agreements_version_hash_mismatch =>
      'El documento que viste no coincide con esta versión. Ábrelo de nuevo y acepta.';

  @override
  String get error_agreements_version_out_of_order =>
      'Una versión nueva no puede entrar en vigor antes que la última.';

  @override
  String get error_agreements_acceptance_not_in_audience =>
      'Este acuerdo no aplica para ti ni para tu organización.';

  @override
  String get error_agreements_acceptance_wrong_subject =>
      'Este acuerdo se acepta por la otra parte: tú o tu organización.';

  @override
  String get error_agreements_acceptance_not_revocable =>
      'Este acuerdo no se puede retirar.';

  @override
  String get error_agreements_acceptance_not_accepted =>
      'No has aceptado este acuerdo.';

  @override
  String get error_agreements_acceptance_required =>
      'Acepta los acuerdos pendientes para continuar.';

  @override
  String get error_agreements_code_required =>
      'Este acuerdo se acepta con un código. Pide uno e ingrésalo.';

  @override
  String get error_agreements_code_invalid =>
      'El código es incorrecto, venció o ya se usó. Pide uno nuevo.';

  @override
  String get error_agreements_code_not_needed =>
      'Este acuerdo no necesita código.';

  @override
  String get error_agreements_signature_required =>
      'Este acuerdo se firma con tu dispositivo registrado. Fírmalo desde la app.';

  @override
  String get error_agreements_signature_invalid =>
      'No se pudo verificar la firma de tu dispositivo. Intenta de nuevo desde la app.';

  @override
  String get error_billing_subscription_not_found =>
      'Tu organización todavía no tiene una suscripción.';

  @override
  String get error_billing_subscription_not_changeable =>
      'No puedes cambiar de plan mientras la suscripción esté suspendida o cancelada.';

  @override
  String get error_billing_plan_not_available => 'Ese plan no está disponible.';

  @override
  String get error_billing_plan_usage_exceeds_limit =>
      'Tu uso actual supera los límites de ese plan. Reduce el uso o elige otro plan.';

  @override
  String get error_billing_invoice_not_found => 'No encontramos esa factura.';

  @override
  String get error_billing_invoice_invalid_state =>
      'Esa factura no admite esta operación en su estado actual.';

  @override
  String get error_billing_invoice_amount_mismatch =>
      'El monto pagado no coincide con el total de la factura.';

  @override
  String get error_billing_quota_exceeded =>
      'Alcanzaste el límite de tu plan. Cambia de plan para continuar.';

  @override
  String get error_webhooks_endpoint_not_found => 'Ese endpoint no existe.';

  @override
  String get error_webhooks_endpoint_url_not_allowed =>
      'Usa una dirección HTTPS de internet pública, sin usuario ni contraseña.';

  @override
  String get error_webhooks_endpoint_limit_reached =>
      'Tu organización ya tiene todos los endpoints que puede. Elimina uno primero.';

  @override
  String get error_webhooks_endpoint_disabled =>
      'Ese endpoint está desactivado. Actívalo primero.';

  @override
  String get error_webhooks_delivery_not_found =>
      'Esa entrega no existe en el endpoint.';

  @override
  String get error_webhooks_delivery_not_failed =>
      'Solo se puede reenviar una entrega fallida.';

  @override
  String get errorFallback => 'Algo salió mal. Intenta de nuevo.';
}
