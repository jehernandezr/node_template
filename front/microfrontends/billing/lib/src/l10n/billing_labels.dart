import 'package:utils/utils.dart' show formatDate, formatInteger;

import '../shared/enums/billing_enums.dart';
import '../shared/types/billing_types.dart';
import 'generated/billing_localizations.dart';

/// Localized name of a metered limit.
String quotaLabel(BillingLocalizations l10n, UsageMetric key) => switch (key) {
  UsageMetric.users => l10n.quotaUsers,
  UsageMetric.apiCalls => l10n.quotaApiCalls,
  UsageMetric.storageGb => l10n.quotaStorageGb,
};

/// Formats a period with the localized range text and the dates of [locale],
/// for example `1 nov 2026 a 30 nov 2026`.
String formatPeriod(
  BillingLocalizations l10n,
  BillingPeriod period, {
  required String locale,
}) => l10n.periodRange(
  formatDate(period.start, locale: locale),
  formatDate(period.end, locale: locale),
);

/// Localized label of a billing cadence.
String periodicityLabel(BillingLocalizations l10n, PlanPeriodicity value) =>
    switch (value) {
      PlanPeriodicity.monthly => l10n.monthly,
      PlanPeriodicity.annual => l10n.annual,
    };

/// Localized label of a subscription status.
String subscriptionStatusLabel(
  BillingLocalizations l10n,
  SubscriptionStatus value,
) => switch (value) {
  SubscriptionStatus.trialing => l10n.subscriptionTrialing,
  SubscriptionStatus.active => l10n.subscriptionActive,
  SubscriptionStatus.pastDue => l10n.subscriptionPastDue,
  SubscriptionStatus.suspended => l10n.subscriptionSuspended,
  SubscriptionStatus.canceled => l10n.subscriptionCanceled,
};

/// Localized label of an invoice status.
String invoiceStatusLabel(BillingLocalizations l10n, InvoiceStatus value) =>
    switch (value) {
      InvoiceStatus.draft => l10n.invoiceDraft,
      InvoiceStatus.issued => l10n.invoiceIssued,
      InvoiceStatus.paid => l10n.invoicePaid,
      InvoiceStatus.failed => l10n.invoiceFailed,
      InvoiceStatus.voidValue => l10n.invoiceVoided,
    };

/// Localized label of an invoice line kind.
String invoiceLineKindLabel(BillingLocalizations l10n, InvoiceLineKind value) =>
    switch (value) {
      InvoiceLineKind.plan || InvoiceLineKind.planChange => l10n.fixedFee,
      InvoiceLineKind.usage => l10n.usageCharge,
    };

/// Localized text of an invoice line, built from the parameters the line
/// carries, with the numbers of [locale].
String invoiceLineText(
  BillingLocalizations l10n,
  InvoiceLine line, {
  required String locale,
}) => switch (line.kind) {
  InvoiceLineKind.plan => l10n.invoiceLinePlan(line.planName ?? ''),
  InvoiceLineKind.planChange => l10n.invoiceLinePlanChange,
  InvoiceLineKind.usage => l10n.invoiceLineUsage(switch (line.metric) {
    final metric? => quotaLabel(l10n, metric),
    null => '',
  }, formatInteger(line.quantity ?? 0, locale: locale)),
};
