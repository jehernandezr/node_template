import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import type { ConfigEnv } from '@platform/config';
import { HttpApplicationSetup } from '@platform/http/nest';
import { realtimeAppConfigSchema } from './config/realtime-app.config.js';
import { RealtimeAppModule } from './realtime-app.module.js';

/**
 * Starts `apps/realtime` listening on `PORT` and returns the app so it can be closed. `HttpApplicationSetup` gives it
 * the client address, CORS and the security headers of every service.
 */
export class RealtimeApp {
  /**
   * Starts the realtime HTTP server.
   * @param env Environment variables.
   * @param host Host to listen on; all interfaces when omitted.
   * @returns The running application.
   */
  static async start(env: ConfigEnv, host?: string): Promise<INestApplication> {
    const app = await NestFactory.create(RealtimeAppModule.forEnv(env), {
      abortOnError: false,
    });
    app.enableShutdownHooks();
    new HttpApplicationSetup().configure(app);
    const port = realtimeAppConfigSchema.shape.PORT.parse(env['PORT']);
    await (host === undefined ? app.listen(port) : app.listen(port, host));
    return app;
  }
}
