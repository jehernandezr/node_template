import { Injectable } from '@nestjs/common';
import { Clock } from '@platform/kernel';
import { PasswordResetRetention } from '../../domain/ports/password-reset-retention.js';

/**
 * Deletes expired password recoveries. They are kept for a few days after expiring to allow investigating
 * a recent abuse; an expired token no longer works, so keeping it longer only piles up rows.
 */
@Injectable()
export class PurgePasswordResetsUseCase {
  static readonly RETENTION_MS = 7 * 24 * 60 * 60_000;

  constructor(
    private readonly retention: PasswordResetRetention,
    private readonly clock: Clock,
  ) {}

  /** Deletes the recoveries that expired more than `RETENTION_MS` ago. */
  async execute(): Promise<void> {
    await this.retention.purgeExpiredBefore(
      new Date(
        this.clock.now().getTime() - PurgePasswordResetsUseCase.RETENTION_MS,
      ),
    );
  }
}
