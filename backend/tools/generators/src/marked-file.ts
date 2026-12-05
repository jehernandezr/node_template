import { GeneratorError, GeneratorErrorReason } from './generator-error.js';

/**
 * A file with `// generated:<name>` markers: new lines are inserted right before each marker of a name, with its
 * same indentation, so the marker stays ready for the next one.
 */
export class MarkedFile {
  private static readonly PREFIX = '// generated:';

  constructor(
    private readonly path: string,
    private text: string,
  ) {}

  /**
   * Inserts a line before each generator marker with the given name.
   * @param marker Marker comment text.
   * @param line Line to insert.
   * @returns The same file, to chain edits.
   * @throws GeneratorError `MissingMarker` if the file does not have the marker.
   */
  insertBefore(marker: string, line: string): this {
    const tag = `${MarkedFile.PREFIX}${marker}`;
    const lines = this.text.split('\n');
    const edited = lines.flatMap((candidate) =>
      candidate.trim() === tag
        ? [`${MarkedFile.indentOf(candidate)}${line}`, candidate]
        : [candidate],
    );
    if (edited.length === lines.length) {
      throw new GeneratorError(
        GeneratorErrorReason.MissingMarker,
        `${this.path} does not have the marker "${tag}"`,
      );
    }
    this.text = edited.join('\n');
    return this;
  }

  /**
   * Tells whether the file has a generator marker with the given name.
   * @param marker Marker comment text.
   * @returns Whether some line is that marker.
   */
  has(marker: string): boolean {
    const tag = `${MarkedFile.PREFIX}${marker}`;
    return this.text.split('\n').some((line) => line.trim() === tag);
  }

  /**
   * Returns the text with the edits.
   * @returns The content.
   */
  content(): string {
    return this.text;
  }

  private static indentOf(line: string): string {
    return line.slice(0, line.length - line.trimStart().length);
  }
}
