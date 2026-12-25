import { useEffect, useState } from 'react';
import { api } from './api/client.js';

export default function App() {
  const [apiStatus, setApiStatus] = useState('Checking the API…');

  useEffect(() => {
    api('/health')
      .then((health) => setApiStatus(`API ${health.status}, database ${health.database}`))
      .catch((err) => setApiStatus(err.message));
  }, []);

  return (
    <main className="page">
      <h1>WhoKnows</h1>
      <p>If someone is away tomorrow, what breaks?</p>
      <p role="status">{apiStatus}</p>
    </main>
  );
}
