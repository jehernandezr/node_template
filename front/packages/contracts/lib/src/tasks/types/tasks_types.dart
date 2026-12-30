// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import 'package:meta/meta.dart';

import '../../core/core.dart';
import '../../platform/types/platform_types.dart';
import '../../tasks/enums/tasks_enums.dart';

/// A task was created.
@immutable
final class TaskCreatedPayload {
  const TaskCreatedPayload({
    required this.tenantId,
    required this.taskId,
    required this.status,
    required this.version,
    required this.createdBy,
    required this.createdAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TaskCreatedPayload.fromJson(Map<String, dynamic> json) {
    try {
      return TaskCreatedPayload(
        tenantId: json['tenantId'] as String,
        taskId: json['taskId'] as String,
        status: decodeEnum(json['status'], TaskStatus.tryParse, 'TaskStatus'),
        version: (json['version'] as num).toInt(),
        createdBy: UserRef.fromJson(json['createdBy'] as Map<String, dynamic>),
        createdAt: DateTime.parse(json['createdAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TaskCreatedPayload: $error', json);
    }
  }

  final String tenantId;

  final String taskId;

  final TaskStatus status;

  final int version;

  final UserRef createdBy;

  final DateTime createdAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'taskId': taskId,
    'status': status.wireCode,
    'version': version,
    'createdBy': createdBy.toJson(),
    'createdAt': createdAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TaskCreatedPayload value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TaskCreatedPayload &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(taskId, other.taskId) &&
          contractEquals(status, other.status) &&
          contractEquals(version, other.version) &&
          contractEquals(createdBy, other.createdBy) &&
          contractEquals(createdAt, other.createdAt);

  @override
  int get hashCode =>
      contractHash([tenantId, taskId, status, version, createdBy, createdAt]);
}

/// A task was changed.
@immutable
final class TaskUpdatedPayload {
  const TaskUpdatedPayload({
    required this.tenantId,
    required this.taskId,
    required this.changedFields,
    required this.statusBefore,
    required this.statusAfter,
    required this.version,
    required this.actor,
    required this.createdBy,
    required this.updatedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TaskUpdatedPayload.fromJson(Map<String, dynamic> json) {
    try {
      return TaskUpdatedPayload(
        tenantId: json['tenantId'] as String,
        taskId: json['taskId'] as String,
        changedFields: [
          for (final e0 in json['changedFields'] as List<dynamic>)
            ?TaskField.tryParse(e0 as String),
        ],
        statusBefore: decodeEnum(
          json['statusBefore'],
          TaskStatus.tryParse,
          'TaskStatus',
        ),
        statusAfter: decodeEnum(
          json['statusAfter'],
          TaskStatus.tryParse,
          'TaskStatus',
        ),
        version: (json['version'] as num).toInt(),
        actor: UserRef.fromJson(json['actor'] as Map<String, dynamic>),
        createdBy: UserRef.fromJson(json['createdBy'] as Map<String, dynamic>),
        updatedAt: DateTime.parse(json['updatedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TaskUpdatedPayload: $error', json);
    }
  }

  final String tenantId;

  final String taskId;

  final List<TaskField> changedFields;

  final TaskStatus statusBefore;

  final TaskStatus statusAfter;

  final int version;

  final UserRef actor;

  final UserRef createdBy;

  final DateTime updatedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'taskId': taskId,
    'changedFields': [for (final e0 in changedFields) e0.wireCode],
    'statusBefore': statusBefore.wireCode,
    'statusAfter': statusAfter.wireCode,
    'version': version,
    'actor': actor.toJson(),
    'createdBy': createdBy.toJson(),
    'updatedAt': updatedAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TaskUpdatedPayload value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TaskUpdatedPayload &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(taskId, other.taskId) &&
          contractEquals(changedFields, other.changedFields) &&
          contractEquals(statusBefore, other.statusBefore) &&
          contractEquals(statusAfter, other.statusAfter) &&
          contractEquals(version, other.version) &&
          contractEquals(actor, other.actor) &&
          contractEquals(createdBy, other.createdBy) &&
          contractEquals(updatedAt, other.updatedAt);

  @override
  int get hashCode => contractHash([
    tenantId,
    taskId,
    changedFields,
    statusBefore,
    statusAfter,
    version,
    actor,
    createdBy,
    updatedAt,
  ]);
}

/// A task was deleted.
@immutable
final class TaskDeletedPayload {
  const TaskDeletedPayload({
    required this.tenantId,
    required this.taskId,
    required this.status,
    required this.version,
    required this.actor,
    required this.deletedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TaskDeletedPayload.fromJson(Map<String, dynamic> json) {
    try {
      return TaskDeletedPayload(
        tenantId: json['tenantId'] as String,
        taskId: json['taskId'] as String,
        status: decodeEnum(json['status'], TaskStatus.tryParse, 'TaskStatus'),
        version: (json['version'] as num).toInt(),
        actor: UserRef.fromJson(json['actor'] as Map<String, dynamic>),
        deletedAt: DateTime.parse(json['deletedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TaskDeletedPayload: $error', json);
    }
  }

  final String tenantId;

  final String taskId;

  final TaskStatus status;

  final int version;

  final UserRef actor;

  final DateTime deletedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'taskId': taskId,
    'status': status.wireCode,
    'version': version,
    'actor': actor.toJson(),
    'deletedAt': deletedAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TaskDeletedPayload value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TaskDeletedPayload &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(taskId, other.taskId) &&
          contractEquals(status, other.status) &&
          contractEquals(version, other.version) &&
          contractEquals(actor, other.actor) &&
          contractEquals(deletedAt, other.deletedAt);

  @override
  int get hashCode =>
      contractHash([tenantId, taskId, status, version, actor, deletedAt]);
}

/// A task of the organization.
@immutable
final class Task {
  const Task({
    required this.id,
    required this.title,
    required this.description,
    required this.status,
    required this.version,
    required this.createdAt,
    required this.updatedAt,
    required this.createdBy,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory Task.fromJson(Map<String, dynamic> json) {
    try {
      return Task(
        id: json['id'] as String,
        title: json['title'] as String,
        description: json['description'] as String,
        status: decodeEnum(json['status'], TaskStatus.tryParse, 'TaskStatus'),
        version: (json['version'] as num).toInt(),
        createdAt: DateTime.parse(json['createdAt'] as String),
        updatedAt: DateTime.parse(json['updatedAt'] as String),
        createdBy: UserRef.fromJson(json['createdBy'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid Task: $error', json);
    }
  }

  final String id;

  final String title;

  final String description;

  final TaskStatus status;

  final int version;

  final DateTime createdAt;

  final DateTime updatedAt;

  final UserRef createdBy;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'id': id,
    'title': title,
    'description': description,
    'status': status.wireCode,
    'version': version,
    'createdAt': createdAt.toUtc().toIso8601String(),
    'updatedAt': updatedAt.toUtc().toIso8601String(),
    'createdBy': createdBy.toJson(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(Task value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Task &&
          contractEquals(id, other.id) &&
          contractEquals(title, other.title) &&
          contractEquals(description, other.description) &&
          contractEquals(status, other.status) &&
          contractEquals(version, other.version) &&
          contractEquals(createdAt, other.createdAt) &&
          contractEquals(updatedAt, other.updatedAt) &&
          contractEquals(createdBy, other.createdBy);

  @override
  int get hashCode => contractHash([
    id,
    title,
    description,
    status,
    version,
    createdAt,
    updatedAt,
    createdBy,
  ]);
}

/// Page of tenant tasks.
@immutable
final class TaskPage {
  const TaskPage({required this.items, required this.nextCursor});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TaskPage.fromJson(Map<String, dynamic> json) {
    try {
      return TaskPage(
        items: [
          for (final e0 in json['items'] as List<dynamic>)
            Task.fromJson(e0 as Map<String, dynamic>),
        ],
        nextCursor: json['nextCursor'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TaskPage: $error', json);
    }
  }

  final List<Task> items;

  final String? nextCursor;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'items': [for (final e0 in items) e0.toJson()],
    'nextCursor': nextCursor,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TaskPage value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TaskPage &&
          contractEquals(items, other.items) &&
          contractEquals(nextCursor, other.nextCursor);

  @override
  int get hashCode => contractHash([items, nextCursor]);
}

/// Listing or search of tasks, with an optional status filter.
@immutable
final class ListTasksRequest {
  const ListTasksRequest({this.status, this.q, this.limit, this.after});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ListTasksRequest.fromJson(Map<String, dynamic> json) {
    try {
      return ListTasksRequest(
        status: json['status'] == null
            ? null
            : decodeEnum(json['status'], TaskStatus.tryParse, 'TaskStatus'),
        q: json['q'] as String?,
        limit: json['limit'] == null ? null : (json['limit'] as num).toInt(),
        after: json['after'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ListTasksRequest: $error', json);
    }
  }

  final TaskStatus? status;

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
  static Map<String, dynamic> encode(ListTasksRequest value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ListTasksRequest &&
          contractEquals(status, other.status) &&
          contractEquals(q, other.q) &&
          contractEquals(limit, other.limit) &&
          contractEquals(after, other.after);

  @override
  int get hashCode => contractHash([status, q, limit, after]);
}

/// Task to query.
@immutable
final class GetTaskRequest {
  const GetTaskRequest({required this.taskId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory GetTaskRequest.fromJson(Map<String, dynamic> json) {
    try {
      return GetTaskRequest(taskId: json['taskId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid GetTaskRequest: $error', json);
    }
  }

  final String taskId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'taskId': taskId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(GetTaskRequest value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is GetTaskRequest && contractEquals(taskId, other.taskId);

  @override
  int get hashCode => contractHash([taskId]);
}

/// Task creation.
@immutable
final class CreateTaskRequest {
  const CreateTaskRequest({required this.title, this.description});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CreateTaskRequest.fromJson(Map<String, dynamic> json) {
    try {
      return CreateTaskRequest(
        title: json['title'] as String,
        description: json['description'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CreateTaskRequest: $error', json);
    }
  }

  final String title;

  final String? description;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'title': title,
    'description': ?description,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CreateTaskRequest value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CreateTaskRequest &&
          contractEquals(title, other.title) &&
          contractEquals(description, other.description);

  @override
  int get hashCode => contractHash([title, description]);
}

/// Partial changes of a task, with an optional expected version.
@immutable
final class UpdateTaskRequest {
  const UpdateTaskRequest({
    required this.taskId,
    this.title,
    this.description,
    this.status,
    this.expectedVersion,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory UpdateTaskRequest.fromJson(Map<String, dynamic> json) {
    try {
      return UpdateTaskRequest(
        taskId: json['taskId'] as String,
        title: json['title'] as String?,
        description: json['description'] as String?,
        status: json['status'] == null
            ? null
            : decodeEnum(json['status'], TaskStatus.tryParse, 'TaskStatus'),
        expectedVersion: json['expectedVersion'] == null
            ? null
            : (json['expectedVersion'] as num).toInt(),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid UpdateTaskRequest: $error', json);
    }
  }

  final String taskId;

  final String? title;

  final String? description;

  final TaskStatus? status;

  final int? expectedVersion;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'taskId': taskId,
    'title': ?title,
    'description': ?description,
    if (status case final value?) 'status': value.wireCode,
    'expectedVersion': ?expectedVersion,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(UpdateTaskRequest value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is UpdateTaskRequest &&
          contractEquals(taskId, other.taskId) &&
          contractEquals(title, other.title) &&
          contractEquals(description, other.description) &&
          contractEquals(status, other.status) &&
          contractEquals(expectedVersion, other.expectedVersion);

  @override
  int get hashCode =>
      contractHash([taskId, title, description, status, expectedVersion]);
}

/// Task to delete.
@immutable
final class DeleteTaskRequest {
  const DeleteTaskRequest({required this.taskId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeleteTaskRequest.fromJson(Map<String, dynamic> json) {
    try {
      return DeleteTaskRequest(taskId: json['taskId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid DeleteTaskRequest: $error', json);
    }
  }

  final String taskId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'taskId': taskId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeleteTaskRequest value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeleteTaskRequest && contractEquals(taskId, other.taskId);

  @override
  int get hashCode => contractHash([taskId]);
}

/// Task with the soft delete date, if any.
@immutable
final class TaskChange {
  const TaskChange({
    required this.id,
    required this.title,
    required this.description,
    required this.status,
    required this.version,
    required this.createdAt,
    required this.updatedAt,
    required this.createdBy,
    required this.deletedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TaskChange.fromJson(Map<String, dynamic> json) {
    try {
      return TaskChange(
        id: json['id'] as String,
        title: json['title'] as String,
        description: json['description'] as String,
        status: decodeEnum(json['status'], TaskStatus.tryParse, 'TaskStatus'),
        version: (json['version'] as num).toInt(),
        createdAt: DateTime.parse(json['createdAt'] as String),
        updatedAt: DateTime.parse(json['updatedAt'] as String),
        createdBy: UserRef.fromJson(json['createdBy'] as Map<String, dynamic>),
        deletedAt: json['deletedAt'] == null
            ? null
            : DateTime.parse(json['deletedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TaskChange: $error', json);
    }
  }

  final String id;

  final String title;

  final String description;

  final TaskStatus status;

  final int version;

  final DateTime createdAt;

  final DateTime updatedAt;

  final UserRef createdBy;

  final DateTime? deletedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'id': id,
    'title': title,
    'description': description,
    'status': status.wireCode,
    'version': version,
    'createdAt': createdAt.toUtc().toIso8601String(),
    'updatedAt': updatedAt.toUtc().toIso8601String(),
    'createdBy': createdBy.toJson(),
    'deletedAt': switch (deletedAt) {
      final value? => value.toUtc().toIso8601String(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TaskChange value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TaskChange &&
          contractEquals(id, other.id) &&
          contractEquals(title, other.title) &&
          contractEquals(description, other.description) &&
          contractEquals(status, other.status) &&
          contractEquals(version, other.version) &&
          contractEquals(createdAt, other.createdAt) &&
          contractEquals(updatedAt, other.updatedAt) &&
          contractEquals(createdBy, other.createdBy) &&
          contractEquals(deletedAt, other.deletedAt);

  @override
  int get hashCode => contractHash([
    id,
    title,
    description,
    status,
    version,
    createdAt,
    updatedAt,
    createdBy,
    deletedAt,
  ]);
}

/// Page of task changes.
@immutable
final class TaskChangePage {
  const TaskChangePage({required this.items, required this.nextCursor});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TaskChangePage.fromJson(Map<String, dynamic> json) {
    try {
      return TaskChangePage(
        items: [
          for (final e0 in json['items'] as List<dynamic>)
            TaskChange.fromJson(e0 as Map<String, dynamic>),
        ],
        nextCursor: json['nextCursor'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TaskChangePage: $error', json);
    }
  }

  final List<TaskChange> items;

  final String? nextCursor;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'items': [for (final e0 in items) e0.toJson()],
    'nextCursor': nextCursor,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TaskChangePage value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TaskChangePage &&
          contractEquals(items, other.items) &&
          contractEquals(nextCursor, other.nextCursor);

  @override
  int get hashCode => contractHash([items, nextCursor]);
}

/// Input to page the task changes of a tenant.
@immutable
final class ListTaskChangesInput {
  const ListTaskChangesInput({
    required this.tenantId,
    this.updatedAfter,
    this.limit,
    this.after,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ListTaskChangesInput.fromJson(Map<String, dynamic> json) {
    try {
      return ListTaskChangesInput(
        tenantId: json['tenantId'] as String,
        updatedAfter: json['updatedAfter'] == null
            ? null
            : DateTime.parse(json['updatedAfter'] as String),
        limit: json['limit'] == null ? null : (json['limit'] as num).toInt(),
        after: json['after'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ListTaskChangesInput: $error', json);
    }
  }

  final String tenantId;

  final DateTime? updatedAfter;

  final int? limit;

  final String? after;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    if (updatedAfter case final value?)
      'updatedAfter': value.toUtc().toIso8601String(),
    'limit': ?limit,
    'after': ?after,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ListTaskChangesInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ListTaskChangesInput &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(updatedAfter, other.updatedAfter) &&
          contractEquals(limit, other.limit) &&
          contractEquals(after, other.after);

  @override
  int get hashCode => contractHash([tenantId, updatedAfter, limit, after]);
}

/// User whose data is anonymized in the tasks.
@immutable
final class EraseTasksUserInput {
  const EraseTasksUserInput({required this.user});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EraseTasksUserInput.fromJson(Map<String, dynamic> json) {
    try {
      return EraseTasksUserInput(
        user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid EraseTasksUserInput: $error', json);
    }
  }

  final UserRef user;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'user': user.toJson()};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EraseTasksUserInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EraseTasksUserInput && contractEquals(user, other.user);

  @override
  int get hashCode => contractHash([user]);
}

/// Since when the user is hidden in the tasks, until the purge anonymizes it.
@immutable
final class EraseTasksUserResult {
  const EraseTasksUserResult({required this.userId, required this.erasedAt});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EraseTasksUserResult.fromJson(Map<String, dynamic> json) {
    try {
      return EraseTasksUserResult(
        userId: json['userId'] as String,
        erasedAt: DateTime.parse(json['erasedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid EraseTasksUserResult: $error', json);
    }
  }

  final String userId;

  final DateTime erasedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'userId': userId,
    'erasedAt': erasedAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EraseTasksUserResult value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EraseTasksUserResult &&
          contractEquals(userId, other.userId) &&
          contractEquals(erasedAt, other.erasedAt);

  @override
  int get hashCode => contractHash([userId, erasedAt]);
}

/// Erased user to show again in the tasks before the purge.
@immutable
final class RestoreTasksUserInput {
  const RestoreTasksUserInput({required this.user});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RestoreTasksUserInput.fromJson(Map<String, dynamic> json) {
    try {
      return RestoreTasksUserInput(
        user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid RestoreTasksUserInput: $error', json);
    }
  }

  final UserRef user;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'user': user.toJson()};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RestoreTasksUserInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RestoreTasksUserInput && contractEquals(user, other.user);

  @override
  int get hashCode => contractHash([user]);
}

/// Whether the user was still hidden in the tasks.
@immutable
final class RestoreTasksUserResult {
  const RestoreTasksUserResult({required this.userId, required this.restored});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RestoreTasksUserResult.fromJson(Map<String, dynamic> json) {
    try {
      return RestoreTasksUserResult(
        userId: json['userId'] as String,
        restored: json['restored'] as bool,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid RestoreTasksUserResult: $error', json);
    }
  }

  final String userId;

  final bool restored;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'userId': userId,
    'restored': restored,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RestoreTasksUserResult value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RestoreTasksUserResult &&
          contractEquals(userId, other.userId) &&
          contractEquals(restored, other.restored);

  @override
  int get hashCode => contractHash([userId, restored]);
}

/// An earlier question of the conversation and the answer it got.
@immutable
final class AssistantExchange {
  const AssistantExchange({required this.question, required this.answer});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AssistantExchange.fromJson(Map<String, dynamic> json) {
    try {
      return AssistantExchange(
        question: json['question'] as String,
        answer: json['answer'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AssistantExchange: $error', json);
    }
  }

  final String question;

  final String answer;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'question': question,
    'answer': answer,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AssistantExchange value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AssistantExchange &&
          contractEquals(question, other.question) &&
          contractEquals(answer, other.answer);

  @override
  int get hashCode => contractHash([question, answer]);
}

/// A question about the tasks of the active tenant, after the earlier exchanges of its conversation, oldest first.
@immutable
final class AskAssistantRequest {
  const AskAssistantRequest({required this.question, this.history});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AskAssistantRequest.fromJson(Map<String, dynamic> json) {
    try {
      return AskAssistantRequest(
        question: json['question'] as String,
        history: json['history'] == null
            ? null
            : [
                for (final e0 in json['history'] as List<dynamic>)
                  AssistantExchange.fromJson(e0 as Map<String, dynamic>),
              ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AskAssistantRequest: $error', json);
    }
  }

  final String question;

  final List<AssistantExchange>? history;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'question': question,
    if (history case final value?)
      'history': [for (final e0 in value) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AskAssistantRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AskAssistantRequest &&
          contractEquals(question, other.question) &&
          contractEquals(history, other.history);

  @override
  int get hashCode => contractHash([question, history]);
}

/// A task the assistant looked at.
@immutable
final class AssistantTaskRef {
  const AssistantTaskRef({required this.id, required this.title});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AssistantTaskRef.fromJson(Map<String, dynamic> json) {
    try {
      return AssistantTaskRef(
        id: json['id'] as String,
        title: json['title'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AssistantTaskRef: $error', json);
    }
  }

  final String id;

  final String title;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'id': id, 'title': title};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AssistantTaskRef value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AssistantTaskRef &&
          contractEquals(id, other.id) &&
          contractEquals(title, other.title);

  @override
  int get hashCode => contractHash([id, title]);
}

/// The answer of the assistant and the tasks it looked at.
@immutable
final class AssistantAnswer {
  const AssistantAnswer({required this.answer, required this.tasks});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AssistantAnswer.fromJson(Map<String, dynamic> json) {
    try {
      return AssistantAnswer(
        answer: json['answer'] as String,
        tasks: [
          for (final e0 in json['tasks'] as List<dynamic>)
            AssistantTaskRef.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AssistantAnswer: $error', json);
    }
  }

  final String answer;

  final List<AssistantTaskRef> tasks;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'answer': answer,
    'tasks': [for (final e0 in tasks) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AssistantAnswer value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AssistantAnswer &&
          contractEquals(answer, other.answer) &&
          contractEquals(tasks, other.tasks);

  @override
  int get hashCode => contractHash([answer, tasks]);
}

/// A piece of the answer's text, streamed as the model writes it.
@immutable
final class AssistantTextDelta {
  const AssistantTextDelta({required this.text});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AssistantTextDelta.fromJson(Map<String, dynamic> json) {
    try {
      return AssistantTextDelta(text: json['text'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid AssistantTextDelta: $error', json);
    }
  }

  final String text;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'text': text};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AssistantTextDelta value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AssistantTextDelta && contractEquals(text, other.text);

  @override
  int get hashCode => contractHash([text]);
}
