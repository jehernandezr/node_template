import { Module } from '@nestjs/common';
import { DeadLettersModule } from '../dead-letters/dead-letters.module.ts';
import { InternalRegionCounts } from './adapters/internal-region-counts.ts';
import { OverviewUseCase } from './application/overview.use-case.ts';
import { OverviewController } from './handlers/overview.controller.ts';
import { RegionCounts } from './ports/region-counts.ts';

/** The counts of the backoffice home, with the dead-letter queues of `DeadLettersModule`. */
@Module({
  imports: [DeadLettersModule],
  controllers: [OverviewController],
  providers: [
    OverviewUseCase,
    { provide: RegionCounts, useClass: InternalRegionCounts },
  ],
})
export class OverviewModule {}
