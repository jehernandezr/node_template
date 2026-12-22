import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'feature_flags_repository.dart';

/// In-memory feature flags of the demo services. `identity` keeps its rules in
/// the database and can be edited; the others read their configuration.
final class FakeFeatureFlagsRepository implements FeatureFlagsRepository {
  /// Demo repository with the latency and failures of [_behavior].
  FakeFeatureFlagsRepository({required this._behavior});

  final DemoBehavior _behavior;

  static const String _editable = 'identity';

  static const Map<String, List<FlagRuleView>> _configured = {
    'identity': [
      FlagRuleView(
        flag: 'new_reports',
        enabled: true,
        rolloutPercent: 10,
        plans: ['pro'],
        stored: false,
      ),
    ],
    'reports': [
      FlagRuleView(
        flag: 'pdf_export',
        enabled: false,
        rolloutPercent: 0,
        stored: false,
      ),
    ],
  };

  final Map<String, FlagRuleView> _stored = {
    'log-level': const FlagRuleView(
      flag: 'log-level',
      enabled: true,
      rolloutPercent: 0,
      tenants: ['t-acme'],
      variant: 'debug',
    ),
  };

  /// Whether the scope already released this repository.
  bool get isDisposed => _behavior.isDisposed;

  @override
  void dispose() => _behavior.dispose();

  @override
  Future<ServiceFlags> flags(String service) => _behavior.respond(() {
    final editable = service == _editable;
    final configured = _configured[service] ?? const <FlagRuleView>[];
    final rules = [
      for (final rule in configured)
        if (!editable || !_stored.containsKey(rule.flag)) rule,
      if (editable) ..._stored.values,
    ]..sort((a, b) => a.flag.compareTo(b.flag));
    return ServiceFlags(service: service, editable: editable, flags: rules);
  }, operation: BackofficeOperation.listServiceFlags);

  @override
  Future<FlagChange> put(
    String service,
    FlagRuleView rule, {
    required String reason,
  }) => _behavior.respond(() {
    if (service != _editable) return FlagChange.readOnly;
    _stored[rule.flag] = rule;
    return FlagChange.saved;
  }, operation: BackofficeOperation.putServiceFlag);

  @override
  Future<FlagChange> remove(
    String service,
    String flag, {
    required String reason,
  }) => _behavior.respond(() {
    if (service != _editable) return FlagChange.readOnly;
    return _stored.remove(flag) == null
        ? FlagChange.notFound
        : FlagChange.removed;
  }, operation: BackofficeOperation.removeServiceFlag);
}
