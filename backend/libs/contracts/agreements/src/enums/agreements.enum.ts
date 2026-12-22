/** Kinds of document a user or a tenant accepts or signs. */
export enum AgreementType {
  TermsOfService = 'terms_of_service',
  PrivacyPolicy = 'privacy_policy',
  DataProcessingConsent = 'data_processing_consent',
  MarketingConsent = 'marketing_consent',
  FeatureTerms = 'feature_terms',
  Contract = 'contract',
}

/** Who an agreement binds: each person, or the tenant through a member who may sign for it. */
export enum AgreementSubject {
  User = 'user',
  Tenant = 'tenant',
}

/** Whether what an agreement protects can be used without accepting it. */
export enum AgreementRequirement {
  Blocking = 'blocking',
  Optional = 'optional',
}

/** How a version changes the previous one: a major change asks for a new acceptance, a minor one does not. */
export enum AgreementChange {
  Major = 'major',
  Minor = 'minor',
}

/** Who a version applies to. */
export enum AudienceKind {
  Everyone = 'everyone',
  Tenant = 'tenant',
  Role = 'role',
  Region = 'region',
}

/** How an acceptance was given, from least to most evidence. */
export enum AcceptanceMethod {
  Click = 'click',
  Code = 'code',
  DeviceSignature = 'device_signature',
}
