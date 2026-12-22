/** files default values. */
export const FilesDefaults = {
  erasureGraceDays: 7,
  /** Bytes in one `storage_gb` of the plan quota and of the usage reported to billing. */
  bytesPerStorageGb: 1_000_000_000,
  /**
   * Uploader left on a deleted user's files. It is a valid UUIDv7 that the `IdGenerator` never emits (its timestamp
   * is zero), so the contract still holds without keeping the person.
   */
  erasedUploader: {
    userId: '00000000-0000-7000-8000-000000000000',
    homeTenantId: '00000000-0000-7000-8000-000000000000',
  },
} as const;
