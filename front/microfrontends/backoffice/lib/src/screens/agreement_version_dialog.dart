import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import '../data/agreements_repository.dart';
import '../l10n/generated/backoffice_localizations.dart';
import '../shared/types/backoffice_types.dart';

/// Asks for a version to publish for everyone. A new version of [initial]
/// keeps its key and starts from its definition; without it the dialog also
/// asks for the new agreement. Pops with the draft, or with null when the
/// operator cancels. The effective date is a UTC day, `YYYY-MM-DD`.
class AgreementVersionDialog extends StatefulWidget {
  /// Dialog that publishes a version of [initial], or a new agreement when it
  /// is null.
  const AgreementVersionDialog({super.key, this.initial});

  /// The agreement that gets the version.
  final AgreementSummary? initial;

  @override
  State<AgreementVersionDialog> createState() => _AgreementVersionDialogState();
}

class _AgreementVersionDialogState extends State<AgreementVersionDialog> {
  static const int _graceDaysMax = 365;

  late final TextEditingController _key = TextEditingController(
    text: widget.initial?.key ?? '',
  );
  late final TextEditingController _title = TextEditingController(
    text: widget.initial?.title ?? '',
  );
  final TextEditingController _fileId = TextEditingController();
  final TextEditingController _sha256 = TextEditingController();
  late final TextEditingController _language = TextEditingController(
    text: widget.initial?.versions.lastOrNull?.language ?? '',
  );
  final TextEditingController _effective = TextEditingController();
  final TextEditingController _grace = TextEditingController(text: '0');
  late String _type = widget.initial?.type ?? AgreementsRepository.types.first;
  late String _subject =
      widget.initial?.subject ?? AgreementsRepository.subjects.first;
  late String _method =
      widget.initial?.method ?? AgreementsRepository.methods.first;
  late bool _blocking = widget.initial?.blocking ?? true;
  late bool _revocable = widget.initial?.revocable ?? false;
  bool _major = true;

  DateTime? get _effectiveAt {
    final text = _effective.text.trim();
    if (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(text)) return null;
    return DateTime.tryParse('${text}T00:00:00Z');
  }

  int? get _graceDays {
    final value = int.tryParse(_grace.text.trim());
    return value == null || value < 0 || value > _graceDaysMax ? null : value;
  }

  bool get _valid =>
      [
        _key,
        _title,
        _fileId,
        _sha256,
        _language,
      ].every((field) => field.text.trim().isNotEmpty) &&
      _effectiveAt != null &&
      _graceDays != null;

  @override
  void dispose() {
    for (final controller in [
      _key,
      _title,
      _fileId,
      _sha256,
      _language,
      _effective,
      _grace,
    ]) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final shared = AppLocalizations.of(context);
    final adding = widget.initial == null;
    return AlertDialog(
      title: Text(adding ? l10n.agreementsNew : l10n.agreementsNewVersion),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _field(
              'key',
              _key,
              l10n.agreementsFieldKey,
              enabled: adding,
              autofocus: adding,
            ),
            _field('title', _title, l10n.agreementsFieldTitle),
            _choice(
              'type',
              l10n.agreementsFieldType,
              AgreementsRepository.types,
              _type,
              (value) => _type = value,
            ),
            _choice(
              'subject',
              l10n.agreementsFieldSubject,
              AgreementsRepository.subjects,
              _subject,
              (value) => _subject = value,
            ),
            _choice(
              'method',
              l10n.agreementsFieldMethod,
              AgreementsRepository.methods,
              _method,
              (value) => _method = value,
            ),
            _toggle(
              'blocking',
              l10n.agreementsFieldBlocking,
              _blocking,
              (value) => _blocking = value,
            ),
            _toggle(
              'revocable',
              l10n.agreementsFieldRevocable,
              _revocable,
              (value) => _revocable = value,
            ),
            _field('file', _fileId, l10n.agreementsFieldFile),
            _field('sha256', _sha256, l10n.agreementsFieldSha256),
            _field('language', _language, l10n.agreementsFieldLanguage),
            _field(
              'effective',
              _effective,
              l10n.agreementsFieldEffective,
              errorText: _effectiveAt == null
                  ? l10n.agreementsFieldEffectiveError
                  : null,
            ),
            _toggle(
              'major',
              l10n.agreementsFieldMajor,
              _major,
              (value) => _major = value,
            ),
            _field(
              'grace',
              _grace,
              l10n.agreementsFieldGrace,
              keyboardType: TextInputType.number,
              errorText: _graceDays == null
                  ? l10n.agreementsFieldGraceError(_graceDaysMax)
                  : null,
            ),
            Text(l10n.agreementsEveryone),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(shared.actionCancel),
        ),
        FilledButton(
          key: const Key('agreement-publish'),
          onPressed: _valid ? _publish : null,
          child: Text(l10n.agreementsPublish),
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
      key: Key('agreement-field-$name'),
      controller: controller,
      enabled: enabled,
      autofocus: autofocus,
      keyboardType: keyboardType,
      decoration: InputDecoration(labelText: label, errorText: errorText),
      onChanged: (_) => setState(() {}),
    ),
  );

  Widget _choice(
    String name,
    String label,
    List<String> options,
    String value,
    ValueChanged<String> onChanged,
  ) => Padding(
    padding: const EdgeInsets.only(bottom: AppSpacing.sm),
    child: DropdownButtonFormField<String>(
      key: Key('agreement-field-$name'),
      initialValue: value,
      decoration: InputDecoration(labelText: label),
      items: [
        for (final option in options)
          DropdownMenuItem(value: option, child: Text(option)),
      ],
      onChanged: (selected) {
        if (selected != null) setState(() => onChanged(selected));
      },
    ),
  );

  Widget _toggle(
    String name,
    String label,
    bool value,
    ValueChanged<bool> onChanged,
  ) => SwitchListTile(
    key: Key('agreement-field-$name'),
    contentPadding: EdgeInsets.zero,
    title: Text(label),
    value: value,
    onChanged: (selected) => setState(() => onChanged(selected)),
  );

  void _publish() {
    final effectiveAt = _effectiveAt;
    final graceDays = _graceDays;
    if (effectiveAt == null || graceDays == null) return;
    Navigator.of(context).pop(
      AgreementDraft(
        key: _key.text.trim(),
        title: _title.text.trim(),
        type: _type,
        subject: _subject,
        blocking: _blocking,
        revocable: _revocable,
        method: _method,
        fileId: _fileId.text.trim(),
        sha256: _sha256.text.trim(),
        language: _language.text.trim(),
        effectiveAt: effectiveAt,
        major: _major,
        graceDays: graceDays,
      ),
    );
  }
}
