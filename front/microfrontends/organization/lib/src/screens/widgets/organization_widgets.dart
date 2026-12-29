import 'package:contracts/contracts.dart' show GroupSummary;
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import '../../l10n/generated/organization_localizations.dart';

/// What a [MembershipDialog] pops: the typed email, empty when it asks for
/// none, and the chosen groups.
typedef Membership = ({String email, List<String> groupIds});

/// Dialog that picks the groups of a member and, for an invitation, the
/// email. Pops a [Membership], or null on cancel.
class MembershipDialog extends StatefulWidget {
  /// Dialog titled [title] over [groups], with [selected] ticked; with
  /// [askEmail] it also asks for the email.
  const MembershipDialog({
    super.key,
    required this.title,
    required this.submitLabel,
    required this.groups,
    this.selected = const [],
    this.askEmail = false,
  });

  /// Title of the dialog.
  final String title;

  /// Label of the button that pops the choice.
  final String submitLabel;

  /// Every group of the organization.
  final List<GroupSummary> groups;

  /// Groups ticked when the dialog opens.
  final List<String> selected;

  /// Whether the dialog also asks for an email.
  final bool askEmail;

  @override
  State<MembershipDialog> createState() => _MembershipDialogState();
}

class _MembershipDialogState extends State<MembershipDialog> {
  final TextEditingController _email = TextEditingController();
  late final Set<String> _selected = {...widget.selected};

  bool get _valid => !widget.askEmail || _email.text.trim().isNotEmpty;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = OrganizationLocalizations.of(context);
    return AlertDialog(
      title: Text(widget.title),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (widget.askEmail) ...[
              TextField(
                key: const Key('membership-email'),
                controller: _email,
                autofocus: true,
                keyboardType: TextInputType.emailAddress,
                decoration: InputDecoration(labelText: l10n.emailLabel),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: AppSpacing.md),
            ],
            Text(
              l10n.groupsLabel,
              style: Theme.of(context).textTheme.titleSmall,
            ),
            for (final group in widget.groups)
              CheckboxListTile(
                key: ValueKey(group.id),
                contentPadding: EdgeInsets.zero,
                title: Text(group.name),
                value: _selected.contains(group.id),
                onChanged: (checked) => setState(
                  () => checked == true
                      ? _selected.add(group.id)
                      : _selected.remove(group.id),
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
              ? () => Navigator.of(context).pop<Membership>((
                  email: _email.text.trim(),
                  groupIds: [
                    for (final group in widget.groups)
                      if (_selected.contains(group.id)) group.id,
                  ],
                ))
              : null,
        ),
      ],
    );
  }
}
