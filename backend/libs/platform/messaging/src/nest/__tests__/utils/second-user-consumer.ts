import { Injectable } from '@nestjs/common';
import { Subscribe } from '../../subscribe.decorator.ts';
import { UserRegisteredV1 } from './user-registered.contract.ts';

/** Second consumer of the same contract, to test the handler conflict. */
@Injectable()
export class SecondUserConsumer {
  @Subscribe(UserRegisteredV1)
  handle(): void {}
}
