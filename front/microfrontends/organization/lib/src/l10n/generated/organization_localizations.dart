// ignore_for_file: deprecated_member_use
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'organization_localizations_en.dart';
import 'organization_localizations_es.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of OrganizationLocalizations
/// returned by `OrganizationLocalizations.of(context)`.
///
/// Applications need to include `OrganizationLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/organization_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: OrganizationLocalizations.localizationsDelegates,
///   supportedLocales: OrganizationLocalizations.supportedLocales,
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
/// be consistent with the languages listed in the OrganizationLocalizations.supportedLocales
/// property.
abstract class OrganizationLocalizations {
  OrganizationLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static OrganizationLocalizations of(BuildContext context) {
    return Localizations.of<OrganizationLocalizations>(
      context,
      OrganizationLocalizations,
    )!;
  }

  static const LocalizationsDelegate<OrganizationLocalizations> delegate =
      _OrganizationLocalizationsDelegate();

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

  /// No description provided for @screenTitle.
  ///
  /// In es, this message translates to:
  /// **'Organización'**
  String get screenTitle;

  /// No description provided for @loadError.
  ///
  /// In es, this message translates to:
  /// **'No se pudieron cargar los datos.'**
  String get loadError;

  /// No description provided for @membersEmpty.
  ///
  /// In es, this message translates to:
  /// **'La organización no tiene miembros.'**
  String get membersEmpty;

  /// No description provided for @groupsLine.
  ///
  /// In es, this message translates to:
  /// **'Grupos: {names}'**
  String groupsLine(String names);

  /// No description provided for @noGroups.
  ///
  /// In es, this message translates to:
  /// **'Sin grupos'**
  String get noGroups;

  /// No description provided for @groupsLabel.
  ///
  /// In es, this message translates to:
  /// **'Grupos'**
  String get groupsLabel;

  /// No description provided for @emailLabel.
  ///
  /// In es, this message translates to:
  /// **'Correo'**
  String get emailLabel;

  /// No description provided for @memberEditGroups.
  ///
  /// In es, this message translates to:
  /// **'Cambiar grupos'**
  String get memberEditGroups;

  /// No description provided for @memberGroupsUpdated.
  ///
  /// In es, this message translates to:
  /// **'Grupos actualizados'**
  String get memberGroupsUpdated;

  /// No description provided for @memberRemove.
  ///
  /// In es, this message translates to:
  /// **'Quitar de la organización'**
  String get memberRemove;

  /// No description provided for @memberRemoveMessage.
  ///
  /// In es, this message translates to:
  /// **'{name} perderá el acceso a la organización.'**
  String memberRemoveMessage(String name);

  /// No description provided for @memberRemoved.
  ///
  /// In es, this message translates to:
  /// **'Miembro quitado'**
  String get memberRemoved;

  /// No description provided for @invitationsTitle.
  ///
  /// In es, this message translates to:
  /// **'Invitaciones'**
  String get invitationsTitle;

  /// No description provided for @invitationsEmpty.
  ///
  /// In es, this message translates to:
  /// **'No hay invitaciones.'**
  String get invitationsEmpty;

  /// No description provided for @invite.
  ///
  /// In es, this message translates to:
  /// **'Invitar'**
  String get invite;

  /// No description provided for @invitationSent.
  ///
  /// In es, this message translates to:
  /// **'Invitación enviada'**
  String get invitationSent;

  /// No description provided for @invitationRevoke.
  ///
  /// In es, this message translates to:
  /// **'Revocar'**
  String get invitationRevoke;

  /// No description provided for @invitationRevoked.
  ///
  /// In es, this message translates to:
  /// **'Invitación revocada'**
  String get invitationRevoked;

  /// No description provided for @invitationExpires.
  ///
  /// In es, this message translates to:
  /// **'Vence el {date}'**
  String invitationExpires(String date);

  /// No description provided for @invitationPending.
  ///
  /// In es, this message translates to:
  /// **'Pendiente'**
  String get invitationPending;

  /// No description provided for @invitationAccepted.
  ///
  /// In es, this message translates to:
  /// **'Aceptada'**
  String get invitationAccepted;

