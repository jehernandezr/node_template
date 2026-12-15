import type { Readable } from 'node:stream';
import type { StoredFileHead } from './stored-file-head.ts';

/** A stored object and a stream of its bytes, which the reader consumes or destroys. */
export interface StoredFile {
  /** Key, size and media type. */
  readonly head: StoredFileHead;
  /** The bytes. */
  readonly body: Readable;
}
