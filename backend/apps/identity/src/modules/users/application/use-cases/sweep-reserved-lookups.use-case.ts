import { Injectable } from '@nestjs/common';
import { Clock } from '@platform/kernel';
import { IdentityDefaults } from '../../../../shared/constants/identity-defaults.constants.js';
import { UserDirectory } from '../../domain/ports/user-directory.js';

/** Deletes the `identity_lookup` reservations left without a user: registration failed between the catalog and the shard. */
@Injectable()
export class SweepReservedLookupsUseCase {
  constructor(
    private readonly directory: UserDirectory,
    private readonly clock: Clock,
  ) {}

  /** Deletes the reservations older than `IdentityDefaults.reservedLookupMaxAgeMs`. */
  async execute(): Promise<void> {
    await this.directory.sweepReserved(
      new Date(
        this.clock.now().getTime() - IdentityDefaults.reservedLookupMaxAgeMs,
      ),
    );
  }
}
