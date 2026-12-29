import 'dart:async';

import 'package:contracts/contracts.dart'
    show CustomerGroup, CustomerPermissionDefinition, CustomerRuleSet;
import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/organization_repository.dart';
import '../shared/types/organization_types.dart';

/// State and actions of the customer access screen: the permission catalog,
/// the rule sets and the customer groups with the rule sets given to each.
final class CustomerAccessController extends ChangeNotifier {
  /// Controller over [repository]; call `start` once.
  CustomerAccessController(OrganizationRepository repository)
    : _repository = repository,
      _loader = AsyncLoader(() async {
        final permissions = await repository.listCustomerPermissions();
        final ruleSets = await repository.listCustomerRuleSets();
        final groups = await repository.listCustomerGroups();
        final grants = await Future.wait([
          for (final group in groups) repository.listGroupGrants(group.id),
        ]);
        return CustomerAccessCatalog(
          permissions: permissions,
          ruleSets: ruleSets,
          groups: groups,
          grants: {
            for (final (index, group) in groups.indexed)
              group.id: grants[index],
          },
        );
      }),
      _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final OrganizationRepository _repository;
  final AsyncLoader<CustomerAccessCatalog> _loader;
  final ActionRunner _runner;

  /// The catalog: loading, loaded or failed.
  AsyncValue<CustomerAccessCatalog> get catalog => _loader.value;

  /// Whether an action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the catalog, the rule sets, the groups and their grants.
  Future<void> start() => _loader.load();

  /// Adds [key] with [description] to the catalog, or changes its
  /// description.
  Future<ActionResult<void>> definePermission(String key, String description) =>
      _change(() => _repository.defineCustomerPermission(key, description));

  /// Removes [permission] from the catalog.
  Future<ActionResult<void>> deletePermission(
    CustomerPermissionDefinition permission,
  ) => _change(() => _repository.deleteCustomerPermission(permission.key));

  /// Creates a rule set, or changes [ruleSet] when one is given, with [name]
  /// and the catalog keys [permissions].
  Future<ActionResult<void>> saveRuleSet(
    CustomerRuleSet? ruleSet,
    String name,
    List<String> permissions,
  ) => _change(
    () => ruleSet == null
        ? _repository.createCustomerRuleSet(name, permissions)
        : _repository.updateCustomerRuleSet(ruleSet.id, name, permissions),
  );

  /// Deletes [ruleSet].
  Future<ActionResult<void>> deleteRuleSet(CustomerRuleSet ruleSet) =>
      _change(() => _repository.deleteCustomerRuleSet(ruleSet.id));

  /// Creates a customer group named [name], holding every customer when
  /// [everyCustomer].
  Future<ActionResult<void>> createGroup(
    String name, {
    required bool everyCustomer,
  }) => _change(
    () => _repository.createCustomerGroup(name, everyCustomer: everyCustomer),
  );

  /// Deletes [group].
  Future<ActionResult<void>> deleteGroup(CustomerGroup group) =>
      _change(() => _repository.deleteCustomerGroup(group.id));

  /// Gives [group] exactly the rule sets [ruleSetIds]: grants the new ones
  /// and takes back the grants of the ones left out.
  Future<ActionResult<void>> setGroupRuleSets(
    CustomerAccessCatalog catalog,
    CustomerGroup group,
    List<String> ruleSetIds,
  ) => _change(() async {
    final current = catalog.grants[group.id] ?? const [];
    for (final grant in current) {
      final ruleSetId = grant.ruleSetId;
      if (ruleSetId != null && !ruleSetIds.contains(ruleSetId)) {
        await _repository.revokeCustomerGrant(grant.id);
      }
    }
    final given = catalog.ruleSetIdsOf(group.id);
    for (final ruleSetId in ruleSetIds) {
      if (!given.contains(ruleSetId)) {
        await _repository.grantRuleSet(group.id, ruleSetId);
      }
    }
  });

  Future<ActionResult<void>> _change(Future<void> Function() action) async {
    final result = await _runner.run(action);
    if (result is ActionSucceeded<void>) {
      unawaited(_loader.load(keepCurrent: true));
    }
    return result;
  }

  @override
  void dispose() {
    _loader.dispose();
    _runner.dispose();
    super.dispose();
  }
}
