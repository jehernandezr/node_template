import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/account_repository.dart';
import '../shared/types/account_types.dart';

/// State and actions of the agreements screen.
final class AgreementsController extends ChangeNotifier {
  /// Controller over [repository] that hands stored files to [saver]; call
  /// `start` once.
  AgreementsController(AccountRepository repository, {required this._saver})
    : _repository = repository,
      _loader = AsyncLoader(() => _fetch(repository)),
      _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final AccountRepository _repository;
  final FileSaver _saver;
  final AsyncLoader<AgreementsOverview> _loader;
  final ActionRunner _runner;

  /// Pending and accepted agreements: loading, loaded or failed.
  AsyncValue<AgreementsOverview> get agreements => _loader.value;

  /// Whether an acceptance, a code request or a withdrawal is running.
  bool get isBusy => _runner.isRunning;

  /// Loads both lists.
  Future<void> start() => _loader.load();

  /// Emails the user the code to accept [agreement] and returns its id.
  Future<ActionResult<String>> sendCode(Agreement agreement) =>
      _runner.run(() => _repository.sendAgreementCode(agreement));

  /// Accepts [agreement], with the emailed [code] when its method asks for
  /// one, and reloads both lists.
  Future<ActionResult<void>> accept(
    Agreement agreement, {
    AgreementCode? code,
  }) => _changed(() => _repository.acceptAgreement(agreement, code: code));

  /// Withdraws the consent of [acceptance] and reloads both lists.
  Future<ActionResult<void>> withdraw(AgreementAcceptance acceptance) =>
      _changed(() => _repository.withdrawAgreement(acceptance));

  /// Hands the download link of the stored file [fileId], an agreement
  /// document or an evidence PDF, to the saver.
  Future<ActionResult<SaveOutcome>> openFile(String fileId) => _runner.run(
    () async => _saver.openLink(await _repository.fileLink(fileId)),
  );

  Future<ActionResult<void>> _changed(Future<void> Function() action) async {
    final result = await _runner.run(action);
    if (result is ActionSucceeded<void>) {
      unawaited(_loader.load(keepCurrent: true));
    }
    return result;
  }

  /// Future.wait rethrows the original exception, which the loader turns into an error state; a record `.wait` would wrap it in an Error.
  static Future<AgreementsOverview> _fetch(AccountRepository repository) async {
    final pending = repository.listPendingAgreements();
    final accepted = repository.listAcceptedAgreements();
    await Future.wait<Object>([pending, accepted]);
    return AgreementsOverview(pending: await pending, accepted: await accepted);
  }

  @override
  void dispose() {
    _loader.dispose();
    _runner.dispose();
    super.dispose();
  }
}
