// Every API call goes through here, so errors look the same everywhere in the UI.
export async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
    throw new Error('Cannot reach the server. Is the API running?');
  }

  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(body?.error?.message || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  if (body === null && !(res.status === 204 && options.method === 'DELETE')) {
    throw new Error('Could not read the server response. Please try again.');
  }
  return body;
}
