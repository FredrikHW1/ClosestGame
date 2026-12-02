/*
 * Network check: finds out what the current network allows, so players and
 * teachers can see WHY a connection fails instead of guessing.
 */
import { getIceServers, relayConfigured, relayReady, SIGNAL, STUN_SERVERS } from './config';
import { randomString } from './signal';

export type CheckState = 'ok' | 'fail' | 'skip';
export interface NetworkReport {
  matchmaking: CheckState;
  direct: CheckState;
  relay: CheckState;
}

function signalOk(): Promise<boolean> {
  return new Promise((resolve) => {
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${SIGNAL.url}peerjs?key=${SIGNAL.key}&id=closest-check-${randomString(10)}&token=${randomString(8)}&version=1.5.4`);
    } catch {
      return resolve(false);
    }
    const t = setTimeout(() => {
      ws.close();
      resolve(false);
    }, 8000);
    ws.onmessage = (e) => {
      clearTimeout(t);
      resolve(String(e.data).includes('OPEN'));
      ws.close();
    };
    ws.onclose = () => {
      clearTimeout(t);
      resolve(false);
    };
  });
}

/** gathers ICE candidates and reports whether one of the wanted type appeared */
async function candidateOf(type: 'srflx' | 'relay', iceServers: RTCIceServer[]): Promise<boolean> {
  const pc = new RTCPeerConnection({ iceServers, iceTransportPolicy: type === 'relay' ? 'relay' : 'all' });
  pc.createDataChannel('check');
  let found = false;
  const done = new Promise<void>((resolve) => {
    const t = setTimeout(resolve, 8000);
    pc.onicecandidate = (e) => {
      if (e.candidate?.candidate.includes(` typ ${type}`)) {
        found = true;
        clearTimeout(t);
        resolve();
      }
      if (!e.candidate) {
        clearTimeout(t);
        resolve();
      }
    };
  });
  await pc.setLocalDescription(await pc.createOffer());
  await done;
  pc.close();
  return found;
}

export async function checkNetwork(): Promise<NetworkReport> {
  const [matchmaking, direct] = await Promise.all([signalOk(), candidateOf('srflx', STUN_SERVERS)]);
  await relayReady;
  let relay: CheckState = 'skip';
  if (relayConfigured()) {
    const servers = await getIceServers();
    relay = servers.length > STUN_SERVERS.length && (await candidateOf('relay', servers)) ? 'ok' : 'fail';
  }
  return { matchmaking: matchmaking ? 'ok' : 'fail', direct: direct ? 'ok' : 'fail', relay };
}
