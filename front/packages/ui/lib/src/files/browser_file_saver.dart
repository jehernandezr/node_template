import 'dart:js_interop';

import 'package:web/web.dart' as web;

import 'file_saver.dart';

/// [FileSaver] in the browser: a file downloads with its own name and a link
/// opens in a new tab.
final class PlatformFileSaver implements FileSaver {
  /// Saver of the browser.
  const PlatformFileSaver();

  @override
  Future<SaveOutcome> saveText({
    required String fileName,
    required String contentType,
    required String content,
  }) async {
    final blob = web.Blob(
      [content.toJS].toJS,
      web.BlobPropertyBag(type: contentType),
    );
    final url = web.URL.createObjectURL(blob);
    try {
      (web.HTMLAnchorElement()
            ..href = url
            ..download = fileName)
          .click();
    } finally {
      web.URL.revokeObjectURL(url);
    }
    return SaveOutcome.downloaded;
  }

  @override
  Future<SaveOutcome> openLink(Uri link) async {
    web.window.open('$link', '_blank', 'noopener');
    return SaveOutcome.downloaded;
  }
}
