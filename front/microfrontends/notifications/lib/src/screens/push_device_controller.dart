import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/push_devices.dart';
import '../data/push_subscriber.dart';
import '../shared/enums/notification_enums.dart';

/// State and actions of the push section of the preferences: whether this
/// device receives push with the app closed, and turning it on.
///
/// Loading reads the key and, when the device is already subscribed, saves
/// its token again: the browser may have renewed it since the last visit.
final class PushDeviceController extends ChangeNotifier {
  /// Controller over [_devices] and [_subscriber]; call `start` once.
  PushDeviceController({required this._devices, required this._subscriber}) {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final PushDevices _devices;
  final PushSubscriber _subscriber;
  late final AsyncLoader<PushDeviceStatus> _loader =
      AsyncLoader<PushDeviceStatus>(_read);
  final ActionRunner _runner = ActionRunner(
    concurrency: ActionConcurrency.dropWhileRunning,
  );
  String? _key;
  bool _disposed = false;

  /// Push on this device: loading, loaded or failed.
  AsyncValue<PushDeviceStatus> get status => _loader.value;

  /// Whether turning push on is in progress.
  bool get busy => _runner.isRunning;

  /// Loads the status. Calling it again reloads.
  Future<void> start() => _loader.load();

  /// Asks for permission, subscribes and saves the token. Skipped while
  /// push is unavailable or another attempt runs.
  Future<ActionResult<PushDeviceStatus>> enable() async {
    final key = _key;
    if (key == null) return const ActionSkipped<PushDeviceStatus>();
    final result = await _runner.run(() async {
      final token = await _subscriber.subscribe(key);
      if (token == null) return PushDeviceStatus.denied;
      await _devices.register(token);
      return PushDeviceStatus.on;
    });
    if (!_disposed && result is ActionSucceeded<PushDeviceStatus>) {
      _loader.setData(result.value);
    }
    return result;
  }

  @override
  void dispose() {
    _disposed = true;
    _loader.dispose();
    _runner.dispose();
    super.dispose();
  }

  Future<PushDeviceStatus> _read() async {
    if (!_subscriber.supported) return PushDeviceStatus.unavailable;
    final key = await _devices.webPushKey();
    _key = key;
    if (key == null) return PushDeviceStatus.unavailable;
    final token = await _subscriber.current();
    if (token == null) return PushDeviceStatus.off;
    await _devices.register(token);
    return PushDeviceStatus.on;
  }
}