  /// No description provided for @invitationRevokedStatus.
  ///
  /// In es, this message translates to:
  /// **'Revocada'**
  String get invitationRevokedStatus;

  /// No description provided for @invitationExpired.
  ///
  /// In es, this message translates to:
  /// **'Vencida'**
  String get invitationExpired;

  /// No description provided for @settingsTitle.
  ///
  /// In es, this message translates to:
  /// **'Ajustes'**
  String get settingsTitle;

  /// No description provided for @settingsName.
  ///
  /// In es, this message translates to:
  /// **'Nombre'**
  String get settingsName;

  /// No description provided for @settingsSlug.
  ///
  /// In es, this message translates to:
  /// **'Identificador'**
  String get settingsSlug;

  /// No description provided for @settingsRegion.
  ///
  /// In es, this message translates to:
  /// **'Región'**
  String get settingsRegion;

  /// No description provided for @settingsRename.
  ///
  /// In es, this message translates to:
  /// **'Cambiar nombre'**
  String get settingsRename;

  /// No description provided for @settingsRenamed.
  ///
  /// In es, this message translates to:
  /// **'Nombre actualizado'**
  String get settingsRenamed;

  /// No description provided for @accessTitle.
  ///
  /// In es, this message translates to:
  /// **'Grupos y roles'**
  String get accessTitle;

  /// No description provided for @rolesLabel.
  ///
  /// In es, this message translates to:
  /// **'Roles'**
  String get rolesLabel;

  /// No description provided for @nameLabel.
  ///
  /// In es, this message translates to:
  /// **'Nombre'**
  String get nameLabel;

  /// No description provided for @groupCreate.
  ///
  /// In es, this message translates to:
  /// **'Nuevo grupo'**
  String get groupCreate;

  /// No description provided for @groupRename.
  ///
  /// In es, this message translates to:
  /// **'Cambiar nombre'**
  String get groupRename;

  /// No description provided for @groupDelete.
  ///
  /// In es, this message translates to:
  /// **'Eliminar grupo'**
  String get groupDelete;

  /// No description provided for @groupDeleteMessage.
  ///
  /// In es, this message translates to:
  /// **'Sus miembros perderán los roles de {name}.'**
  String groupDeleteMessage(String name);

  /// No description provided for @groupRoles.
  ///
  /// In es, this message translates to:
  /// **'Cambiar roles'**
  String get groupRoles;

  /// No description provided for @groupMembers.
  ///
  /// In es, this message translates to:
  /// **'{count, plural, =1{1 miembro} other{{count} miembros}}'**
  String groupMembers(int count);

  /// No description provided for @rolesLine.
  ///
  /// In es, this message translates to:
  /// **'Roles: {names}'**
  String rolesLine(String names);

  /// No description provided for @noRoles.
  ///
  /// In es, this message translates to:
  /// **'Sin roles'**
  String get noRoles;

  /// No description provided for @groupSaved.
  ///
  /// In es, this message translates to:
  /// **'Grupo guardado'**
  String get groupSaved;

  /// No description provided for @groupDeleted.
  ///
  /// In es, this message translates to:
  /// **'Grupo eliminado'**
  String get groupDeleted;

  /// No description provided for @roleCreate.
  ///
  /// In es, this message translates to:
  /// **'Nuevo rol'**
  String get roleCreate;

  /// No description provided for @roleEdit.
  ///
  /// In es, this message translates to:
  /// **'Editar rol'**
  String get roleEdit;

  /// No description provided for @roleDelete.
  ///
  /// In es, this message translates to:
  /// **'Eliminar rol'**
  String get roleDelete;

  /// No description provided for @roleDeleteMessage.
  ///
  /// In es, this message translates to:
  /// **'Los grupos con {name} perderán sus permisos.'**
  String roleDeleteMessage(String name);

  /// No description provided for @rolePermissions.
  ///
  /// In es, this message translates to:
  /// **'{count, plural, =1{1 permiso} other{{count} permisos}}'**
  String rolePermissions(int count);

  /// No description provided for @permissionsLabel.
  ///
  /// In es, this message translates to:
  /// **'Permisos'**
  String get permissionsLabel;

  /// No description provided for @roleSaved.
  ///
  /// In es, this message translates to:
  /// **'Rol guardado'**
  String get roleSaved;

