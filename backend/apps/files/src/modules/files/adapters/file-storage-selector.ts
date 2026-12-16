import type { S3FileStorageFactory } from '@platform/adapters-aws';
import { ConfigValidationError } from '@platform/config';
import {
  type FileStorage,
  InMemoryFileStorage,
  ServedLinks,
} from '@platform/files';
import type { Clock } from '@platform/kernel';
import type { FilesConfig } from '../../../files.config.ts';
import { FileStorageKind } from '../../../shared/enums/file-storage-kind.enum.ts';

/** Builds the `FileStorage` `FILES_STORAGE` names, and the `ServedLinks` of `memory`. */
export class FileStorageSelector {
  constructor(
    private readonly s3: S3FileStorageFactory | undefined,
    private readonly clock: Clock,
  ) {}

  /**
   * The links this service serves; signed with `FILES_LINK_SECRET`, or `null` when `s3` presigns its own.
   * @param settings files configuration.
   * @returns The links, or `null`.
   */
  links(
    settings: Pick<
      FilesConfig,
      'FILES_STORAGE' | 'FILES_LINK_SECRET' | 'FILES_PUBLIC_BASE_URL'
    >,
  ): ServedLinks | null {
    if (
      settings.FILES_STORAGE !== FileStorageKind.Memory ||
      settings.FILES_LINK_SECRET === undefined
    ) {
      return null;
    }
    return new ServedLinks(
      settings.FILES_LINK_SECRET.reveal(),
      settings.FILES_PUBLIC_BASE_URL,
      this.clock,
    );
  }

  /**
   * The storage of the configuration.
   * @param settings files configuration.
   * @param links Links of `memory`.
   * @returns The storage.
   * @throws ConfigValidationError when `s3` has no AWS adapter or bucket, or `memory` no links.
   */
  select(
    settings: Pick<FilesConfig, 'FILES_STORAGE' | 'FILES_BUCKET'>,
    links: ServedLinks | null,
  ): FileStorage {
    switch (settings.FILES_STORAGE) {
      case FileStorageKind.S3:
        if (this.s3 === undefined || settings.FILES_BUCKET === undefined) {
          throw FileStorageSelector.missing(
            'FILES_BUCKET',
            'FILES_STORAGE=s3 needs the AWS adapter and FILES_BUCKET',
          );
        }
        return this.s3.forBucket(settings.FILES_BUCKET);
      case FileStorageKind.Memory:
        if (links === null) {
          throw FileStorageSelector.missing(
            'FILES_LINK_SECRET',
            'FILES_STORAGE=memory needs FILES_LINK_SECRET',
          );
        }
        return new InMemoryFileStorage(links, this.clock);
    }
  }

  private static missing(path: string, message: string): ConfigValidationError {
    return new ConfigValidationError([{ path, code: 'required', message }]);
  }
}
