/// Where a saved file or opened link ended up.
enum SaveOutcome {
  /// The browser downloaded the file or opened the link.
  downloaded,

  /// The platform has no files to save into: the content or the link went to
  /// the clipboard.
  copied,
}

/// Puts a file or a link where the user can take it. `PlatformFileSaver` is
/// the adapter of the platform the app runs on.
abstract interface class FileSaver {
  /// Saves [content] as a file named [fileName] of [contentType].
  Future<SaveOutcome> saveText({
    required String fileName,
    required String contentType,
    required String content,
  });

  /// Hands over the download [link] of a stored file.
  Future<SaveOutcome> openLink(Uri link);
}
