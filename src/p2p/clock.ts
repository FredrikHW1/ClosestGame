/**
 * Calls `fn` about every `ms` milliseconds. Uses a Web Worker because browsers
 * heavily throttle timers in background tabs, and the host's tab is the game
 * server: it has to keep time even when the host looks at another tab.
 */
export function startClock(fn: () => void, ms = 200): () => void {
  try {
    const src = `setInterval(() => postMessage(0), ${ms});`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const worker = new Worker(url);
    worker.onmessage = () => fn();
    return () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    };
  } catch {
    const id = setInterval(fn, ms);
    return () => clearInterval(id);
  }
}
