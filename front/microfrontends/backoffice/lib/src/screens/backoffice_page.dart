import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import 'backoffice_section_nav.dart';

/// Frame of every backoffice page: its [AppPage] (the only top bar), the
/// section navigation, an optional subtitle and the content as slivers, so a
/// long list builds only the rows on screen.
class BackofficePage extends StatelessWidget {
  /// Page of the backoffice with its [title], [subtitle] and section navigation.
  const BackofficePage({
    super.key,
    required this.title,
    required this.slivers,
    this.subtitle,
    this.showSections = true,
  });

  /// Title of the page.
  final String title;

  /// Secondary text, if any.
  final String? subtitle;

  /// Whether the section navigation shows; a mode with one section hides it.
  final bool showSections;

  /// Content below the navigation. Use [SliverList] for long lists and
  /// [SliverToBoxAdapter] for a single block.
  final List<Widget> slivers;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final text = subtitle;
    return AppPage(
      title: title,
      body: SafeArea(
        child: ContentColumn(
          maxWidth: AppLayout.wideContentWidth,
          child: CustomScrollView(
            slivers: [
              SliverPadding(
                padding: const EdgeInsets.all(AppSpacing.md),
                sliver: SliverMainAxisGroup(
                  slivers: [
                    if (showSections) ...[
                      const SliverToBoxAdapter(child: BackofficeSectionNav()),
                      const SliverToBoxAdapter(
                        child: SizedBox(height: AppSpacing.md),
                      ),
                    ],
                    if (text != null) ...[
                      SliverToBoxAdapter(
                        child: Text(
                          text,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: theme.colorScheme.onSurfaceVariant,
                          ),
                        ),
                      ),
                      const SliverToBoxAdapter(
                        child: SizedBox(height: AppSpacing.md),
                      ),
                    ],
                    ...slivers,
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
