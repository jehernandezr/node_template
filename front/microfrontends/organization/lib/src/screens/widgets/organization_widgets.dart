import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../../l10n/generated/organization_localizations.dart';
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

  /// Every permission as a choice, keyed by its wire code.
  static final List<PickOption> permissionOptions = [
    for (final permission in Permission.values)
      (id: permission.wireCode, label: permission.wireCode),
  ];

  /// The permissions whose wire codes are in [ids].
  static List<Permission> permissionsOf(List<String> ids) => [
    for (final permission in Permission.values)
      if (ids.contains(permission.wireCode)) permission,
  ];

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

/// One icon action of an [ItemCard]: its tooltip, icon and handler.
typedef ItemAction = (String label, IconData icon, VoidCallback onPressed);

/// Dialogs and feedback shared by the organization screens.
extension OrganizationDialogs on BuildContext {
  /// Asks for a name titled [title], starting at [initial]; null on cancel.
  Future<String?> askName(String title, String initial) async {
    final values = await showLocalizedDialog<List<String>>(
      builder: (dialogContext) => FieldsDialog(
        title: title,
        submitLabel: title,
        fields: [
          DialogField(
            key: 'item-name',
            label: OrganizationLocalizations.of(this).nameLabel,
            initialValue: initial,
          ),
        ],
      ),
    );
    return values?.single;
  }

  /// Whether the user confirms [message] titled [title].
  Future<bool> confirm(String title, String message) async =>
      await showLocalizedDialog<List<String>>(
        builder: (dialogContext) =>
            FieldsDialog(title: title, message: message, submitLabel: title),
      ) !=
      null;

  /// Waits for [action] and shows its outcome, [success] when it worked.
  Future<void> report(Future<ActionResult<void>> action, String success) async {
    final result = await action;
    if (mounted) showActionResult(this, result, success: success);
  }
}

/// Lines shared by the organization screens.
extension OrganizationTexts on OrganizationLocalizations {
  /// The group [names] as one line, or that there are none.
  String groupsOf(List<String> names) =>
      names.isEmpty ? noGroups : groupsLine(names.join(', '));

  /// The role [names] as one line, or that there are none.
  String rolesOf(List<String> names) =>
      names.isEmpty ? noRoles : rolesLine(names.join(', '));

  /// The rule set [names] as one line, or that there are none.
  String ruleSetsOf(List<String> names) =>
      names.isEmpty ? noRuleSets : ruleSetsLine(names.join(', '));
}

/// Heading of a list section with an optional action button.
class SectionHeader extends StatelessWidget {
  /// Heading [title] with [actionLabel] calling [onAction], hidden when null.
  const SectionHeader({
    super.key,
    required this.title,
    required this.actionLabel,
    required this.onAction,
  });

  /// Text of the heading.
  final String title;

  /// Label of the action button.
  final String actionLabel;

  /// Handler of the action; null hides the button.
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.spaceBetween,
    crossAxisAlignment: WrapCrossAlignment.center,
    spacing: AppSpacing.sm,
    runSpacing: AppSpacing.sm,
    children: [
      Text(title, style: Theme.of(context).textTheme.titleMedium),
      if (onAction case final action?)
        AppButton(
          label: actionLabel,
          variant: AppButtonVariant.secondary,
          onPressed: action,
        ),
    ],
  );
}

/// Card of one item: its title, detail lines and icon actions.
class ItemCard extends StatelessWidget {
  /// Card titled [title] with [lines] below and [actions] at the end.
  const ItemCard({
    super.key,
    required this.title,
    required this.lines,
    required this.actions,
    this.indent = 0,
  });

  /// Title of the item.
  final String title;

  /// Detail lines below the title.
  final List<String> lines;

  /// Icon actions, in order.
  final List<ItemAction> actions;

  /// Start inset, to nest a card under another.
  final double indent;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: EdgeInsetsDirectional.only(top: AppSpacing.sm, start: indent),
      child: AppCard(
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: theme.textTheme.titleMedium),
                  for (final line in lines)
                    Padding(
                      padding: const EdgeInsetsDirectional.only(
                        top: AppSpacing.xs,
                      ),
                      child: Text(line, style: theme.textTheme.bodySmall),
                    ),
                ],
              ),
            ),
            for (final (label, icon, onPressed) in actions)
              IconButton(
                tooltip: label,
                icon: Icon(icon),
                onPressed: onPressed,
              ),
          ],
        ),
      ),
    );
  }
}
