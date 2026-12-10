import { TenantMoveLog } from '../../ports/tenant-move-log.ts';
import type { TenantMove } from '../../domain/tenant-move.ts';
import { TenantMoveStatus } from '../../domain/tenant-move-status.enum.ts';

/** In-memory move log, with the same rule as the unique index: one move in progress per tenant. */
export class InMemoryTenantMoveLog extends TenantMoveLog {
  private readonly moves = new Map<string, TenantMove>();

  override async start(move: TenantMove): Promise<boolean> {
    if (this.running(move.tenantId) !== null) {
      return false;
    }
    this.moves.set(move.moveId, move);
    return true;
  }

  override async runningFor(tenantId: string): Promise<TenantMove | null> {
    return this.running(tenantId);
  }

  private running(tenantId: string): TenantMove | null {
    return (
      [...this.moves.values()].find(
        (move) =>
          move.tenantId === tenantId &&
          move.status === TenantMoveStatus.Running,
      ) ?? null
    );
  }

  override async markSwitched(moveId: string, at: Date): Promise<void> {
    this.advance(moveId, TenantMoveStatus.Running, {
      status: TenantMoveStatus.Switched,
      switchedAt: at,
    });
  }

  override async markAborted(moveId: string): Promise<void> {
    this.advance(moveId, TenantMoveStatus.Running, {
      status: TenantMoveStatus.Aborted,
    });
  }

  override async markCleanedUp(moveId: string): Promise<void> {
    this.advance(moveId, TenantMoveStatus.Switched, {
      status: TenantMoveStatus.CleanedUp,
    });
  }

  override async markCleanupAttempted(moveId: string, at: Date): Promise<void> {
    this.advance(moveId, TenantMoveStatus.Switched, {
      cleanupAttemptedAt: at,
    });
  }

  override async switchedBefore(
    before: Date,
    limit: number,
  ): Promise<readonly TenantMove[]> {
    return [...this.moves.values()]
      .filter(
        (move) =>
          move.status === TenantMoveStatus.Switched &&
          move.switchedAt !== undefined &&
          move.switchedAt < before,
      )
      .sort(
        (a, b) =>
          InMemoryTenantMoveLog.attemptOrder(a) -
            InMemoryTenantMoveLog.attemptOrder(b) ||
          (a.switchedAt?.getTime() ?? 0) - (b.switchedAt?.getTime() ?? 0),
      )
      .slice(0, limit);
  }

  find(moveId: string): TenantMove | null {
    return this.moves.get(moveId) ?? null;
  }

  /** No attempt goes first, like `NULLS FIRST`. */
  private static attemptOrder(move: TenantMove): number {
    return move.cleanupAttemptedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  }

  private advance(
    moveId: string,
    from: TenantMoveStatus,
    change: Partial<TenantMove>,
  ): void {
    const move = this.moves.get(moveId);
    if (move?.status === from) {
      this.moves.set(moveId, { ...move, ...change });
    }
  }
}
