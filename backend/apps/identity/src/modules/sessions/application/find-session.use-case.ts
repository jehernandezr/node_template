import { Injectable } from '@nestjs/common';
import { SessionState } from '../domain/session.ts';
import { SessionRef } from '../domain/session-ref.ts';
import { SessionRepository } from '../ports/session.repository.ts';

/** Reads a session, for example to return its last MFA. */
@Injectable()
export class FindSessionUseCase {
  constructor(private readonly sessions: SessionRepository) {}

  /**
   * Reads a session by its reference.
   * @param ref User and session.
   * @returns The session state, or `undefined`.
   */
  async execute(ref: SessionRef): Promise<SessionState | undefined> {
    const session = await this.sessions
      .forUser(ref)
      .find(ref.userId, ref.sessionId);
    return session?.snapshot();
  }
}
