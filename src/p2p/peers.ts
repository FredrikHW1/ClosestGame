/*
 * WebRTC data channels between the host and each player.
 *
 *   player ──OFFER──▶ signaling ──▶ host      (via the free PeerJS server)
 *   player ◀─ANSWER── signaling ◀── host
 *   ICE candidates flow both ways, then a direct data channel opens and
 *   the signaling server is no longer involved in the game.
 */
import { getIceServers, ID_PREFIX, relayConfigured, relayReady } from './config';
import { randomString, Signal, SignalError, type SignalMessage } from './signal';

/*
 * The public PeerJS server only relays messages shaped like the official
 * PeerJS library's (it hangs up on OFFERs without label/reliable/serialization),
 * so our payloads mirror that shape exactly. connectionId identifies one attempt.
 */
interface Payload {
  connectionId: string;
  type: 'data';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

const offerPayload = (cid: string, sdp: RTCSessionDescriptionInit) => ({
  sdp,
  type: 'data',
  connectionId: cid,
  label: cid,
  serialization: 'json',
  reliable: true,
  metadata: {},
  browser: 'chrome',
});
const answerPayload = (cid: string, sdp: RTCSessionDescriptionInit) => ({ sdp, type: 'data', connectionId: cid, browser: 'chrome' });
const candidatePayload = (cid: string, candidate: RTCIceCandidateInit) => ({ candidate, type: 'data', connectionId: cid });

export const hostPeerId = (code: string) => ID_PREFIX + code.toUpperCase();

function watchConnection(pc: RTCPeerConnection, onDead: () => void) {
  let grace: ReturnType<typeof setTimeout> | null = null;
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    if (s === 'failed' || s === 'closed') onDead();
    else if (s === 'disconnected') {
      if (grace) clearTimeout(grace);
      grace = setTimeout(() => pc.connectionState === 'disconnected' && onDead(), 6000);
    } else if (s === 'connected' && grace) {
      clearTimeout(grace);
      grace = null;
    }
  };
}

/* ======================================================================= host */

interface HostConn {
  pc: RTCPeerConnection;
  peer: string;
  channel: RTCDataChannel | null;
  pending: RTCIceCandidateInit[];
  remoteSet: boolean;
  open: boolean;
}

export class HostNet {
  onOpen: (cid: string) => void = () => {};
  onMessage: (cid: string, data: unknown) => void = () => {};
  onClose: (cid: string) => void = () => {};
  onSignalLost: () => void = () => {};
  readonly signal: Signal;
  private conns = new Map<string, HostConn>();
  /** candidates that arrive while we are still fetching relay credentials */
  private early = new Map<string, RTCIceCandidateInit[]>();

  constructor(code: string, token?: string) {
    this.signal = new Signal(hostPeerId(code), token);
    this.signal.onMessage = (m) => void this.handle(m);
    this.signal.onLost = () => this.onSignalLost();
  }

  start() {
    return this.signal.open();
  }

  get token() {
    return this.signal.token;
  }

  private async handle(m: SignalMessage) {
    const p = m.payload as Payload | undefined;
    const cid = p?.connectionId;
    if (!p || !cid || !m.src) return;
    if (m.type === 'OFFER' && p.sdp) {
      this.conns.get(cid)?.pc.close();
      this.early.set(cid, this.early.get(cid) ?? []);
      const pc = new RTCPeerConnection({ iceServers: await getIceServers() });
      const conn: HostConn = { pc, peer: m.src, channel: null, pending: this.early.get(cid) ?? [], remoteSet: false, open: false };
      this.early.delete(cid);
      this.conns.set(cid, conn);
      pc.onicecandidate = (e) => {
        if (e.candidate) this.signal.send('CANDIDATE', conn.peer, candidatePayload(cid, e.candidate.toJSON()));
      };
      pc.ondatachannel = (e) => {
        const ch = e.channel;
        conn.channel = ch;
        ch.onopen = () => {
          conn.open = true;
          this.onOpen(cid);
        };
        ch.onmessage = (ev) => {
          try {
            this.onMessage(cid, JSON.parse(String(ev.data)));
          } catch {
            /* ignore junk */
          }
        };
        ch.onclose = () => this.close(cid);
      };
      watchConnection(pc, () => this.close(cid));
      try {
        await pc.setRemoteDescription(p.sdp);
        conn.remoteSet = true;
        for (const c of conn.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
        await pc.setLocalDescription(await pc.createAnswer());
        this.signal.send('ANSWER', conn.peer, answerPayload(cid, pc.localDescription!.toJSON()));
      } catch {
        this.close(cid);
      }
    } else if (m.type === 'CANDIDATE' && p.candidate) {
      const conn = this.conns.get(cid);
      if (!conn) {
        this.early.get(cid)?.push(p.candidate);
        return;
      }
      if (conn.remoteSet) await conn.pc.addIceCandidate(p.candidate).catch(() => {});
      else conn.pending.push(p.candidate);
    }
  }

  send(cid: string, msg: unknown) {
    const ch = this.conns.get(cid)?.channel;
    if (ch && ch.readyState === 'open') {
      try {
        ch.send(JSON.stringify(msg));
      } catch {
        /* channel closing */
      }
    }
  }

  close(cid: string) {
    const conn = this.conns.get(cid);
    if (!conn) return;
    this.conns.delete(cid);
    try {
      conn.channel?.close();
      conn.pc.close();
    } catch {
      /* ignore */
    }
    if (conn.open) this.onClose(cid);
  }

  destroy() {
    for (const cid of [...this.conns.keys()]) this.close(cid);
    this.signal.close();
  }
}

/* ===================================================================== player */

export class ClientNet {
  onMessage: (data: unknown) => void = () => {};
  onClose: () => void = () => {};
  private signal: Signal | null = null;
  private pc: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private closed = false;

