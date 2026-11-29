import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { CatalogDataSource } from '@platform/persistence';

/** Route of the slow request the shutdown test keeps in flight. */
export enum SlowRequestRoute {
  Base = 'slow-request',
}

/** Holds every slow request until the test opens it, and counts the requests that reached it. */
@Injectable()
export class SlowRequestGate {
  private arrivals = 0;
  private readonly waiters: (() => void)[] = [];
  private release: () => void = () => undefined;
  private readonly opened = new Promise<void>((resolve) => {
    this.release = resolve;
  });

  /**
   * Records a request and waits until the gate opens.
   * @returns Resolves once the test opens the gate.
   */
  async pass(): Promise<void> {
    this.arrivals += 1;
    this.waiters.splice(0).forEach((wake) => wake());
    await this.opened;
  }

  /**
   * Waits until at least `count` requests are held.
   * @param count Requests to wait for.
   * @returns Resolves once they arrived.
   */
  async held(count: number): Promise<void> {
    while (this.arrivals < count) {
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    }
  }

  /** Lets every held request and every later one through. */
  open(): void {
    this.release();
  }
}

/**
 * Takes its catalog connection, waits at the gate and then queries through it, as a request in the middle of its work
 * does, so it fails if the database closed while it waited.
 */
@Controller(SlowRequestRoute.Base)
export class SlowRequestController {
  constructor(
    private readonly gate: SlowRequestGate,
    private readonly catalog: CatalogDataSource,
  ) {}

  /**
   * Waits at the gate between taking the catalog and querying it.
   * @returns What the catalog answered.
   */
  @Get()
  async answer(): Promise<{ readonly one: number }> {
    const catalog = await this.catalog.get();
    await this.gate.pass();
    const rows: { one: number }[] = await catalog.query('SELECT 1 AS one');
    return { one: Number(rows[0]?.one) };
  }
}

/** Business module of the shutdown test: one slow route over the catalog. */
@Module({
  controllers: [SlowRequestController],
  providers: [SlowRequestGate],
})
export class SlowRequestModule {}
