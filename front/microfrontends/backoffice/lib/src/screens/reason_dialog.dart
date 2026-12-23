import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import '../l10n/generated/backoffice_localizations.dart';

/// Asks for the reason of an operator action, which the API records in the
/// audit log, or for another short text an action needs. Pops with the
/// trimmed text, or with null when the operator cancels.
class ReasonDialog extends StatefulWidget {
  /// Dialog titled [title], the name of the action the text is given for,
  /// with [help] and [label] in place of those of a reason when given.
  const ReasonDialog({super.key, required this.title, this.help, this.label});

  /// Name of the action.
  final String title;

  /// Text above the field, the reason help when null.
  final String? help;

  /// Label of the field, the reason label when null.
  final String? label;

  @override
  State<ReasonDialog> createState() => _ReasonDialogState();
}

class _ReasonDialogState extends State<ReasonDialog> {
  final TextEditingController _controller = TextEditingController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final shared = AppLocalizations.of(context);
    final reason = _controller.text.trim();
    return AlertDialog(
      title: Text(widget.title),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(widget.help ?? l10n.reasonHelp),
          const SizedBox(height: AppSpacing.md),
          TextField(
            key: const Key('reason-field'),
            controller: _controller,
            autofocus: true,
            minLines: 2,
            maxLines: 4,
            textInputAction: TextInputAction.newline,
            decoration: InputDecoration(
              labelText: widget.label ?? l10n.reasonLabel,
            ),
            onChanged: (_) => setState(() {}),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(shared.actionCancel),
        ),
        FilledButton(
          key: const Key('reason-confirm'),
          onPressed: reason.isEmpty
              ? null
              : () => Navigator.of(context).pop(reason),
          child: Text(shared.confirm),
        ),
      ],
    );
  }
}
