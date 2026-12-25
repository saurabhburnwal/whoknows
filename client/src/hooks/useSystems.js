import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

const refreshEvery = 15_000;

// Loads the systems, then keeps them fresh so that leave alerts never use an old list.
// While paused (for example, while a form is open), a refresh cannot overwrite the user's change.
export function useSystems(paused) {
  const [systems, setSystems] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    if (status === 'error' || (status === 'ready' && paused)) return;
    let controller;

    async function load() {
      // Only the newest request may change the list, so a slow old reply cannot replace newer data.
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const data = await api('/systems', { signal });
        if (signal.aborted) return;
        if (!Array.isArray(data)) throw new Error('Could not load systems.');
        setSystems(data);
        setStatus('ready');
      } catch (err) {
        // If a later refresh fails, keep showing the list we already have.
        if (signal.aborted || status === 'ready') return;
        setError(err.message);
        setStatus('error');
      }
    }

    let timer;
    if (status === 'loading') load();
    else timer = setInterval(load, refreshEvery);
    return () => {
      controller?.abort();
      clearInterval(timer);
    };
  }, [status, paused]);

  return { systems, setSystems, status, error, reload: () => setStatus('loading') };
}
