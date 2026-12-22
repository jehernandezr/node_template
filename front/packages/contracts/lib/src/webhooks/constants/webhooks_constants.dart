// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

/// `WebhooksLimits` constants of the `webhooks` contract.
abstract final class WebhooksLimits {
  static const int endpointsMax = 20;
  static const int urlMax = 2048;
  static const int descriptionMax = 256;
  static const int secretBytes = 32;
  static const int previousSecretHours = 24;
  static const int deliveriesListMax = 50;
  static const int deliveryErrorMax = 256;
}
