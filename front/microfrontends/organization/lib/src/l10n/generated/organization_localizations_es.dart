// ignore_for_file: deprecated_member_use

// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'organization_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class OrganizationLocalizationsEs extends OrganizationLocalizations {
  OrganizationLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get screenTitle => 'Organización';

  @override
  String get loadError => 'No se pudieron cargar los datos.';

  @override
  String get membersEmpty => 'La organización no tiene miembros.';

  @override
  String groupsLine(String names) {
    return 'Grupos: $names';
  }

  @override
  String get noGroups => 'Sin grupos';

  @override
  String get groupsLabel => 'Grupos';

  @override
  String get emailLabel => 'Correo';

  @override
  String get memberEditGroups => 'Cambiar grupos';

  @override
  String get memberGroupsUpdated => 'Grupos actualizados';

  @override
  String get memberRemove => 'Quitar de la organización';

  @override
  String memberRemoveMessage(String name) {
    return '$name perderá el acceso a la organización.';
  }

  @override
  String get memberRemoved => 'Miembro quitado';

  @override
  String get invitationsTitle => 'Invitaciones';

  @override
  String get invitationsEmpty => 'No hay invitaciones.';

  @override
  String get invite => 'Invitar';

  @override
  String get invitationSent => 'Invitación enviada';

  @override
  String get invitationRevoke => 'Revocar';

  @override
  String get invitationRevoked => 'Invitación revocada';

  @override
  String invitationExpires(String date) {
    return 'Vence el $date';
  }

  @override
  String get invitationPending => 'Pendiente';

  @override
  String get invitationAccepted => 'Aceptada';

  @override
  String get invitationRevokedStatus => 'Revocada';

  @override
  String get invitationExpired => 'Vencida';

  @override
  String get settingsTitle => 'Ajustes';

  @override
  String get settingsName => 'Nombre';

  @override
  String get settingsSlug => 'Identificador';

  @override
  String get settingsRegion => 'Región';

  @override
  String get settingsRename => 'Cambiar nombre';

  @override
  String get settingsRenamed => 'Nombre actualizado';

  @override
  String get accessTitle => 'Grupos y roles';

  @override
  String get rolesLabel => 'Roles';

  @override
  String get nameLabel => 'Nombre';

  @override
  String get groupCreate => 'Nuevo grupo';

  @override
  String get groupRename => 'Cambiar nombre';

  @override
  String get groupDelete => 'Eliminar grupo';

  @override
  String groupDeleteMessage(String name) {
    return 'Sus miembros perderán los roles de $name.';
  }

  @override
  String get groupRoles => 'Cambiar roles';

  @override
  String groupMembers(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count miembros',
      one: '1 miembro',
    );
    return '$_temp0';
  }

  @override
  String rolesLine(String names) {
    return 'Roles: $names';
  }

  @override
  String get noRoles => 'Sin roles';

  @override
  String get groupSaved => 'Grupo guardado';

  @override
  String get groupDeleted => 'Grupo eliminado';

  @override
  String get roleCreate => 'Nuevo rol';

  @override
  String get roleEdit => 'Editar rol';

  @override
  String get roleDelete => 'Eliminar rol';

  @override
  String roleDeleteMessage(String name) {
    return 'Los grupos con $name perderán sus permisos.';
  }

  @override
  String rolePermissions(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count permisos',
      one: '1 permiso',
    );
    return '$_temp0';
  }

  @override
  String get permissionsLabel => 'Permisos';

  @override
  String get roleSaved => 'Rol guardado';

  @override
  String get roleDeleted => 'Rol eliminado';

  @override
  String get systemLabel => 'Del sistema';
}
