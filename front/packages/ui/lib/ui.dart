/// Shared adaptive widgets and the Material 3 theme for the Flutter shells
/// and microfrontends.
library;

export 'package:tokens/tokens.dart';

export 'src/components/action_error.dart';
export 'src/components/app_button.dart';
export 'src/components/app_card.dart';
export 'src/components/async_value_view.dart';
export 'src/components/empty_state.dart';
export 'src/components/error_view.dart';
export 'src/components/fields_dialog.dart';
export 'src/components/loading_view.dart';
export 'src/components/meta_line.dart';
export 'src/components/show_action_result.dart';
export 'src/context/locale_tag.dart';
export 'src/files/clipboard_file_saver.dart'
    if (dart.library.js_interop) 'src/files/browser_file_saver.dart';
export 'src/files/file_saver.dart';
export 'src/layout/adaptive_scaffold.dart';
export 'src/layout/app_page.dart';
export 'src/layout/breakpoint.dart';
export 'src/layout/content_column.dart';
export 'src/layout/platform_screen.dart';
export 'src/layout/shell_chrome.dart';
export 'src/state/action_runner.dart';
export 'src/state/async_loader.dart';
export 'src/state/async_value.dart';
export 'src/state/controller_builder.dart';
export 'src/theme/app_theme.dart';
export 'src/theme/status_colors.dart';
