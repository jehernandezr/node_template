// ignore_for_file: deprecated_member_use

// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'account_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class AccountLocalizationsEs extends AccountLocalizations {
  AccountLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get overviewTitle => 'Mi cuenta';

  @override
  String organizationLine(String tenantName) {
    return 'Organización: $tenantName';
  }

  @override
  String get manageSection => 'Administrar';

  @override
  String get sessionsLinkMessage =>
      'Dispositivos con sesión abierta y cierre remoto.';

  @override
  String get devicesLinkTitle => 'Dispositivos';

  @override
  String get devicesLinkMessage => 'Dispositivos de confianza y verificador.';

  @override
  String get securityLinkTitle => 'Seguridad';

  @override
  String get securityLinkMessage =>
      'Verificación en dos pasos, passkeys y códigos de recuperación.';

  @override
  String get agreementsLinkTitle => 'Acuerdos';

  @override
  String get agreementsLinkMessage =>
      'Términos, consentimientos y documentos firmados.';

  @override
  String get loadError => 'No pudimos cargar esta información.';

  @override
  String versionLabel(String version) {
    return 'Versión $version';
  }

  @override
  String createdOnLabel(String date) {
    return 'Creada el $date';
  }

  @override
  String acceptedOnLabel(String date) {
    return 'Aceptado el $date';
  }

  @override
  String deadlineLabel(String date) {
    return 'Plazo hasta $date';
  }

  @override
  String trustedUntilLabel(String date) {
    return 'Confiable hasta $date';
  }

  @override
  String get noTrustDate => 'Sin fecha de confianza';

  @override
  String lastSeenLabel(String dateTime) {
    return 'Última actividad: $dateTime';
  }

  @override
  String get sessionsTitle => 'Sesiones activas';

  @override
  String get sessionCurrent => 'Actual';

  @override
  String get sessionClose => 'Cerrar sesión';

  @override
  String get sessionClosed => 'Sesión cerrada.';

  @override
  String get sessionsCloseOthers => 'Cerrar todas las demás';

  @override
  String othersClosed(int count) {
    return 'Sesiones cerradas: $count.';
  }

  @override
  String get sessionsEmptyTitle => 'No hay sesiones activas';

  @override
  String get sessionsEmptyMessage =>
      'Cuando inicies sesión en un dispositivo aparecerá aquí.';

  @override
  String get devicesTitle => 'Dispositivos';

  @override
  String get verifierBadge => 'Verificador';

  @override
  String get deviceRemove => 'Quitar';

  @override
  String get deviceRemoved => 'Confianza del dispositivo retirada.';

  @override
  String get devicesEmptyTitle => 'No hay dispositivos de confianza';

  @override
  String get devicesEmptyMessage =>
      'Los dispositivos en los que confías para verificar tu identidad aparecerán aquí.';

  @override
  String get securityTitle => 'Seguridad';

  @override
  String get mfaTitle => 'Verificación en dos pasos';

  @override
  String mfaEnabled(String method) {
    return 'Activa. Método: $method';
  }

  @override
  String get mfaDisabled => 'Inactiva. Activa la verificación en dos pasos.';

  @override
  String get passkeysTitle => 'Passkeys';

  @override
  String get passkeyAdd => 'Agregar passkey';

  @override
  String get passkeyNameLabel => 'Nombre de la passkey';

  @override
  String get passkeyAddMessage =>
      'Ponle un nombre para reconocerla, por ejemplo el dispositivo donde la guardas. Luego tu navegador te pedirá crearla.';

  @override
  String get passkeyAdded => 'Passkey agregada.';

  @override
  String get passkeysEmpty => 'Aún no tienes passkeys.';

  @override
  String get recoveryTitle => 'Códigos de recuperación';

  @override
  String get recoveryDescription =>
      'Te permiten entrar si pierdes acceso a tus dispositivos. Cada código sirve una sola vez.';

  @override
  String get recoveryRegenerate => 'Regenerar códigos de recuperación';

  @override
  String get recoveryRegenerated => 'Códigos de recuperación regenerados.';

  @override
  String get recoveryCodesTitle => 'Nuevos códigos de recuperación';

  @override
  String get recoveryCodesNotice =>
      'Guárdalos en un lugar seguro. Los códigos anteriores ya no funcionan.';

  @override
  String get agreementsTitle => 'Acuerdos';

  @override
  String get pendingSection => 'Pendientes';

  @override
  String get acceptedSection => 'Aceptados';

  @override
  String get reviewAndAccept => 'Revisar y aceptar';

  @override
  String get accept => 'Aceptar';

  @override
  String get requiredLabel => 'Obligatorio';

  @override
  String get optionalLabel => 'Opcional';

  @override
  String get reviewNotice =>
      'Al aceptar confirmas que revisaste este documento.';

  @override
  String reviewDialogMessage(String version) {
    return 'Versión $version. Al aceptar confirmas que revisaste este documento.';
  }

  @override
  String get agreementAccepted => 'Acuerdo aceptado.';

  @override
  String get pendingEmptyTitle => 'No tienes acuerdos pendientes';

  @override
  String get acceptedEmptyMessage => 'Todavía no has aceptado acuerdos.';

  @override
  String get platformIos => 'iOS';

  @override
  String get platformAndroid => 'Android';

  @override
  String get platformWeb => 'Web';

  @override
  String get platformMacos => 'macOS';

  @override
  String get platformWindows => 'Windows';

  @override
  String get platformLinux => 'Linux';

  @override
  String get factorDeviceOtp => 'Dispositivo verificador';

  @override
  String get factorEmailOtp => 'Código por correo';

  @override
  String get factorTotp => 'App de autenticación';

  @override
  String get factorRecoveryCode => 'Código de recuperación';

  @override
  String get factorPasskey => 'Passkey';

  @override
  String codeDialogMessage(String version) {
    return 'Te enviamos un código de 6 dígitos por correo. Escríbelo para aceptar la versión $version.';
  }

  @override
  String get codeLabel => 'Código';

  @override
  String get deviceSignatureNotice =>
      'Este acuerdo se firma con un dispositivo registrado.';

  @override
  String get forTenantLabel => 'Para la organización';

  @override
  String get withdraw => 'Retirar consentimiento';

  @override
  String withdrawDialogMessage(String title) {
    return 'Dejarás de dar tu consentimiento a «$title» desde ahora.';
  }

  @override
  String get agreementWithdrawn => 'Consentimiento retirado.';

  @override
  String withdrawnOnLabel(String date) {
    return 'Retirado el $date';
  }

  @override
  String get profileRename => 'Cambiar nombre';

  @override
  String get profileNameLabel => 'Nombre';

  @override
  String get profileRenamed => 'Nombre actualizado';

  @override
  String get emailChange => 'Cambiar correo';

  @override
  String get emailNewLabel => 'Correo nuevo';

  @override
  String emailCodeMessage(String email) {
    return 'Te enviamos un código de 6 dígitos a $email. Escríbelo para confirmar el cambio.';
  }

  @override
  String get emailChanged => 'Correo actualizado';

  @override
  String get passwordTitle => 'Contraseña';

  @override
  String get passwordDescription =>
      'Cámbiala si crees que otra persona la conoce.';

  @override
  String get passwordChange => 'Cambiar contraseña';

  @override
  String get passwordCurrentLabel => 'Contraseña actual';

  @override
  String get passwordNewLabel => 'Contraseña nueva';

  @override
  String get passwordChanged => 'Contraseña actualizada';

  @override
  String get totpEnroll => 'Activar app de autenticación';

  @override
  String totpSetupMessage(String secret) {
    return 'Agrega esta clave en tu app de autenticación y escribe el código de 6 dígitos que muestra: $secret';
  }

  @override
  String get totpEnabled => 'App de autenticación activada';

  @override
  String get totpRemove => 'Quitar app de autenticación';

  @override
  String get totpRemoveMessage => 'Sus códigos dejarán de servir para entrar.';

  @override
  String get totpRemoved => 'App de autenticación quitada';

  @override
  String get accountDelete => 'Eliminar cuenta';

  @override
  String get accountDeleteMessage =>
      'Se eliminarán tu cuenta y tus datos personales, y se cerrarán tus sesiones. No se puede deshacer.';

  @override
  String get readDocument => 'Leer documento';

  @override
  String get downloadEvidence => 'Descargar comprobante';

  @override
  String get linkCopied => 'Enlace copiado al portapapeles';
}
