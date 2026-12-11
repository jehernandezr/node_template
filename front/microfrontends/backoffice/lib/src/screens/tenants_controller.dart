import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/company_console_repository.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// State of the company list: the search text, the status filter, the pages
/// loaded so far and whether loading the next one failed.
final class TenantsController extends ChangeNotifier {
  /// Controller over [repository]; call `start` once.
  TenantsController(CompanyConsoleRepository repository)
    : _repository = repository {
    _loader = AsyncLoader<CompanyPage>(
      () => _repository.companies(query: _query, status: _status),
    );
    _loader.addListener(notifyListeners);
  }

  final CompanyConsoleRepository _repository;
  late final AsyncLoader<CompanyPage> _loader;

  String _query = '';
  TenantStatus? _status;
  int _generation = 0;
  bool _loadingMore = false;
  bool _loadMoreFailed = false;
  bool _disposed = false;

  /// Text typed in the search field.
  String get query => _query;

  /// Selected status, or null for all.
  TenantStatus? get status => _status;

  /// The companies of every page loaded so far, as one page whose cursor is
  /// the one of the last page.
  AsyncValue<CompanyPage> get companies => _loader.value;

  /// Whether the next page is being loaded.
  bool get loadingMore => _loadingMore;

  /// Whether the last attempt to load the next page failed.
  bool get loadMoreFailed => _loadMoreFailed;

  /// Loads the first page with the current search and filter; also the retry.
  Future<void> start() {
    _generation++;
    _loadingMore = false;
    _loadMoreFailed = false;
    return _loader.load();
  }

  /// Sets the search text and reloads from the first page.
  Future<void> search(String query) {
    _query = query;
    return start();
  }

  /// Sets the status filter and reloads from the first page.
  Future<void> filterByStatus(TenantStatus? status) {
    _status = status;
    return start();
  }

  /// Appends the next page to the loaded ones. Does nothing on the last page
  /// or while a page is loading; a search or filter started meanwhile drops
  /// its answer.
  Future<void> loadMore() async {
    final current = _loader.value.valueOrNull;
    final cursor = current?.nextCursor;
    if (current == null || cursor == null || _loadingMore) return;
    final generation = _generation;
    _loadingMore = true;
    _loadMoreFailed = false;
    notifyListeners();
    final next = await AsyncValue.guard(
      () =>
          _repository.companies(query: _query, status: _status, after: cursor),
    );
    if (_disposed || generation != _generation) return;
    _loadingMore = false;
    switch (next) {
      case AsyncData<CompanyPage>(value: final page):
        _loader.setData(
          CompanyPage(
            items: [...current.items, ...page.items],
            nextCursor: page.nextCursor,
            partial: current.partial || page.partial,
          ),
        );
      case AsyncError<CompanyPage>() || AsyncLoading<CompanyPage>():
        _loadMoreFailed = true;
        notifyListeners();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _loader.dispose();
    super.dispose();
  }
}
