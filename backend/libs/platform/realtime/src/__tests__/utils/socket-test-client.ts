import { io, type Socket } from 'socket.io-client';
import { SocketSink } from '../../socket-io/socket-sink.ts';
import type { ReceivedFrame } from './received-frame.ts';

interface EmittedFrame {
  readonly id: string;
  readonly topic?: string;
  readonly data: unknown;
}

/** Test Socket.IO client that stores each frame and reconnects with the id of the last one received. */
export class SocketTestClient {
  readonly frames: ReceivedFrame[] = [];
  readonly topicFrames: Array<{ topic: string; type: string; data: unknown }> =
    [];
  disconnected = false;
  connectError: string | undefined;
  connectErrorData: unknown;
  private socket: Socket | undefined;

  async open(
    url: string,
    token: string,
    lastEventId?: string,
    origin?: string,
    topics?: unknown,
  ): Promise<void> {
    this.socket = io(url, {
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      ...(origin === undefined ? {} : { extraHeaders: { Origin: origin } }),
      auth: {
        token,
        ...(lastEventId === undefined ? {} : { lastEventId }),
        ...(topics === undefined ? {} : { topics }),
      },
    });
    this.socket.onAny((type: string, frame?: EmittedFrame) => {
      if (frame?.topic !== undefined) {
        this.topicFrames.push({ topic: frame.topic, type, data: frame.data });
      } else if (frame !== undefined) {
        this.frames.push({ id: frame.id, type, data: frame.data });
      }
    });
    this.socket.on('disconnect', () => {
      this.disconnected = true;
    });
    await new Promise<void>((resolve) => {
      this.socket?.on(SocketSink.READY_EVENT, () => resolve());
      this.socket?.on('connect_error', (error) => {
        this.connectError = error.message;
        this.connectErrorData = (error as Error & { data?: unknown }).data;
        resolve();
      });
    });
  }

  lastEventId(): string | undefined {
    return this.frames.at(-1)?.id;
  }

  close(): void {
    this.socket?.disconnect();
  }
}
