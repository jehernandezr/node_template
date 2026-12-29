import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

/// Centered, narrow column with a [title], for the pages a visitor sees
/// before having a session: sign-in, sign-up and password reset.
class AuthPageFrame extends StatelessWidget {
  /// Frame with [title] over [children].
  const AuthPageFrame({super.key, required this.title, required this.children});

  /// Headline of the page.
  final String title;

  /// Content under the title, stretched to the frame width.
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsetsDirectional.all(AppSpacing.md),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  title,
                  style: Theme.of(context).textTheme.headlineMedium,
                  textAlign: TextAlign.center,
                ),
                ...children,
              ],
            ),
          ),
        ),
      ),
    ),
  );
}
