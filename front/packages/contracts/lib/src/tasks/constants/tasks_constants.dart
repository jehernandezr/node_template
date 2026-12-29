// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

/// `TasksLimits` constants of the `tasks` contract.
abstract final class TasksLimits {
  static const int titleMax = 200;
  static const int descriptionMax = 5000;
  static const int searchQueryMin = 2;
  static const int searchQueryMax = 200;
  static const int questionMax = 2000;
  static const int answerMax = 8000;
  static const int historyMax = 20;
  static const int maxChangedFields = 3;
}
