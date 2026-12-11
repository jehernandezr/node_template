import { z } from 'zod';
import { TenantDirectoryLimits } from '../constants/tenant-directory.constants.ts';
import { TenantPlacementStatus } from '../enums/tenant-placement-status.enum.ts';
import type {
  TenantDirectoryAck,
  TenantDirectoryDescription,
  TenantDirectoryPlacement,
  TenantShardPlacement,
  TenantDirectoryEntry,
  TenantDirectoryRef,
} from '../types/tenant-directory.type.ts';
import { IdSchema } from './id.schema.ts';

const FieldSchema = z.string().min(1).max(TenantDirectoryLimits.fieldMaxLength);

export const TenantDirectoryEntrySchema = z
  .strictObject({
    tenantId: IdSchema,
    region: FieldSchema,
    groups: z.array(FieldSchema).min(1).max(TenantDirectoryLimits.maxGroups),
    dedicated: z.boolean(),
  })
  .describe(
    'Location of a tenant that each service records in its shard directory.',
  ) satisfies z.ZodType<TenantDirectoryEntry>;

export const TenantDirectoryRefSchema = z
  .strictObject({ tenantId: IdSchema })
  .describe(
    'Tenant whose row is removed from the directory of a service.',
  ) satisfies z.ZodType<TenantDirectoryRef>;

export const TenantDirectoryAckSchema = z
  .object({ tenantId: IdSchema })
  .describe(
    'Acknowledgement of the placement or removal of a tenant in the directory of a service.',
  ) satisfies z.ZodType<TenantDirectoryAck>;

export const TenantShardPlacementSchema = z
  .strictObject({
    logicalShard: FieldSchema,
    instance: FieldSchema.nullable(),
  })
  .describe(
    'A logical shard of a tenant and the physical instance that hosts it, null when the catalog has none.',
  ) satisfies z.ZodType<TenantShardPlacement>;

export const TenantDirectoryPlacementSchema = z
  .strictObject({
    region: FieldSchema,
    status: z.enum(TenantPlacementStatus),
    dedicated: z.boolean(),
    version: z.number().int().nonnegative(),
    shards: z
      .array(TenantShardPlacementSchema)
      .min(1)
      .max(TenantDirectoryLimits.maxGroups),
  })
  .describe(
    'Where a service routes a tenant: region, status, ownership, version and shards.',
  ) satisfies z.ZodType<TenantDirectoryPlacement>;

export const TenantDirectoryDescriptionSchema = z
  .strictObject({
    tenantId: IdSchema,
    placement: TenantDirectoryPlacementSchema.nullable(),
  })
  .describe(
    'What the shard directory of a service holds for a tenant, with a null placement when it does not hold it.',
  ) satisfies z.ZodType<TenantDirectoryDescription>;
