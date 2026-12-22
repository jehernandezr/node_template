import { FailureKind } from '@platform/kernel';
import { FailureClassifier } from '@platform/primitives';
import type { PostgresSqlState } from './postgres-sql-state.enum.ts';

/**
 * Classifies Postgres driver errors. SQLSTATEs are translated by this
 * layer; a Node network error (without SQLSTATE) is decided by the general classifier.
 */
export class PostgresFailureClassifier {
  /**
   * Transient Postgres SQLSTATEs: serialization, deadlock, server shutdown or
   * restart, too many connections and out of memory. Retrying the
   * whole transaction may work.
   */
  private static readonly TRANSIENT_SQLSTATES: ReadonlySet<string> = new Set([
    '40001',
    '40P01',
    '57P01',
    '57P02',
    '57P03',
    '53300',
    '53200',
  ]);

  /** Postgres class 08 (connection exception), any subcode. */
  private static readonly CONNECTION_SQLSTATE = /^08[0-9A-Z]{3}$/;

  /**
   * Messages of `pg` errors without a code for a connection that closed under the query: the server or the network
   * ended it cleanly instead of resetting it.
   */
  private static readonly LOST_CONNECTION =
    /^(Connection terminated|Client has encountered a connection error and is not queryable)/;

  private static readonly FALLBACK = new FailureClassifier();

  /**
   * Transient if the SQLSTATE is or the connection closed under the query; any other error, including a network code
   * like `EPIPE`, is decided by the general classifier.
   * @param error Error to classify.
   * @returns The failure kind.
   */
  static classify(error: unknown): FailureKind {
    return (
      PostgresFailureClassifier.transientKindOf(error) ??
      PostgresFailureClassifier.FALLBACK.classify(error)
    );
  }

  /**
   * `Transient` if the error carries a transient SQLSTATE or says the connection closed under it; `null` if it says
   * nothing about that.
   * @param error Error to check.
   * @returns `Transient`, or `null`.
   */
  static transientKindOf(error: unknown): FailureKind | null {
    const sqlState = PostgresFailureClassifier.sqlStateOf(error);
    const transient =
      sqlState === null
        ? error instanceof Error &&
          PostgresFailureClassifier.LOST_CONNECTION.test(error.message)
        : PostgresFailureClassifier.TRANSIENT_SQLSTATES.has(sqlState) ||
          PostgresFailureClassifier.CONNECTION_SQLSTATE.test(sqlState);
    return transient ? FailureKind.Transient : null;
  }

  /**
   * Whether the `pg` error carries exactly that SQLSTATE.
   * @param error Error to check.
   * @param state Expected SQLSTATE.
   * @returns `true` when it matches.
   */
  static hasSqlState(error: unknown, state: PostgresSqlState): boolean {
    return PostgresFailureClassifier.sqlStateOf(error) === state;
  }

  /**
   * SQLSTATE of a `pg` error, if it has one. Node network codes are not five characters long.
   * @param error Error to read.
   * @returns The SQLSTATE, or `null`.
   */
  static sqlStateOf(error: unknown): string | null {
    const code = (error as { code?: unknown } | null)?.code;
    return typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code) ? code : null;
  }
}
