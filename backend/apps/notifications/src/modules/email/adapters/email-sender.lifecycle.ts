import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { EmailSender } from '../ports/email-sender.ts';

/** Closes the email provider connections on shutdown. */
@Injectable()
export class EmailSenderLifecycle implements OnModuleDestroy {
  constructor(private readonly sender: EmailSender) {}

  onModuleDestroy(): void {
    this.sender.close();
  }
}