  constructor(readonly code: string) {}

  /** resolves when the data channel to the host is open */
  async connect(timeoutMs?: number): Promise<void> {
    this.closed = false;
    await relayReady;
    timeoutMs ??= relayConfigured() ? 30_000 : 20_000;
    if (!this.signal) {
      this.signal = new Signal(ID_PREFIX + 'p-' + randomString(12));
      await this.signal.open();
    }
    const signal = this.signal;
    const host = hostPeerId(this.code);
    const cid = 'dc_' + randomString(10);
    this.pc?.close();
    const pc = new RTCPeerConnection({ iceServers: await getIceServers() });
    this.pc = pc;
    const channel = pc.createDataChannel(cid, { ordered: true });
    this.channel = channel;
    const pending: RTCIceCandidateInit[] = [];
    let remoteSet = false;

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        pc.close();
        reject(err);
      };
      const timer = setTimeout(
        () =>
          fail(
            new Error(
              relayConfigured()
                ? "Couldn't reach the host's browser. Is their tab still open?"
                : "Couldn't connect to the host. School and work networks often block this: try the Network check at the bottom of the home screen.",
            ),
          ),
        timeoutMs,
      );

      signal.onMessage = async (m) => {
        const p = m.payload as Payload | undefined;
        if (m.type === 'EXPIRE' || (m.type === 'LEAVE' && m.src === host)) {
          return fail(new Error(`No room called ${this.code}. Check the code!`));
        }
        if (!p || p.connectionId !== cid || m.src !== host) return;
        if (m.type === 'ANSWER' && p.sdp) {
          try {
            await pc.setRemoteDescription(p.sdp);
            remoteSet = true;
            for (const c of pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
          } catch {
            fail(new Error('Connection setup failed.'));
          }
        } else if (m.type === 'CANDIDATE' && p.candidate) {
          if (remoteSet) await pc.addIceCandidate(p.candidate).catch(() => {});
          else pending.push(p.candidate);
        }
      };

      pc.onicecandidate = (e) => {
        if (e.candidate) signal.send('CANDIDATE', host, candidatePayload(cid, e.candidate.toJSON()));
      };
      channel.onopen = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      channel.onmessage = (ev) => {
        try {
          this.onMessage(JSON.parse(String(ev.data)));
        } catch {
          /* ignore */
        }
      };
      const dead = () => {
        if (!settled) return fail(new Error('The connection to the host failed.'));
        if (this.pc === pc && !this.closed) {
          this.pc = null;
          this.onClose();
        }
      };
      channel.onclose = dead;
      watchConnection(pc, dead);

      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => signal.send('OFFER', host, offerPayload(cid, pc.localDescription!.toJSON())))
        .catch(() => fail(new Error('Connection setup failed.')));
    });
  }

  get isOpen() {
    return this.channel?.readyState === 'open';
  }

  send(msg: unknown) {
    if (this.channel?.readyState === 'open') {
      try {
        this.channel.send(JSON.stringify(msg));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  close() {
    this.closed = true;
    try {
      this.channel?.close();
      this.pc?.close();
    } catch {
      /* ignore */
    }
    this.signal?.close();
    this.signal = null;
  }
}

export { SignalError };
