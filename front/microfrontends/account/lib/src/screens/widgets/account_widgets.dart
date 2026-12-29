import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import '../../shared/constants/account_constants.dart';

/// Row inside an [AppCard]: title, optional detail, badge and action.
class AccountRowCard extends StatelessWidget {
  /// Row of the account with [title], an optional [subtitle], badge and trailing widget.
  const AccountRowCard({
    super.key,
    required this.title,
    this.subtitle,
    this.details = const [],
    this.badge,
    this.trailing,
    this.onTap,
  });

  /// Main text of the row.
  final String title;

  /// Secondary text, if any.
  final String? subtitle;

  /// Secondary pieces joined with the localized separator in one line, shown
  /// under [subtitle].
  final List<String> details;

  /// Badge after the title, if any.
  final Widget? badge;

  /// Widget at the end of the row, if any.
  final Widget? trailing;

  /// Called when the row is tapped, if it is tappable.
  final VoidCallback? onTap;

  /// A trailing action next to the text only fits on wide cards; on narrow ones it goes below so neither gets squeezed.
  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = theme.textTheme.bodySmall?.copyWith(
      color: theme.colorScheme.onSurfaceVariant,
    );
    final detail = subtitle;
    final badgeWidget = badge;
    final trailingWidget = trailing;
    final text = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Wrap(
          spacing: AppSpacing.sm,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(title, style: theme.textTheme.titleMedium),
            ?badgeWidget,
          ],
        ),
        if (detail != null) ...[
          const SizedBox(height: AppSpacing.xs),
          Text(detail, style: muted),
        ],
        if (details.isNotEmpty) ...[
          const SizedBox(height: AppSpacing.xs),
          MetaLine(parts: details, style: muted),
        ],
      ],
    );
    return AppCard(
      onTap: onTap,
      child: LayoutBuilder(
        builder: (context, constraints) {
          if (trailingWidget == null) return text;
          if (constraints.maxWidth < accountCompactRowWidth) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                text,
                const SizedBox(height: AppSpacing.sm),
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: trailingWidget,
                ),
              ],
            );
          }
          return Row(
            children: [
              Expanded(child: text),
              const SizedBox(width: AppSpacing.md),
              trailingWidget,
            ],
          );
        },
      ),
    );
  }
}

/// Small text badge, such as the current session or the verifier device.
class StatusBadge extends StatelessWidget {
  /// Small badge with [label].
  const StatusBadge({super.key, required this.label});

  /// Text of the badge.
  final String label;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return Chip(
      label: Text(
        label,
        style: theme.textTheme.labelSmall?.copyWith(
          color: scheme.onSecondaryContainer,
        ),
      ),
      backgroundColor: scheme.secondaryContainer,
      side: BorderSide.none,
      visualDensity: VisualDensity.compact,
      padding: EdgeInsets.zero,
    );
  }
}

/// One text field of a [FieldsDialog].
final class DialogField {
  /// Field labelled [label], found in tests by [key].
  const DialogField({
    required this.key,
    required this.label,
    this.initialValue = '',
    this.obscure = false,
    this.keyboardType,
    this.isValid = _filled,
  });

  /// Key of the text field.
  final String key;

  /// Label of the text field.
  final String label;

  /// Text the field starts with.
  final String initialValue;

  /// Whether the text is hidden, as for a password. Hidden text is not trimmed.
  final bool obscure;

  /// Keyboard of the field, the platform default when null.
  final TextInputType? keyboardType;

  /// Whether the value may be submitted; by default any non-empty value.
  final bool Function(String value) isValid;

  static bool _filled(String value) => value.isNotEmpty;
}

/// Dialog with text [fields] that pops their values, in order, when every one
/// is valid, or null on cancel. Without fields it is a confirmation that pops
/// an empty list.
class FieldsDialog extends StatefulWidget {
  /// Dialog titled [title] with [fields] and a [submitLabel] button.
  const FieldsDialog({
    super.key,
    required this.title,
    required this.submitLabel,
    this.fields = const [],
    this.message,
  });

  /// Title of the dialog.
  final String title;

  /// Text above the fields, if any; it can be selected and copied.
  final String? message;

  /// The fields, in the order of the popped values.
  final List<DialogField> fields;

  /// Label of the button that pops the values.
  final String submitLabel;

  @override
  State<FieldsDialog> createState() => _FieldsDialogState();
}

class _FieldsDialogState extends State<FieldsDialog> {
  late final List<TextEditingController> _controllers = [
    for (final field in widget.fields)
      TextEditingController(text: field.initialValue),
  ];

  List<String> get _values => [
    for (final (index, field) in widget.fields.indexed)
      field.obscure
          ? _controllers[index].text
          : _controllers[index].text.trim(),
  ];

  bool get _valid {
    final values = _values;
    return widget.fields.indexed.every(
      (entry) => entry.$2.isValid(values[entry.$1]),
    );
  }

  @override
  void dispose() {
    for (final controller in _controllers) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final message = widget.message;
    return AlertDialog(
      title: Text(widget.title),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (message != null) ...[
            SelectableText(message),
            const SizedBox(height: AppSpacing.md),
          ],
          for (final (index, field) in widget.fields.indexed)
            Padding(
              padding: EdgeInsetsDirectional.only(
                top: index == 0 ? 0 : AppSpacing.sm,
              ),
              child: TextField(
                key: Key(field.key),
                controller: _controllers[index],
                autofocus: index == 0,
                obscureText: field.obscure,
                keyboardType: field.keyboardType,
                decoration: InputDecoration(labelText: field.label),
                onChanged: (_) => setState(() {}),
              ),
            ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(AppLocalizations.of(context).actionCancel),
        ),
        AppButton(
          label: widget.submitLabel,
          onPressed: _valid ? () => Navigator.of(context).pop(_values) : null,
        ),
      ],
    );
  }
}
