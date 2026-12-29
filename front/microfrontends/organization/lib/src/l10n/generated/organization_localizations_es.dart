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

  @override
  String get serviceAccountsTitle => 'Cuentas de servicio';

  @override
  String get accountsEmpty => 'Aún no hay cuentas de servicio.';

  @override
  String get accountCreate => 'Nueva cuenta';

  @override
  String get accountEdit => 'Editar cuenta';

  @override
  String get accountDelete => 'Eliminar cuenta';

  @override
  String accountDeleteMessage(String name) {
    return 'Se revocarán las llaves de $name.';
  }

  @override
  String get accountSaved => 'Cuenta guardada';

  @override
  String get accountDeleted => 'Cuenta eliminada';

  @override
  String get accountDisabled => 'Desactivada';

  @override
  String get keyCreateLive => 'Nueva llave de producción';

  @override
  String get keyCreateTest => 'Nueva llave de prueba';

  @override
  String get keyRotate => 'Rotar llave';

  @override
  String get keyRevoke => 'Revocar llave';

  @override
  String get keyRevoked => 'Llave revocada';

  @override
  String keyLine(String environment, String status) {
    String _temp0 = intl.Intl.selectLogic(environment, {
      'live': 'Producción',
      'other': 'Prueba',
    });
    String _temp1 = intl.Intl.selectLogic(status, {
      'active': 'Activa',
      'rotated': 'Rotada',
      'other': 'Revocada',
    });
    return '$_temp0 · $_temp1';
  }

  @override
  String keyLastUsed(String date) {
    return 'Último uso: $date';
  }

  @override
  String get keySecretTitle => 'Guarda la llave';

  @override
  String keySecretMessage(String secret) {
    return 'Cópiala ahora: no se volverá a mostrar.\n\n$secret';
  }

  @override
  String get keySecretDone => 'Ya la guardé';

  @override
  String get customerAccessTitle => 'Acceso de clientes';

  @override
  String get customerPermissionsLabel => 'Permisos de clientes';

  @override
  String get customerPermissionAdd => 'Nuevo permiso';

  @override
  String get customerPermissionKeyLabel => 'Clave, como orders:place';

  @override
  String get customerPermissionDescriptionLabel => 'Descripción';

  @override
  String get customerPermissionEdit => 'Cambiar descripción';

  @override
  String get customerPermissionDelete => 'Eliminar permiso';

  @override
  String customerPermissionDeleteMessage(String key) {
    return '$key sale del catálogo. Una clave que aún usa un conjunto o una concesión se queda.';
  }

  @override
  String get customerPermissionSaved => 'Permiso guardado';

  @override
  String get customerPermissionDeleted => 'Permiso eliminado';

  @override
  String get customerRuleSetsLabel => 'Conjuntos de reglas';

  @override
  String get customerRuleSetCreate => 'Nuevo conjunto';

  @override
  String get customerRuleSetEdit => 'Editar conjunto';

  @override
  String get customerRuleSetDelete => 'Eliminar conjunto';

  @override
  String customerRuleSetDeleteMessage(String name) {
    return 'Los grupos que tienen $name pierden sus permisos.';
  }

  @override
  String get customerRuleSetSaved => 'Conjunto guardado';

  @override
  String get customerRuleSetDeleted => 'Conjunto eliminado';

  @override
  String get customerGroupsLabel => 'Grupos de clientes';

  @override
  String get customerGroupCreate => 'Nuevo grupo de clientes';

  @override
  String get customerGroupEveryCustomer => 'Todos los clientes';

  @override
  String get customerGroupOptionsLabel => 'Quién pertenece';

  @override
  String get customerGroupRuleSets => 'Conjuntos de reglas';

  @override
  String get customerGroupDelete => 'Eliminar grupo de clientes';

  @override
  String customerGroupDeleteMessage(String name) {
    return 'Sus clientes pierden lo que $name les da.';
  }

  @override
  String get customerGroupSaved => 'Grupo de clientes guardado';

  @override
  String get customerGroupDeleted => 'Grupo de clientes eliminado';

  @override
  String ruleSetsLine(String names) {
    return 'Conjuntos: $names';
  }

  @override
  String get noRuleSets => 'Sin conjuntos';
}
