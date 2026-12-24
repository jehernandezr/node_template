import 'package:material_ui/material_ui.dart';

/// Small badge with the status of an endpoint or a delivery. [alert] draws
/// it in the error colors, for a disabled endpoint or a failed delivery.
class StatusBadge extends StatelessWidget {
  /// Badge with [label].
  const StatusBadge({super.key, required this.label, this.alert = false});

  /// Text of the badge.
  final String label;

  /// Whether the status needs the user's attention.
  final bool alert;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return Chip(
      label: Text(
        label,
        style: theme.textTheme.labelSmall?.copyWith(
          color: alert ? scheme.onErrorContainer : scheme.onSecondaryContainer,
        ),
      ),
      backgroundColor: alert
          ? scheme.errorContainer
          : scheme.secondaryContainer,
      side: BorderSide.none,
      visualDensity: VisualDensity.compact,
      padding: EdgeInsets.zero,
    );
  }
}
