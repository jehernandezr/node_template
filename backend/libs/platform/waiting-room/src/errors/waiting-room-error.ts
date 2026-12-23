import { PlatformError } from '@platform/kernel';
import { WaitingRoomErrorCode } from './waiting-room-error-code.enum.ts';

/** Error of `@platform/waiting-room`. None is worth retrying as it is. */
export class WaitingRoomError extends PlatformError {
  override readonly code: WaitingRoomErrorCode;

  private constructor(code: WaitingRoomErrorCode, message: string) {
    super(message);
    this.code = code;
  }

  /**
   * A ticket fails its signature or belongs to another room.
   * @param roomId The room checked.
   * @returns The error.
   */
  static invalidTicket(roomId: string): WaitingRoomError {
    return new WaitingRoomError(
      WaitingRoomErrorCode.InvalidTicket,
      `ticket not issued by room ${roomId}`,
    );
  }

  /**
   * A pass fails its signature or belongs to another room.
   * @param roomId The room checked.
   * @returns The error.
   */
  static invalidPass(roomId: string): WaitingRoomError {
    return new WaitingRoomError(
      WaitingRoomErrorCode.InvalidPass,
      `pass not issued by room ${roomId}`,
    );
  }

  /**
   * A pass is past its expiry.
   * @param roomId The room.
   * @returns The error.
   */
  static passExpired(roomId: string): WaitingRoomError {
    return new WaitingRoomError(
      WaitingRoomErrorCode.PassExpired,
      `pass of room ${roomId} expired`,
    );
  }
}
