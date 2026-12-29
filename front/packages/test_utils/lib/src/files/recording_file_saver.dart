import 'package:ui/ui.dart';

/// [FileSaver] that keeps every file name and link it gets and answers
/// [outcome].
final class RecordingFileSaver implements FileSaver {
  /// Saver that answers [outcome] to every call.
  RecordingFileSaver({this.outcome = SaveOutcome.downloaded});

  /// What every call answers.
  final SaveOutcome outcome;

  /// Names of the saved files, in order.
  final List<String> savedFiles = [];

  /// Links handed over, in order.
  final List<Uri> openedLinks = [];

  @override
  Future<SaveOutcome> saveText({
    required String fileName,
    required String contentType,
    required String content,
  }) async {
    savedFiles.add(fileName);
    return outcome;
  }

  @override
  Future<SaveOutcome> openLink(Uri link) async {
    openedLinks.add(link);
    return outcome;
  }
}
