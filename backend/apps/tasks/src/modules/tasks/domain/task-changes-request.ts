/** Tasks changed (including deleted ones) since an instant, ordered by change and then by id. */
export interface TaskChangesRequest {
  readonly updatedAfter: Date | null;
  readonly after: { readonly updatedAt: Date; readonly id: string } | null;
  readonly limit: number;
}
