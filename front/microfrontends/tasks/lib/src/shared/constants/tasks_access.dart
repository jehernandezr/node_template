import 'package:shell_core/shell_core.dart';

/// Access to the tasks microfrontend and its screens.
abstract final class TasksAccess {
  /// Rule to see the tasks microfrontend and its list and detail screens.
  static final AccessRule read = AccessRule.permissions([Permission.tasksRead]);

  /// Rule to create, edit and delete tasks. Guards the `new` and `edit`
  /// routes and every button that writes.
  static final AccessRule write = AccessRule.permissions([
    Permission.tasksWrite,
  ]);
}
