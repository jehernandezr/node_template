import type { RepositoryKit } from '../../../repository-kit.ts';
import { UserShardRepository } from '../../../user-shard-repository.ts';
import { SESSION_PROBE_SQL, type SessionProbe } from './session-probe.ts';

/** User repository that reports where its statements land. */
export class SessionProbeUsers extends UserShardRepository {
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  /**
   * Runs a write statement and reads where it ran.
   * @returns The database and the session tenant.
   */
  async where(): Promise<SessionProbe> {
    const rows: SessionProbe[] = await this.write((manager) =>
      manager.query(SESSION_PROBE_SQL),
    );
    return rows[0];
  }
}
