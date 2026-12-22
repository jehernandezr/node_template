import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import '../l10n/generated/backoffice_localizations.dart';
import '../shared/types/backoffice_types.dart';

/// Asks for the rule of a feature flag and the reason of the change. Pops with
/// the rule and the trimmed reason, or with null when the operator cancels.
/// Editing keeps the flag name; a new rule asks for it.
class FlagRuleDialog extends StatefulWidget {
  /// Dialog that edits [initial], or creates a rule when it is null.
  const FlagRuleDialog({super.key, this.initial});

  /// The rule to edit.
  final FlagRuleView? initial;

  @override
  State<FlagRuleDialog> createState() => _FlagRuleDialogState();
}

class _FlagRuleDialogState extends State<FlagRuleDialog> {
  late final TextEditingController _flag = TextEditingController(
    text: widget.initial?.flag ?? '',
  );
  late final TextEditingController _rollout = TextEditingController(
    text: '${widget.initial?.rolloutPercent ?? 0}',
  );
  late final TextEditingController _variant = TextEditingController(
    text: widget.initial?.variant ?? '',
  );
  late final TextEditingController _tenants = _list(widget.initial?.tenants);
  late final TextEditingController _users = _list(widget.initial?.users);
  late final TextEditingController _plans = _list(widget.initial?.plans);
  late final TextEditingController _groups = _list(widget.initial?.groups);
  final TextEditingController _reason = TextEditingController();
  late bool _enabled = widget.initial?.enabled ?? true;

  static TextEditingController _list(List<String>? values) =>
      TextEditingController(text: (values ?? const []).join(', '));

  static List<String> _split(TextEditingController controller) => [
    for (final part in controller.text.split(','))
      if (part.trim().isNotEmpty) part.trim(),
  ];

  int? get _percent {
    final value = int.tryParse(_rollout.text.trim());
    return value == null || value < 0 || value > 100 ? null : value;
  }

  bool get _valid =>
      _flag.text.trim().isNotEmpty &&
      _percent != null &&
      _reason.text.trim().isNotEmpty;

  @override
  void dispose() {
    for (final controller in [
      _flag,
      _rollout,
      _variant,
      _tenants,
      _users,
      _plans,
      _groups,
      _reason,
    ]) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final shared = AppLocalizations.of(context);
    final editing = widget.initial != null;
    return AlertDialog(
      title: Text(editing ? l10n.flagsEdit : l10n.flagsNew),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _field(
              'name',
              _flag,
              l10n.flagsFieldName,
              enabled: !editing,
              autofocus: !editing,
            ),
            SwitchListTile(
              key: const Key('flag-field-enabled'),
              contentPadding: EdgeInsets.zero,
              title: Text(l10n.flagsFieldEnabled),
              value: _enabled,
              onChanged: (value) => setState(() => _enabled = value),
            ),
            _field(
              'rollout',
              _rollout,
              l10n.flagsFieldRollout,
              keyboardType: TextInputType.number,
              errorText: _percent == null ? l10n.flagsFieldRolloutError : null,
            ),
            _field('variant', _variant, l10n.flagsFieldVariant),
            _field('tenants', _tenants, l10n.flagsFieldTenants),
            _field('users', _users, l10n.flagsFieldUsers),
            _field('plans', _plans, l10n.flagsFieldPlans),
            _field('groups', _groups, l10n.flagsFieldGroups),
            const SizedBox(height: AppSpacing.sm),
            Text(l10n.reasonHelp),
            _field('reason', _reason, l10n.reasonLabel),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(shared.actionCancel),
        ),
        FilledButton(
          key: const Key('flag-save'),
          onPressed: _valid ? _save : null,
          child: Text(shared.confirm),
        ),
      ],
    );
  }

  Widget _field(
    String name,
    TextEditingController controller,
    String label, {
    bool enabled = true,
    bool autofocus = false,
    TextInputType? keyboardType,
    String? errorText,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: AppSpacing.sm),
    child: TextField(
      key: Key('flag-field-$name'),
      controller: controller,
      enabled: enabled,
      autofocus: autofocus,
      keyboardType: keyboardType,
      decoration: InputDecoration(labelText: label, errorText: errorText),
      onChanged: (_) => setState(() {}),
    ),
  );

  void _save() {
    final variant = _variant.text.trim();
    Navigator.of(context).pop((
      FlagRuleView(
        flag: _flag.text.trim(),
        enabled: _enabled,
        rolloutPercent: _percent ?? 0,
        tenants: _split(_tenants),
        users: _split(_users),
        plans: _split(_plans),
        groups: _split(_groups),
        variant: variant.isEmpty ? null : variant,
      ),
      _reason.text.trim(),
    ));
  }
}
