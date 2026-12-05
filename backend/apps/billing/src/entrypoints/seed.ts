import './instrumentation.js';
import { telemetry } from './instrumentation.js';
import { SchedulingMode } from '@platform/scheduling';
import { ServiceBootstrap } from '@platform/service/nest';
import { billingService } from '../billing.service.js';
import { SeedPlansUseCase } from '../modules/plans/application/use-cases/seed-plans.use-case.js';

/**
 * Seeds the plan catalog without running jobs or consuming queues: it is a deployment step, after migrating.
 */
const running = await ServiceBootstrap.task(billingService, {
  env: process.env,
  telemetry,
  schedulingMode: SchedulingMode.External,
});
try {
  await running.app.get(SeedPlansUseCase).execute();
  process.exitCode = 0;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await running.stop();
}
