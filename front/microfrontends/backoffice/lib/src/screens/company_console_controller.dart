import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/company_console_repository.dart';
import '../shared/types/backoffice_types.dart';

/// State of the company console of one tenant.
final class CompanyConsoleController extends ChangeNotifier {
  /// Controller of the console of [tenantId] over [repository].
  CompanyConsoleController(
    CompanyConsoleRepository repository, {
    required String tenantId,
  }) {
    _loader = AsyncLoader<CompanyConsole>(() => repository.console(tenantId));
    _loader.addListener(notifyListeners);
  }

  late final AsyncLoader<CompanyConsole> _loader;

  /// The console with the panels the operator's role can see.
  AsyncValue<CompanyConsole> get console => _loader.value;

  /// Loads the console; also the retry.
  Future<void> start() => _loader.load();

  @override
  void dispose() {
    _loader.dispose();
    super.dispose();
  }
}
