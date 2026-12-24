import 'package:contracts/contracts.dart' show WebhookEventType, WebhooksLimits;
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import '../../l10n/generated/webhooks_localizations.dart';
import '../../l10n/webhooks_labels.dart';
import '../../shared/types/endpoint_draft.dart';

/// Form of a new endpoint: the HTTPS address, the events and a description.
/// Pops with the [EndpointDraft], or with null when the user cancels.
///
/// It only checks the form of the address; the API refuses one that does not
/// point to the public internet.
class EndpointFormDialog extends StatefulWidget {
  /// Empty form.
  const EndpointFormDialog({super.key});

  @override
  State<EndpointFormDialog> createState() => _EndpointFormDialogState();
}

class _EndpointFormDialogState extends State<EndpointFormDialog> {
  final TextEditingController _url = TextEditingController();
  final TextEditingController _description = TextEditingController();
  final Set<WebhookEventType> _events = {};
  bool _submitted = false;

  @override
  void dispose() {
    _url.dispose();
    _description.dispose();
    super.dispose();
  }

  bool get _urlValid {
    final url = Uri.tryParse(_url.text.trim());
    return url != null && url.scheme == 'https' && url.host.isNotEmpty;
  }

  void _submit() {
    setState(() => _submitted = true);
    if (!_urlValid || _events.isEmpty) return;
    Navigator.of(context).pop(
      EndpointDraft(
        url: _url.text.trim(),
        eventTypes: Set.of(_events),
        description: _description.text.trim(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = WebhooksLocalizations.of(context);
    final shared = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return AlertDialog(
      title: Text(l10n.formTitle),
      scrollable: true,
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          TextField(
            key: const Key('endpoint-url'),
            controller: _url,
            autofocus: true,
            keyboardType: TextInputType.url,
            maxLength: WebhooksLimits.urlMax,
            decoration: InputDecoration(
              labelText: l10n.urlLabel,
              counterText: '',
              errorText: _submitted && !_urlValid ? l10n.urlInvalid : null,
            ),
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: AppSpacing.sm),
          TextField(
            key: const Key('endpoint-description'),
            controller: _description,
            maxLength: WebhooksLimits.descriptionMax,
            decoration: InputDecoration(
              labelText: l10n.descriptionLabel,
              counterText: '',
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          Text(l10n.eventsLabel, style: theme.textTheme.titleSmall),
          for (final type in WebhookEventType.values)
            CheckboxListTile(
              key: ValueKey(type),
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: Text(l10n.eventLabel(type)),
              value: _events.contains(type),
              onChanged: (checked) => setState(
                () =>
                    checked == true ? _events.add(type) : _events.remove(type),
              ),
            ),
          if (_submitted && _events.isEmpty)
            Text(
              l10n.eventsRequired,
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.error,
              ),
            ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(shared.actionCancel),
        ),
        FilledButton(
          key: const Key('endpoint-register'),
          onPressed: _submit,
          child: Text(l10n.register),
        ),
      ],
    );
  }
}
