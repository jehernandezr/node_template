import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';

/// Asks to confirm an action that cannot be undone. Pops with true when the
/// user confirms, and with null when they cancel.
class ConfirmDialog extends StatelessWidget {
  /// Dialog titled [title] that explains the effect in [message], with
  /// [confirmLabel] on the button that confirms.
  const ConfirmDialog({
    super.key,
    required this.title,
    required this.message,
    required this.confirmLabel,
  });

  /// Question of the dialog.
  final String title;

  /// Effect of the action.
  final String message;

  /// Text of the button that confirms.
  final String confirmLabel;

  @override
  Widget build(BuildContext context) {
    final shared = AppLocalizations.of(context);
    return AlertDialog(
      title: Text(title),
      content: Text(message),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(shared.actionCancel),
        ),
        FilledButton(
          key: const Key('confirm-action'),
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(confirmLabel),
        ),
      ],
    );
  }
}
