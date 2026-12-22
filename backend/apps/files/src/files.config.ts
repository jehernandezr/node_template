import { z } from 'zod';
import {
  DeployEnvironment,
  EnvironmentAllowance,
  envJson,
  envNumber,
  secret,
  serviceConfigSchema,
} from '@platform/config';
import { internalHttpConfigSchema } from '@platform/service';
import { FilesDefaults } from './shared/constants/files-defaults.constants.ts';
import { FileStorageKind } from './shared/enums/file-storage-kind.enum.ts';
import { MalwareScanKind } from './shared/enums/malware-scan-kind.enum.ts';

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
    /**
     * Malware scan of each upload: `none`, or `guardduty`, which reads the verdict GuardDuty Malware Protection tags
     * on the objects of `FILES_BUCKET` and so needs `FILES_STORAGE=s3`.
     */
    FILES_MALWARE_SCAN: z.enum(MalwareScanKind).default(MalwareScanKind.None),
    /**
     * The files bucket of each other region by its code, as JSON (`{"co": "<bucket>"}`): a tenant that moves to one of
     * them takes its bytes there. Terraform sets it on the components with `files_access` when the environment has
     * more than one region; without it a move between regions refuses to copy.
     */
    FILES_REGION_BUCKETS: envJson(
      z.record(z.string().trim().min(1).max(32), z.string().min(3).max(63)),
    ).default({}),
    /** Days an erased user stays hidden, and restorable, before the purge anonymizes it in the files. */
    FILES_ERASURE_GRACE_DAYS: envNumber({ min: 1 }).default(
      FilesDefaults.erasureGraceDays,
    ),
  })
  .superRefine((config, ctx) => {
    STORAGE.check(config.DEPLOY_ENVIRONMENT, config.FILES_STORAGE, ctx);
    if (
      config.FILES_MALWARE_SCAN === MalwareScanKind.GuardDuty &&
      config.FILES_STORAGE !== FileStorageKind.S3
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['FILES_MALWARE_SCAN'],
        message: 'FILES_MALWARE_SCAN=guardduty needs FILES_STORAGE=s3',
      });
    }
  });

export type FilesConfig = z.output<typeof filesConfigSchema>;
