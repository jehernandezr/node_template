import { FilesLimits } from '@contracts/files';

/** How a file of a given size is split for upload: one link up to `singleUploadMaxBytes`, parts above it. */
export class UploadParts {
  /**
   * Whether a file goes up in parts.
   * @param size Size of the file in bytes.
   * @returns True above `FilesLimits.singleUploadMaxBytes`.
   */
  static isMultipart(size: number): boolean {
    return size > FilesLimits.singleUploadMaxBytes;
  }

  /**
   * Number of parts of a file.
   * @param size Size of the file in bytes.
   * @returns The parts of `FilesLimits.uploadPartBytes` it takes, the last one partial.
   */
  static count(size: number): number {
    return Math.ceil(size / FilesLimits.uploadPartBytes);
  }

  /**
   * Size of one part.
   * @param size Size of the file in bytes.
   * @param partNumber Position of the part, from 1.
   * @returns `FilesLimits.uploadPartBytes`, or what is left for the last part.
   */
  static sizeOf(size: number, partNumber: number): number {
    return Math.min(
      FilesLimits.uploadPartBytes,
      size - (partNumber - 1) * FilesLimits.uploadPartBytes,
    );
  }
}
