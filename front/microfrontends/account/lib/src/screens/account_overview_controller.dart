import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/account_repository.dart';
import '../shared/types/account_types.dart';

/// State of the account overview: the profile.
final class AccountOverviewController extends ChangeNotifier {
  /// Controller over [repository]; call `start` once.
  AccountOverviewController(AccountRepository repository)
    : _loader = AsyncLoader(repository.loadProfile) {
    _loader.addListener(notifyListeners);
  }

  final AsyncLoader<AccountProfile> _loader;

  /// The profile: loading, loaded or failed.
  AsyncValue<AccountProfile> get profile => _loader.value;

  /// Loads the profile.
  Future<void> start() => _loader.load();

  @override
  void dispose() {
    _loader.dispose();
    super.dispose();
  }
}
