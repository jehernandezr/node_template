// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import 'package:meta/meta.dart';

import '../../billing/types/billing_types.dart';
import '../../core/core.dart';
import '../../identity/enums/identity_enums.dart';
import '../../identity/types/identity_types.dart';
import '../../platform/types/platform_types.dart';
import '../../sagas/enums/sagas_enums.dart';

/// Filters and cursor of the list of companies of the region.
@immutable
final class ListCompaniesRequest {
  const ListCompaniesRequest({this.status, this.q, this.limit, this.after});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ListCompaniesRequest.fromJson(Map<String, dynamic> json) {
    try {
      return ListCompaniesRequest(
        status: json['status'] == null
            ? null
            : decodeEnum(
                json['status'],
                TenantLifecycle.tryParse,
                'TenantLifecycle',
              ),
        q: json['q'] as String?,
        limit: json['limit'] == null ? null : (json['limit'] as num).toInt(),
        after: json['after'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ListCompaniesRequest: $error', json);
    }
  }

  final TenantLifecycle? status;

  final String? q;

  final int? limit;

  final String? after;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    if (status case final value?) 'status': value.wireCode,
    'q': ?q,
    'limit': ?limit,
    'after': ?after,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ListCompaniesRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ListCompaniesRequest &&
          contractEquals(status, other.status) &&
          contractEquals(q, other.q) &&
          contractEquals(limit, other.limit) &&
          contractEquals(after, other.after);

  @override
  int get hashCode => contractHash([status, q, limit, after]);
}

/// Page of companies of the region; partial when a shard did not answer.
@immutable
final class CompanyPage {
  const CompanyPage({
    required this.items,
    required this.nextCursor,
    required this.partial,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CompanyPage.fromJson(Map<String, dynamic> json) {
    try {
      return CompanyPage(
        items: [
          for (final e0 in json['items'] as List<dynamic>)
            TenantListItem.fromJson(e0 as Map<String, dynamic>),
        ],
        nextCursor: json['nextCursor'] as String?,
        partial: json['partial'] as bool,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CompanyPage: $error', json);
    }
  }

  final List<TenantListItem> items;

  final String? nextCursor;

  final bool partial;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'items': [for (final e0 in items) e0.toJson()],
    'nextCursor': nextCursor,
    'partial': partial,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CompanyPage value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CompanyPage &&
          contractEquals(items, other.items) &&
          contractEquals(nextCursor, other.nextCursor) &&
          contractEquals(partial, other.partial);

  @override
  int get hashCode => contractHash([items, nextCursor, partial]);
}

/// Company whose status the operator changes and why.
@immutable
final class ChangeCompanyStatusRequest {
  const ChangeCompanyStatusRequest({
    required this.tenantId,
    required this.reason,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ChangeCompanyStatusRequest.fromJson(Map<String, dynamic> json) {
    try {
      return ChangeCompanyStatusRequest(
        tenantId: json['tenantId'] as String,
        reason: json['reason'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ChangeCompanyStatusRequest: $error', json);
    }
  }

  final String tenantId;

  final String reason;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'reason': reason,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ChangeCompanyStatusRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ChangeCompanyStatusRequest &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(reason, other.reason);

  @override
  int get hashCode => contractHash([tenantId, reason]);
}

/// Member of a company whose sessions the operator revokes everywhere.
@immutable
final class RevokeMemberSessionsRequest {
  const RevokeMemberSessionsRequest({
    required this.tenantId,
    required this.userId,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RevokeMemberSessionsRequest.fromJson(Map<String, dynamic> json) {
    try {
      return RevokeMemberSessionsRequest(
        tenantId: json['tenantId'] as String,
        userId: json['userId'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid RevokeMemberSessionsRequest: $error',
        json,
      );
    }
  }

  final String tenantId;

  final String userId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'userId': userId,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RevokeMemberSessionsRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RevokeMemberSessionsRequest &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(userId, other.userId);

  @override
  int get hashCode => contractHash([tenantId, userId]);
}

/// Stopped saga of a company, what the operator decides for it and why.
@immutable
final class InterveneCompanySagaRequest {
  const InterveneCompanySagaRequest({
    required this.tenantId,
    required this.sagaId,
    required this.intervention,
    required this.reason,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory InterveneCompanySagaRequest.fromJson(Map<String, dynamic> json) {
    try {
      return InterveneCompanySagaRequest(
        tenantId: json['tenantId'] as String,
        sagaId: json['sagaId'] as String,
        intervention: decodeEnum(
          json['intervention'],
          SagaIntervention.tryParse,
          'SagaIntervention',
        ),
        reason: json['reason'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid InterveneCompanySagaRequest: $error',
        json,
      );
    }
  }

  final String tenantId;

  final String sagaId;

  final SagaIntervention intervention;

  final String reason;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'sagaId': sagaId,
    'intervention': intervention.wireCode,
    'reason': reason,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(InterveneCompanySagaRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is InterveneCompanySagaRequest &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(sagaId, other.sagaId) &&
          contractEquals(intervention, other.intervention) &&
          contractEquals(reason, other.reason);

  @override
  int get hashCode => contractHash([tenantId, sagaId, intervention, reason]);
}

/// Company the operator moves, the shard group it moves to and why.
@immutable
final class MoveCompanyRequest {
  const MoveCompanyRequest({
    required this.tenantId,
    required this.targetGroup,
    required this.reason,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory MoveCompanyRequest.fromJson(Map<String, dynamic> json) {
    try {
      return MoveCompanyRequest(
        tenantId: json['tenantId'] as String,
        targetGroup: json['targetGroup'] as String,
        reason: json['reason'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid MoveCompanyRequest: $error', json);
    }
  }

  final String tenantId;

  final String targetGroup;

  final String reason;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'targetGroup': targetGroup,
    'reason': reason,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(MoveCompanyRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MoveCompanyRequest &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(targetGroup, other.targetGroup) &&
          contractEquals(reason, other.reason);

  @override
  int get hashCode => contractHash([tenantId, targetGroup, reason]);
}

/// Suspended company the operator closes for good, and why.
@immutable
final class DeleteCompanyRequest {
  const DeleteCompanyRequest({required this.tenantId, required this.reason});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeleteCompanyRequest.fromJson(Map<String, dynamic> json) {
    try {
      return DeleteCompanyRequest(
        tenantId: json['tenantId'] as String,
        reason: json['reason'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid DeleteCompanyRequest: $error', json);
    }
  }

  final String tenantId;

  final String reason;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'reason': reason,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeleteCompanyRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeleteCompanyRequest &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(reason, other.reason);

  @override
  int get hashCode => contractHash([tenantId, reason]);
}

/// Company whose move targets are listed.
@immutable
final class ListCompanyMoveTargetsRequest {
  const ListCompanyMoveTargetsRequest({required this.tenantId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ListCompanyMoveTargetsRequest.fromJson(Map<String, dynamic> json) {
    try {
      return ListCompanyMoveTargetsRequest(
        tenantId: json['tenantId'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid ListCompanyMoveTargetsRequest: $error',
        json,
      );
    }
  }

  final String tenantId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'tenantId': tenantId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ListCompanyMoveTargetsRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ListCompanyMoveTargetsRequest &&
          contractEquals(tenantId, other.tenantId);

  @override
  int get hashCode => contractHash([tenantId]);
}

/// Status of a company after the operator changed it.
@immutable
final class CompanyStatus {
  const CompanyStatus({required this.tenantId, required this.status});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CompanyStatus.fromJson(Map<String, dynamic> json) {
    try {
      return CompanyStatus(
        tenantId: json['tenantId'] as String,
        status: decodeEnum(
          json['status'],
          TenantLifecycle.tryParse,
          'TenantLifecycle',
        ),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CompanyStatus: $error', json);
    }
  }

  final String tenantId;

  final TenantLifecycle status;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'status': status.wireCode,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CompanyStatus value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CompanyStatus &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(status, other.status);

  @override
  int get hashCode => contractHash([tenantId, status]);
}

/// Company whose console is read.
@immutable
final class GetCompanyConsoleRequest {
  const GetCompanyConsoleRequest({required this.tenantId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory GetCompanyConsoleRequest.fromJson(Map<String, dynamic> json) {
    try {
      return GetCompanyConsoleRequest(tenantId: json['tenantId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid GetCompanyConsoleRequest: $error', json);
    }
  }

  final String tenantId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'tenantId': tenantId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(GetCompanyConsoleRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is GetCompanyConsoleRequest &&
          contractEquals(tenantId, other.tenantId);

  @override
  int get hashCode => contractHash([tenantId]);
}

/// Where one service routes the company, or null when it does not hold it or did not answer.
@immutable
final class CompanyServicePlacement {
  const CompanyServicePlacement({
    required this.service,
    required this.available,
    required this.placement,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CompanyServicePlacement.fromJson(Map<String, dynamic> json) {
    try {
      return CompanyServicePlacement(
        service: json['service'] as String,
        available: json['available'] as bool,
        placement: json['placement'] == null
            ? null
            : TenantDirectoryPlacement.fromJson(
                json['placement'] as Map<String, dynamic>,
              ),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CompanyServicePlacement: $error', json);
    }
  }

  final String service;

  final bool available;

  final TenantDirectoryPlacement? placement;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'available': available,
    'placement': switch (placement) {
      final value? => value.toJson(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CompanyServicePlacement value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CompanyServicePlacement &&
          contractEquals(service, other.service) &&
          contractEquals(available, other.available) &&
          contractEquals(placement, other.placement);

  @override
  int get hashCode => contractHash([service, available, placement]);
}

/// The unfinished sagas of the company in one service.
@immutable
final class CompanyServiceSagas {
  const CompanyServiceSagas({
    required this.service,
    required this.available,
    required this.sagas,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CompanyServiceSagas.fromJson(Map<String, dynamic> json) {
    try {
      return CompanyServiceSagas(
        service: json['service'] as String,
        available: json['available'] as bool,
        sagas: [
          for (final e0 in json['sagas'] as List<dynamic>)
            TenantSaga.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CompanyServiceSagas: $error', json);
    }
  }

  final String service;

  final bool available;

  final List<TenantSaga> sagas;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'available': available,
    'sagas': [for (final e0 in sagas) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CompanyServiceSagas value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CompanyServiceSagas &&
          contractEquals(service, other.service) &&
          contractEquals(available, other.available) &&
          contractEquals(sagas, other.sagas);

  @override
  int get hashCode => contractHash([service, available, sagas]);
}

/// The company as identity holds it, or null when identity did not answer.
@immutable
final class CompanyProfile {
  const CompanyProfile({required this.available, required this.tenant});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CompanyProfile.fromJson(Map<String, dynamic> json) {
    try {
      return CompanyProfile(
        available: json['available'] as bool,
        tenant: json['tenant'] == null
            ? null
            : TenantSummary.fromJson(json['tenant'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CompanyProfile: $error', json);
    }
  }

  final bool available;

  final TenantSummary? tenant;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'available': available,
    'tenant': switch (tenant) {
      final value? => value.toJson(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CompanyProfile value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CompanyProfile &&
          contractEquals(available, other.available) &&
          contractEquals(tenant, other.tenant);

  @override
  int get hashCode => contractHash([available, tenant]);
}

/// Plan, usage and open invoices of the company, or null without a subscription.
@immutable
final class CompanyBilling {
  const CompanyBilling({required this.available, required this.summary});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CompanyBilling.fromJson(Map<String, dynamic> json) {
    try {
      return CompanyBilling(
        available: json['available'] as bool,
        summary: json['summary'] == null
            ? null
            : TenantBillingSummary.fromJson(
                json['summary'] as Map<String, dynamic>,
              ),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CompanyBilling: $error', json);
    }
  }

  final bool available;

  final TenantBillingSummary? summary;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'available': available,
    'summary': switch (summary) {
      final value? => value.toJson(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CompanyBilling value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CompanyBilling &&
          contractEquals(available, other.available) &&
          contractEquals(summary, other.summary);

  @override
  int get hashCode => contractHash([available, summary]);
}

/// The company console; a panel is null when the platform roles of the operator do not see it.
@immutable
final class CompanyConsole {
  const CompanyConsole({
    required this.tenantId,
    required this.company,
    required this.placements,
    required this.sagas,
    required this.billing,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CompanyConsole.fromJson(Map<String, dynamic> json) {
    try {
      return CompanyConsole(
        tenantId: json['tenantId'] as String,
        company: CompanyProfile.fromJson(
          json['company'] as Map<String, dynamic>,
        ),
        placements: json['placements'] == null
            ? null
            : [
                for (final e0 in json['placements'] as List<dynamic>)
                  CompanyServicePlacement.fromJson(e0 as Map<String, dynamic>),
              ],
        sagas: json['sagas'] == null
            ? null
            : [
                for (final e0 in json['sagas'] as List<dynamic>)
                  CompanyServiceSagas.fromJson(e0 as Map<String, dynamic>),
              ],
        billing: json['billing'] == null
            ? null
            : CompanyBilling.fromJson(json['billing'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CompanyConsole: $error', json);
    }
  }

  final String tenantId;

  final CompanyProfile company;

  final List<CompanyServicePlacement>? placements;

  final List<CompanyServiceSagas>? sagas;

  final CompanyBilling? billing;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'company': company.toJson(),
    'placements': switch (placements) {
      final value? => [for (final e0 in value) e0.toJson()],
      null => null,
    },
    'sagas': switch (sagas) {
      final value? => [for (final e0 in value) e0.toJson()],
      null => null,
    },
    'billing': switch (billing) {
      final value? => value.toJson(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CompanyConsole value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CompanyConsole &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(company, other.company) &&
          contractEquals(placements, other.placements) &&
          contractEquals(sagas, other.sagas) &&
          contractEquals(billing, other.billing);

  @override
  int get hashCode =>
      contractHash([tenantId, company, placements, sagas, billing]);
}

/// The scheduled jobs of one service, empty and unavailable when it did not answer.
@immutable
final class ServiceScheduledJobs {
  const ServiceScheduledJobs({
    required this.service,
    required this.available,
    required this.jobs,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ServiceScheduledJobs.fromJson(Map<String, dynamic> json) {
    try {
      return ServiceScheduledJobs(
        service: json['service'] as String,
        available: json['available'] as bool,
        jobs: [
          for (final e0 in json['jobs'] as List<dynamic>)
            ScheduledJob.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ServiceScheduledJobs: $error', json);
    }
  }

  final String service;

  final bool available;

  final List<ScheduledJob> jobs;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'available': available,
    'jobs': [for (final e0 in jobs) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ServiceScheduledJobs value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ServiceScheduledJobs &&
          contractEquals(service, other.service) &&
          contractEquals(available, other.available) &&
          contractEquals(jobs, other.jobs);

  @override
  int get hashCode => contractHash([service, available, jobs]);
}

/// The scheduled jobs of every service the backoffice reaches.
@immutable
final class ScheduledJobsOverview {
  const ScheduledJobsOverview({required this.services});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ScheduledJobsOverview.fromJson(Map<String, dynamic> json) {
    try {
      return ScheduledJobsOverview(
        services: [
          for (final e0 in json['services'] as List<dynamic>)
            ServiceScheduledJobs.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ScheduledJobsOverview: $error', json);
    }
  }

  final List<ServiceScheduledJobs> services;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'services': [for (final e0 in services) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ScheduledJobsOverview value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ScheduledJobsOverview &&
          contractEquals(services, other.services);

  @override
  int get hashCode => contractHash([services]);
}

/// A scheduled job of a service.
@immutable
final class ServiceJobRequest {
  const ServiceJobRequest({required this.service, required this.job});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ServiceJobRequest.fromJson(Map<String, dynamic> json) {
    try {
      return ServiceJobRequest(
        service: json['service'] as String,
        job: json['job'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ServiceJobRequest: $error', json);
    }
  }

  final String service;

  final String job;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'job': job,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ServiceJobRequest value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ServiceJobRequest &&
          contractEquals(service, other.service) &&
          contractEquals(job, other.job);

  @override
  int get hashCode => contractHash([service, job]);
}

/// A manual run of a scheduled job and why the operator asks for it.
@immutable
final class RunServiceJobRequest {
  const RunServiceJobRequest({
    required this.service,
    required this.job,
    required this.reason,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RunServiceJobRequest.fromJson(Map<String, dynamic> json) {
    try {
      return RunServiceJobRequest(
        service: json['service'] as String,
        job: json['job'] as String,
        reason: json['reason'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid RunServiceJobRequest: $error', json);
    }
  }

  final String service;

  final String job;

  final String reason;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'job': job,
    'reason': reason,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RunServiceJobRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RunServiceJobRequest &&
          contractEquals(service, other.service) &&
          contractEquals(job, other.job) &&
          contractEquals(reason, other.reason);

  @override
  int get hashCode => contractHash([service, job, reason]);
}

/// The long jobs of a service.
@immutable
final class ServiceLongJobsRequest {
  const ServiceLongJobsRequest({required this.service});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ServiceLongJobsRequest.fromJson(Map<String, dynamic> json) {
    try {
      return ServiceLongJobsRequest(service: json['service'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid ServiceLongJobsRequest: $error', json);
    }
  }

  final String service;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'service': service};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ServiceLongJobsRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ServiceLongJobsRequest && contractEquals(service, other.service);

  @override
  int get hashCode => contractHash([service]);
}

/// A cancellation of a long job of a service and why the operator asks for it.
@immutable
final class CancelServiceLongJobRequest {
  const CancelServiceLongJobRequest({
    required this.service,
    required this.jobId,
    required this.reason,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CancelServiceLongJobRequest.fromJson(Map<String, dynamic> json) {
    try {
      return CancelServiceLongJobRequest(
        service: json['service'] as String,
        jobId: json['jobId'] as String,
        reason: json['reason'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid CancelServiceLongJobRequest: $error',
        json,
      );
    }
  }

  final String service;

  final String jobId;

  final String reason;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'jobId': jobId,
    'reason': reason,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CancelServiceLongJobRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CancelServiceLongJobRequest &&
          contractEquals(service, other.service) &&
          contractEquals(jobId, other.jobId) &&
          contractEquals(reason, other.reason);

  @override
  int get hashCode => contractHash([service, jobId, reason]);
}

/// The feature flag rules of one service and whether an operator can change them.
@immutable
final class ServiceFeatureFlags {
  const ServiceFeatureFlags({
    required this.service,
    required this.editable,
    required this.flags,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ServiceFeatureFlags.fromJson(Map<String, dynamic> json) {
    try {
      return ServiceFeatureFlags(
        service: json['service'] as String,
        editable: json['editable'] as bool,
        flags: [
          for (final e0 in json['flags'] as List<dynamic>)
            FeatureFlagSetting.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ServiceFeatureFlags: $error', json);
    }
  }

  final String service;

  final bool editable;

  final List<FeatureFlagSetting> flags;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'editable': editable,
    'flags': [for (final e0 in flags) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ServiceFeatureFlags value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ServiceFeatureFlags &&
          contractEquals(service, other.service) &&
          contractEquals(editable, other.editable) &&
          contractEquals(flags, other.flags);

  @override
  int get hashCode => contractHash([service, editable, flags]);
}

/// The service whose feature flags to read.
@immutable
final class ServiceFlagsRequest {
  const ServiceFlagsRequest({required this.service});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ServiceFlagsRequest.fromJson(Map<String, dynamic> json) {
    try {
      return ServiceFlagsRequest(service: json['service'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid ServiceFlagsRequest: $error', json);
    }
  }

  final String service;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'service': service};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ServiceFlagsRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ServiceFlagsRequest && contractEquals(service, other.service);

  @override
  int get hashCode => contractHash([service]);
}

/// The rule to store for a feature flag of a service and why.
@immutable
final class PutServiceFlagRequest {
  const PutServiceFlagRequest({
    required this.flag,
    required this.enabled,
    required this.rolloutPercent,
    required this.users,
    required this.tenants,
    required this.plans,
    required this.groups,
    required this.variant,
    required this.service,
    required this.reason,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory PutServiceFlagRequest.fromJson(Map<String, dynamic> json) {
    try {
      return PutServiceFlagRequest(
        flag: json['flag'] as String,
        enabled: json['enabled'] as bool,
        rolloutPercent: (json['rolloutPercent'] as num).toInt(),
        users: [for (final e0 in json['users'] as List<dynamic>) e0 as String],
        tenants: [
          for (final e0 in json['tenants'] as List<dynamic>) e0 as String,
        ],
        plans: [for (final e0 in json['plans'] as List<dynamic>) e0 as String],
        groups: [
          for (final e0 in json['groups'] as List<dynamic>) e0 as String,
        ],
        variant: json['variant'] as String?,
        service: json['service'] as String,
        reason: json['reason'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid PutServiceFlagRequest: $error', json);
    }
  }

  final String flag;

  final bool enabled;

  final int rolloutPercent;

  final List<String> users;

  final List<String> tenants;

  final List<String> plans;

  final List<String> groups;

  final String? variant;

  final String service;

  final String reason;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'flag': flag,
    'enabled': enabled,
    'rolloutPercent': rolloutPercent,
    'users': users,
    'tenants': tenants,
    'plans': plans,
    'groups': groups,
    'variant': variant,
    'service': service,
    'reason': reason,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(PutServiceFlagRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PutServiceFlagRequest &&
          contractEquals(flag, other.flag) &&
          contractEquals(enabled, other.enabled) &&
          contractEquals(rolloutPercent, other.rolloutPercent) &&
          contractEquals(users, other.users) &&
          contractEquals(tenants, other.tenants) &&
          contractEquals(plans, other.plans) &&
          contractEquals(groups, other.groups) &&
          contractEquals(variant, other.variant) &&
          contractEquals(service, other.service) &&
          contractEquals(reason, other.reason);

  @override
  int get hashCode => contractHash([
    flag,
    enabled,
    rolloutPercent,
    users,
    tenants,
    plans,
    groups,
    variant,
    service,
    reason,
  ]);
}

/// The stored feature flag rule to remove from a service and why.
@immutable
final class RemoveServiceFlagRequest {
  const RemoveServiceFlagRequest({
    required this.service,
    required this.flag,
    required this.reason,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RemoveServiceFlagRequest.fromJson(Map<String, dynamic> json) {
    try {
      return RemoveServiceFlagRequest(
        service: json['service'] as String,
        flag: json['flag'] as String,
        reason: json['reason'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid RemoveServiceFlagRequest: $error', json);
    }
  }

  final String service;

  final String flag;

  final String reason;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'flag': flag,
    'reason': reason,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RemoveServiceFlagRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RemoveServiceFlagRequest &&
          contractEquals(service, other.service) &&
          contractEquals(flag, other.flag) &&
          contractEquals(reason, other.reason);

  @override
  int get hashCode => contractHash([service, flag, reason]);
}

/// The open reconciliation exceptions of one service, empty and unavailable when it did not answer.
@immutable
final class ServiceReconciliationExceptions {
  const ServiceReconciliationExceptions({
    required this.service,
    required this.available,
    required this.exceptions,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ServiceReconciliationExceptions.fromJson(Map<String, dynamic> json) {
    try {
      return ServiceReconciliationExceptions(
        service: json['service'] as String,
        available: json['available'] as bool,
        exceptions: [
          for (final e0 in json['exceptions'] as List<dynamic>)
            ReconciliationException.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid ServiceReconciliationExceptions: $error',
        json,
      );
    }
  }

  final String service;

  final bool available;

  final List<ReconciliationException> exceptions;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'available': available,
    'exceptions': [for (final e0 in exceptions) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ServiceReconciliationExceptions value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ServiceReconciliationExceptions &&
          contractEquals(service, other.service) &&
          contractEquals(available, other.available) &&
          contractEquals(exceptions, other.exceptions);

  @override
  int get hashCode => contractHash([service, available, exceptions]);
}

/// The open reconciliation exceptions of every service that reconciles.
@immutable
final class ReconciliationOverview {
  const ReconciliationOverview({required this.services});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ReconciliationOverview.fromJson(Map<String, dynamic> json) {
    try {
      return ReconciliationOverview(
        services: [
          for (final e0 in json['services'] as List<dynamic>)
            ServiceReconciliationExceptions.fromJson(
              e0 as Map<String, dynamic>,
            ),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ReconciliationOverview: $error', json);
    }
  }

  final List<ServiceReconciliationExceptions> services;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'services': [for (final e0 in services) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ReconciliationOverview value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ReconciliationOverview &&
          contractEquals(services, other.services);

  @override
  int get hashCode => contractHash([services]);
}

/// Gives an open reconciliation exception of a service to a person.
@immutable
final class AssignReconciliationExceptionRequest {
  const AssignReconciliationExceptionRequest({
    required this.service,
    required this.exceptionId,
    required this.ownerId,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AssignReconciliationExceptionRequest.fromJson(
    Map<String, dynamic> json,
  ) {
    try {
      return AssignReconciliationExceptionRequest(
        service: json['service'] as String,
        exceptionId: json['exceptionId'] as String,
        ownerId: json['ownerId'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid AssignReconciliationExceptionRequest: $error',
        json,
      );
    }
  }

  final String service;

  final String exceptionId;

  final String ownerId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'exceptionId': exceptionId,
    'ownerId': ownerId,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(
    AssignReconciliationExceptionRequest value,
  ) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AssignReconciliationExceptionRequest &&
          contractEquals(service, other.service) &&
          contractEquals(exceptionId, other.exceptionId) &&
          contractEquals(ownerId, other.ownerId);

  @override
  int get hashCode => contractHash([service, exceptionId, ownerId]);
}

/// Closes an open reconciliation exception of a service with what explains it.
@immutable
final class ResolveReconciliationExceptionRequest {
  const ResolveReconciliationExceptionRequest({
    required this.service,
    required this.exceptionId,
    required this.resolution,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ResolveReconciliationExceptionRequest.fromJson(
    Map<String, dynamic> json,
  ) {
    try {
      return ResolveReconciliationExceptionRequest(
        service: json['service'] as String,
        exceptionId: json['exceptionId'] as String,
        resolution: json['resolution'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid ResolveReconciliationExceptionRequest: $error',
        json,
      );
    }
  }

  final String service;

  final String exceptionId;

  final String resolution;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'service': service,
    'exceptionId': exceptionId,
    'resolution': resolution,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(
    ResolveReconciliationExceptionRequest value,
  ) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ResolveReconciliationExceptionRequest &&
          contractEquals(service, other.service) &&
          contractEquals(exceptionId, other.exceptionId) &&
          contractEquals(resolution, other.resolution);

  @override
  int get hashCode => contractHash([service, exceptionId, resolution]);
}

/// A dead-letter queue.
@immutable
final class DeadLetterQueueRequest {
  const DeadLetterQueueRequest({required this.queue});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeadLetterQueueRequest.fromJson(Map<String, dynamic> json) {
    try {
      return DeadLetterQueueRequest(queue: json['queue'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid DeadLetterQueueRequest: $error', json);
    }
  }

  /// Logical name of a dead-letter queue.
  final String queue;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'queue': queue};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeadLetterQueueRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeadLetterQueueRequest && contractEquals(queue, other.queue);

  @override
  int get hashCode => contractHash([queue]);
}

/// Counts of the region: tenants, sagas that need a person and dead-lettered messages.
@immutable
final class RegionOverview {
  const RegionOverview({
    required this.tenants,
    required this.tenantsPartial,
    required this.sagasNeedingIntervention,
    required this.deadLetterMessages,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RegionOverview.fromJson(Map<String, dynamic> json) {
    try {
      return RegionOverview(
        tenants: (json['tenants'] as num).toInt(),
        tenantsPartial: json['tenantsPartial'] as bool,
        sagasNeedingIntervention: (json['sagasNeedingIntervention'] as num)
            .toInt(),
        deadLetterMessages: (json['deadLetterMessages'] as num).toInt(),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid RegionOverview: $error', json);
    }
  }

  final int tenants;

  final bool tenantsPartial;

  final int sagasNeedingIntervention;

  final int deadLetterMessages;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenants': tenants,
    'tenantsPartial': tenantsPartial,
    'sagasNeedingIntervention': sagasNeedingIntervention,
    'deadLetterMessages': deadLetterMessages,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RegionOverview value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RegionOverview &&
          contractEquals(tenants, other.tenants) &&
          contractEquals(tenantsPartial, other.tenantsPartial) &&
          contractEquals(
            sagasNeedingIntervention,
            other.sagasNeedingIntervention,
          ) &&
          contractEquals(deadLetterMessages, other.deadLetterMessages);

  @override
  int get hashCode => contractHash([
    tenants,
    tenantsPartial,
    sagasNeedingIntervention,
    deadLetterMessages,
  ]);
}

/// A redrive of a dead-letter queue and why the operator asks for it.
@immutable
final class RedriveDeadLetterQueueRequest {
  const RedriveDeadLetterQueueRequest({
    required this.queue,
    required this.reason,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RedriveDeadLetterQueueRequest.fromJson(Map<String, dynamic> json) {
    try {
      return RedriveDeadLetterQueueRequest(
        queue: json['queue'] as String,
        reason: json['reason'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid RedriveDeadLetterQueueRequest: $error',
        json,
      );
    }
  }

  /// Logical name of a dead-letter queue.
  final String queue;

  final String reason;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'queue': queue,
    'reason': reason,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RedriveDeadLetterQueueRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RedriveDeadLetterQueueRequest &&
          contractEquals(queue, other.queue) &&
          contractEquals(reason, other.reason);

  @override
  int get hashCode => contractHash([queue, reason]);
}
