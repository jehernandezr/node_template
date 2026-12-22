import { Controller, Get } from '@nestjs/common';

/** Controller whose requests stay open until the test releases them, to fill the in-flight limit. */
@Controller()
export class HeldController {
  private static waiting: (() => void)[] = [];

  /**
   * Answers every request held so far.
   */
  static releaseAll(): void {
    const waiting = HeldController.waiting;
    HeldController.waiting = [];
    for (const release of waiting) {
      release();
    }
  }

  /**
   * Number of requests held now.
   * @returns How many requests wait for `releaseAll`.
   */
  static get held(): number {
    return HeldController.waiting.length;
  }

  @Get('held')
  async hold(): Promise<{ status: string }> {
    await new Promise<void>((resolve) => HeldController.waiting.push(resolve));
    return { status: 'released' };
  }

  @Get('health/live')
  live(): { status: string } {
    return { status: 'ok' };
  }
}
