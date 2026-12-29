import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import '../../shared/types/organization_types.dart';

/// Dialog that ticks some of [options] and, with a [textLabel], asks for a
/// text such as an email or a name. Pops a [Picked], or null on cancel.
class PickDialog extends StatefulWidget {
  /// Dialog titled [title] over [options], with [selected] ticked.
  const PickDialog({
    super.key,
    required this.title,
    required this.submitLabel,
    required this.optionsLabel,
    required this.options,
    this.selected = const [],
    this.textLabel,
    this.textKey = 'pick-text',
    this.initialText = '',
    this.keyboardType,
  });

  /// Title of the dialog.
  final String title;

  /// Label of the button that pops the choice.
  final String submitLabel;

  /// Heading above the options.
  final String optionsLabel;

  /// Every option.
  final List<PickOption> options;

  /// Ids ticked when the dialog opens.
  final List<String> selected;

  /// Label of the text field; without one the dialog asks for no text.
  final String? textLabel;

  /// Key of the text field.
  final String textKey;

  /// Text the field starts with.
  final String initialText;

  /// Keyboard of the text field, the platform default when null.
  final TextInputType? keyboardType;

  @override
  State<PickDialog> createState() => _PickDialogState();
}

class _PickDialogState extends State<PickDialog> {
  late final TextEditingController _text = TextEditingController(
    text: widget.initialText,
  );
  late final Set<String> _selected = {...widget.selected};

  bool get _valid => widget.textLabel == null || _text.text.trim().isNotEmpty;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final textLabel = widget.textLabel;
    return AlertDialog(
      title: Text(widget.title),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (textLabel != null) ...[
              TextField(
                key: Key(widget.textKey),
                controller: _text,
                autofocus: true,
                keyboardType: widget.keyboardType,
                decoration: InputDecoration(labelText: textLabel),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: AppSpacing.md),
            ],
            Text(
              widget.optionsLabel,
              style: Theme.of(context).textTheme.titleSmall,
            ),
            for (final option in widget.options)
              CheckboxListTile(
                key: ValueKey(option.id),
                contentPadding: EdgeInsets.zero,
                title: Text(option.label),
                value: _selected.contains(option.id),
                onChanged: (checked) => setState(
                  () => checked == true
                      ? _selected.add(option.id)
                      : _selected.remove(option.id),
                ),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(AppLocalizations.of(context).actionCancel),
        ),
        AppButton(
          label: widget.submitLabel,
          onPressed: _valid
              ? () => Navigator.of(context).pop<Picked>((
                  text: _text.text.trim(),
                  ids: [
                    for (final option in widget.options)
                      if (_selected.contains(option.id)) option.id,
                  ],
                ))
              : null,
        ),
      ],
    );
  }
}
