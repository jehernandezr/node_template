import 'package:flutter/services.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import '../../l10n/generated/webhooks_localizations.dart';

/// Shows a new signing secret once, with a button that copies it. The API
/// never returns it again.
class SecretDialog extends StatelessWidget {
  /// Dialog that shows [secret].
  const SecretDialog({super.key, required this.secret});

  /// The signing secret.
  final String secret;

  @override
  Widget build(BuildContext context) {
    final l10n = WebhooksLocalizations.of(context);
    return AlertDialog(
      title: Text(l10n.secretTitle),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(l10n.secretMessage),
          const SizedBox(height: AppSpacing.md),
          SelectableText(
            secret,
            key: const Key('webhook-secret'),
            style: const TextStyle(fontFamily: 'monospace'),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () async {
            await Clipboard.setData(ClipboardData(text: secret));
            if (!context.mounted) return;
            ScaffoldMessenger.maybeOf(context)
                ?.showSnackBar(SnackBar(content: Text(l10n.secretCopied)));
          },
          child: Text(l10n.copySecret),
        ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(AppLocalizations.of(context).close),
        ),
      ],
    );
  }
}
