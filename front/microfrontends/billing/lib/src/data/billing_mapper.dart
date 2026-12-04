import 'package:contracts/contracts.dart' as api;

import '../shared/types/billing_types.dart';

/// Converts the types of the billing contract into the ones the screens use.
abstract final class BillingMapper {
  /// Maps the contract subscription to the UI one.
  static Subscription subscription(api.Subscription subscription) =>
      Subscription(
        id: subscription.id,
        plan: plan(subscription.plan),
        status: subscription.status,
        period: _period(subscription.period),
      );

  /// Maps the contract plan to the UI one.
  static Plan plan(api.Plan plan) => Plan(
    id: plan.id,
    name: plan.name,
    price: plan.price,
    periodicity: plan.periodicity,
    quotas: [
      for (final quota in plan.quotas)
        Quota(key: quota.metric, limit: quota.limit),
    ],
  );

  /// Maps the contract usage of a metric to the UI one.
  static QuotaUsage usage(api.QuotaUsage usage) => QuotaUsage(
    quota: Quota(key: usage.metric, limit: usage.limit),
    used: usage.used,
  );

  /// Maps the contract invoice to the UI one.
  static Invoice invoice(api.Invoice invoice) => Invoice(
    id: invoice.id,
    number: invoice.number,
    period: _period(invoice.period),
    status: invoice.status,
    currency: invoice.currency,
    lines: [for (final line in invoice.lines) _line(line)],
  );

  /// Maps a contract invoice line to the UI one of its kind.
  static InvoiceLine _line(api.InvoiceLine line) => switch (line) {
    api.PlanInvoiceLine(:final planName, :final amount) => PlanLine(
      planName: planName,
      amount: amount,
    ),
    api.PlanChangeInvoiceLine(:final amount) => PlanChangeLine(amount: amount),
    api.UsageInvoiceLine(:final metric, :final quantity, :final amount) =>
      UsageLine(metric: metric, quantity: quantity, amount: amount),
  };

  /// Maps the contract invoice summary to the UI one.
  static InvoiceSummary invoiceSummary(api.InvoiceSummary invoice) =>
      InvoiceSummary(
        id: invoice.id,
        number: invoice.number,
        period: _period(invoice.period),
        status: invoice.status,
        total: invoice.total,
      );

  /// The contract sends the period as two calendar dates.
  static BillingPeriod _period(api.BillingPeriod period) => BillingPeriod(
    start: DateTime.parse(period.start),
    end: DateTime.parse(period.end),
  );
}
