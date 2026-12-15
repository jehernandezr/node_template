import { z } from 'zod';
import {
  DeployEnvironment,
  EnvironmentAllowance,
  secret,
  serviceConfigSchema,
} from '@platform/config';
import { internalHttpConfigSchema } from '@platform/service';
import { FileStorageKind } from './shared/enums/file-storage-kind.enum.ts';

/** Outside `local`, the bytes live in the region's bucket only; `memory` keeps them in one process. */
const STORAGE = new EnvironmentAllowance<FileStorageKind>('FILES_STORAGE', {
  [DeployEnvironment.Dev]: [FileStorageKind.S3],
  [DeployEnvironment.Staging]: [FileStorageKind.S3],
  [DeployEnvironment.Prod]: [FileStorageKind.S3],
});

/** files configuration. The libraries read their own (database, Valkey, auth) by their section. */
export const filesConfigSchema = serviceConfigSchema
  .extend({
    ...internalHttpConfigSchema.shape,
    FILES_STORAGE: z.enum(FileStorageKind).default(FileStorageKind.Memory),
    /** Bucket of `s3`; Terraform sets it on the components with `files_access`. The storage requires it on start. */
    FILES_BUCKET: z.string().min(3).max(63).optional(),
    /** HMAC key of the links `memory` serves itself; the storage requires it on start. */
    FILES_LINK_SECRET: secret({ minLength: 32 }).optional(),
    /** Public base URL of this service, where `memory` links point. */
    FILES_PUBLIC_BASE_URL: z.url().default('http://localhost:3007'),
  })
  .superRefine((config, ctx) => {
    STORAGE.check(config.DEPLOY_ENVIRONMENT, config.FILES_STORAGE, ctx);
  });

export type FilesConfig = z.output<typeof filesConfigSchema>;
