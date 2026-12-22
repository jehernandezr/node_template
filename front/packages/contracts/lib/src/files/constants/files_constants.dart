// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

/// `FilesLimits` constants of the `files` contract.
abstract final class FilesLimits {
  static const int fileNameMax = 255;
  static const int contentTypeMax = 255;
  static const int maxFileBytes = 5368709120;
  static const int singleUploadMaxBytes = 104857600;
  static const int uploadPartBytes = 16777216;
  static const int maxUploadParts = 320;
  static const int uploadLinkSeconds = 900;
  static const int downloadLinkSeconds = 300;
  static const int retentionMaxDays = 3650;
  static const int documentMaxBytes = 131072;
  static const int lockMaxDays = 3650;
  static const int storageKeyMax = 1024;
}

/// `RecordRetentionYears` constants of the `files` contract.
abstract final class RecordRetentionYears {
  static const int accountingBook = 10;
  static const int accountingSupport = 10;
  static const int taxRecord = 6;
  static const int agreementEvidence = 10;
}
