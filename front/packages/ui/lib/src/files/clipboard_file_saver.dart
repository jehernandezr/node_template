import 'package:flutter/services.dart';

import 'file_saver.dart';

/// [FileSaver] outside the browser: the app has no folder of its own to save
/// into, so the content or the link goes to the clipboard.
final class PlatformFileSaver implements FileSaver {
  /// Saver that copies to the clipboard.
  const PlatformFileSaver();

  @override
  Future<SaveOutcome> saveText({
    required String fileName,
    required String contentType,
    required String content,
  }) async {
    await Clipboard.setData(ClipboardData(text: content));
    return SaveOutcome.copied;
  }

  @override
  Future<SaveOutcome> openLink(Uri link) async {
    await Clipboard.setData(ClipboardData(text: '$link'));
    return SaveOutcome.copied;
  }
}
