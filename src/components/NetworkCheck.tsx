import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { checkNetwork, type CheckState, type NetworkReport } from '../p2p/diagnose';
import { relayConfigured } from '../p2p/config';
import { Icon } from '../pixel/Icon';

function Row({ state, title, ok, fail }: { state: CheckState | null; title: string; ok: string; fail: string }) {
  return (
    <li className={'nc-row ' + (state ?? 'wait')}>
      <span className="nc-icon">
        {state === null ? (
          <span className="thinking">
            <i />
            <i />
            <i />
          </span>
        ) : state === 'ok' ? (
          <Icon name="check" px={2} />
        ) : state === 'fail' ? (
          <Icon name="close" px={2} />
        ) : (
          <span className="pixel">-</span>
        )}
      </span>
      <span>
        <b>{title}</b>
        <span className="small muted">{state === null ? ' checking…' : state === 'ok' ? ` ${ok}` : state === 'fail' ? ` ${fail}` : ' not set up'}</span>
      </span>
    </li>
  );
}

/** explains what this network allows, in plain words */
export function NetworkCheck({ onClose }: { onClose: () => void }) {
  const [r, setR] = useState<NetworkReport | null>(null);
  useEffect(() => {
    void checkNetwork().then(setR);
  }, []);

  let verdict = '';
  if (r) {
    if (r.matchmaking === 'fail') verdict = "This network blocks the matchmaking service, so CLOSEST can't start here. Try another network or a phone hotspot.";
    else if (r.relay === 'ok') verdict = 'All good: even if direct connections are blocked, the relay will carry the game.';
    else if (r.direct === 'ok') verdict = 'Looks good: direct connections should work on this network.';
    else if (relayConfigured()) verdict = "Direct connections are blocked and the relay didn't answer. Check the address in relay.txt and the worker's secrets (see SCHOOL-WIFI.md).";
    else verdict = "This network blocks direct connections (common at schools). Whoever runs the game website can switch on the free relay: see SCHOOL-WIFI.md.";
  }

  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="box panel modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Network check">
        <h2 className="panel-title pixel">NETWORK CHECK</h2>
        <ul className="nc-list">
          <Row state={r?.matchmaking ?? null} title="Matchmaking" ok="reachable" fail="blocked" />
          <Row state={r?.direct ?? null} title="Direct connections" ok="allowed" fail="blocked by this network" />
          <Row state={r ? r.relay : null} title="Relay (port 443)" ok="working" fail="not answering" />
        </ul>
        <p className="nc-verdict">{r ? verdict : 'Testing this network…'}</p>
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>
            OK
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