  /// No description provided for @roleDeleted.
  ///
  /// In es, this message translates to:
  /// **'Rol eliminado'**
  String get roleDeleted;

  /// No description provided for @systemLabel.
  ///
  /// In es, this message translates to:
  /// **'Del sistema'**
  String get systemLabel;

  /// No description provided for @serviceAccountsTitle.
  ///
  /// In es, this message translates to:
  /// **'Cuentas de servicio'**
  String get serviceAccountsTitle;

  /// No description provided for @accountsEmpty.
  ///
  /// In es, this message translates to:
  /// **'Aún no hay cuentas de servicio.'**
  String get accountsEmpty;

  /// No description provided for @accountCreate.
  ///
  /// In es, this message translates to:
  /// **'Nueva cuenta'**
  String get accountCreate;

  /// No description provided for @accountEdit.
  ///
  /// In es, this message translates to:
  /// **'Editar cuenta'**
  String get accountEdit;

  /// No description provided for @accountDelete.
  ///
  /// In es, this message translates to:
  /// **'Eliminar cuenta'**
  String get accountDelete;

  /// No description provided for @accountDeleteMessage.
  ///
  /// In es, this message translates to:
  /// **'Se revocarán las llaves de {name}.'**
  String accountDeleteMessage(String name);

  /// No description provided for @accountSaved.
  ///
  /// In es, this message translates to:
  /// **'Cuenta guardada'**
  String get accountSaved;

  /// No description provided for @accountDeleted.
  ///
  /// In es, this message translates to:
  /// **'Cuenta eliminada'**
  String get accountDeleted;

  /// No description provided for @accountDisabled.
  ///
  /// In es, this message translates to:
  /// **'Desactivada'**
  String get accountDisabled;

  /// No description provided for @keyCreateLive.
  ///
  /// In es, this message translates to:
  /// **'Nueva llave de producción'**
  String get keyCreateLive;

  /// No description provided for @keyCreateTest.
  ///
  /// In es, this message translates to:
  /// **'Nueva llave de prueba'**
  String get keyCreateTest;

  /// No description provided for @keyRotate.
  ///
  /// In es, this message translates to:
  /// **'Rotar llave'**
  String get keyRotate;

  /// No description provided for @keyRevoke.
  ///
  /// In es, this message translates to:
  /// **'Revocar llave'**
  String get keyRevoke;

  /// No description provided for @keyRevoked.
  ///
  /// In es, this message translates to:
  /// **'Llave revocada'**
  String get keyRevoked;

  /// No description provided for @keyLine.
  ///
  /// In es, this message translates to:
  /// **'{environment, select, live{Producción} other{Prueba}} · {status, select, active{Activa} rotated{Rotada} other{Revocada}}'**
  String keyLine(String environment, String status);

  /// No description provided for @keyLastUsed.
  ///
  /// In es, this message translates to:
  /// **'Último uso: {date}'**
  String keyLastUsed(String date);

  /// No description provided for @keySecretTitle.
  ///
  /// In es, this message translates to:
  /// **'Guarda la llave'**
  String get keySecretTitle;

  /// No description provided for @keySecretMessage.
  ///
  /// In es, this message translates to:
  /// **'Cópiala ahora: no se volverá a mostrar.\n\n{secret}'**
  String keySecretMessage(String secret);

  /// No description provided for @keySecretDone.
  ///
  /// In es, this message translates to:
  /// **'Ya la guardé'**
  String get keySecretDone;
}

class _OrganizationLocalizationsDelegate
    extends LocalizationsDelegate<OrganizationLocalizations> {
  const _OrganizationLocalizationsDelegate();

  @override
  Future<OrganizationLocalizations> load(Locale locale) {
    return SynchronousFuture<OrganizationLocalizations>(
      lookupOrganizationLocalizations(locale),
    );
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'es'].contains(locale.languageCode);

  @override
  bool shouldReload(_OrganizationLocalizationsDelegate old) => false;
}

OrganizationLocalizations lookupOrganizationLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return OrganizationLocalizationsEn();
    case 'es':
      return OrganizationLocalizationsEs();
  }

  throw FlutterError(
    'OrganizationLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
