/*
 * Minimal client for the PeerJS signaling protocol (the server at 0.peerjs.com,
 * or any self-hosted peerjs-server). The server only relays small messages
 * between browsers until their direct WebRTC connection is up.
 *
 *   connect  wss://host/peerjs?key=peerjs&id=<id>&token=<token>
 *   server → {type:'OPEN'} | {type:'ID-TAKEN'} | {type:'ERROR', payload:{msg}}
 *   relay  → {type:'OFFER'|'ANSWER'|'CANDIDATE', dst, payload}   (server adds src)
 *   server → {type:'EXPIRE', src} when a message could not be delivered
 *   keep-alive: {type:'HEARTBEAT'} every 5 seconds
 */
import { SIGNAL } from './config';

export interface SignalMessage {
  type: string;
  src?: string;
  dst?: string;
  payload?: any;
}

export class SignalError extends Error {
  constructor(
    readonly kind: 'id-taken' | 'error' | 'network',
    msg: string,
  ) {
    super(msg);
  }
}

export function randomString(n = 16) {
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
}

export class Signal {
  onMessage: (m: SignalMessage) => void = () => {};
  /** the connection to the signaling server dropped for good */
  onLost: () => void = () => {};
  private ws: WebSocket | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private closedByUs = false;
  private retries = 0;

  constructor(
    readonly id: string,
    readonly token = randomString(),
  ) {}

  /** resolves once the server has registered our id */
  open(): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const url = `${SIGNAL.url}peerjs?key=${encodeURIComponent(SIGNAL.key)}&id=${encodeURIComponent(this.id)}&token=${encodeURIComponent(this.token)}&version=1.5.4`;
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        reject(new SignalError('network', 'Could not reach the matchmaking server.'));
        return;
      }
      this.ws = ws;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          ws.close();
          reject(new SignalError('network', 'The matchmaking server is not answering. Check your internet connection.'));
        }
      }, 12_000);

      ws.onmessage = (ev) => {
        let m: SignalMessage;
        try {
          m = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        if (m.type === 'OPEN') {
          this.retries = 0;
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            this.startHeartbeat();
            resolve();
          }
          return;
        }
        if (m.type === 'ID-TAKEN' || m.type === 'ERROR') {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(new SignalError(m.type === 'ID-TAKEN' ? 'id-taken' : 'error', m.payload?.msg ?? 'Matchmaking error'));
          }
          return;
        }
        this.onMessage(m);
      };
      ws.onerror = () => {
        /* onclose follows */
      };
      ws.onclose = () => {
        this.stopHeartbeat();
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new SignalError('network', 'Could not reach the matchmaking server.'));
          return;
        }
        if (!this.closedByUs) this.reconnect();
      };
    });
  }

  /** the signaling socket can drop (sleeping laptop, flaky Wi-Fi): come back with the same id and token */
  private reconnect() {
    if (this.retries > 30) {
      this.onLost();
      return;
    }
    const delay = Math.min(8000, 500 * 2 ** this.retries++);
    setTimeout(() => {
      if (this.closedByUs) return;
      this.open().catch((err: SignalError) => {
        if (err.kind === 'network') this.reconnect();
        else this.onLost();
      });
    }, delay);
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeat = setInterval(() => this.raw({ type: 'HEARTBEAT' }), 5000);
  }
  private stopHeartbeat() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
  }

  private raw(m: SignalMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  send(type: 'OFFER' | 'ANSWER' | 'CANDIDATE', dst: string, payload: unknown) {
    this.raw({ type, dst, payload });
  }

  close() {
    this.closedByUs = true;
    this.stopHeartbeat();
    try {
      this.raw({ type: 'LEAVE' });
      this.ws?.close();
    } catch {
      /* ignore */
    }
  }
}
