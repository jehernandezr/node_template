import 'package:api/api.dart';
import 'package:contracts/contracts.dart' as api;

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'feature_flags_repository.dart';

/// [FeatureFlagsRepository] over the backoffice API, with the generated
/// [api.BackofficeApiRoutes] and an [ApiClient] that carries the backoffice
/// token. Problems reach the caller as [api.ApiErrorException].
final class ApiFeatureFlagsRepository implements FeatureFlagsRepository {
  /// Repository over the backoffice API through [_client].
  ApiFeatureFlagsRepository({required this._client});

  final ApiClient _client;

  @override
  Future<ServiceFlags> flags(String service) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.listServiceFlags,
      api.ServiceFlagsRequest(service: service),
    );
    return ServiceFlags(
      service: result.service,
      editable: result.editable,
      flags: [
        for (final flag in result.flags)
          FlagRuleView(
            flag: flag.flag,
            enabled: flag.enabled,
            rolloutPercent: flag.rolloutPercent,
            users: flag.users,
            tenants: flag.tenants,
            plans: flag.plans,
            groups: flag.groups,
            variant: flag.variant,
            stored: flag.source == api.FeatureFlagSource.stored.wireCode,
          ),
      ],
    );
  }

  @override
  Future<FlagChange> put(
    String service,
    FlagRuleView rule, {
    required String reason,
  }) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.putServiceFlag,
      api.PutServiceFlagRequest(
        service: service,
        flag: rule.flag,
        enabled: rule.enabled,
        rolloutPercent: rule.rolloutPercent,
        users: rule.users,
        tenants: rule.tenants,
        plans: rule.plans,
        groups: rule.groups,
        variant: rule.variant,
        reason: reason,
      ),
    );
    return _change(result.change);
  }

  @override
  Future<FlagChange> remove(
    String service,
    String flag, {
    required String reason,
  }) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.removeServiceFlag,
      api.RemoveServiceFlagRequest(
        service: service,
        flag: flag,
        reason: reason,
      ),
    );
    return _change(result.change);
  }

  static FlagChange _change(String wire) =>
      switch (api.FeatureFlagChange.tryParse(wire)) {
        api.FeatureFlagChange.saved => FlagChange.saved,
        api.FeatureFlagChange.removed => FlagChange.removed,
        api.FeatureFlagChange.notFound => FlagChange.notFound,
        api.FeatureFlagChange.limitReached => FlagChange.limitReached,
        api.FeatureFlagChange.readOnly || null => FlagChange.readOnly,
      };

  @override
  void dispose() {}
}
