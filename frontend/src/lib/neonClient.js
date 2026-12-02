import { createAuthClient } from '@neon/auth';
import { BetterAuthReactAdapter } from '@neon/auth/react/adapters';
import { createRealtimeClient } from '@neon/realtime/client';

const authUrl = (import.meta.env.VITE_NEON_AUTH_URL || '').trim().replace(/\/$/, '');
const realtimeUrl = (import.meta.env.VITE_NEON_REALTIME_URL || '').trim();
const functionApiUrl = (import.meta.env.VITE_NEON_FUNCTION_API_URL || '').trim().replace(/\/$/, '');

export const neonConfig = {
  authUrl,
  realtimeUrl,
  functionApiUrl,
  isConfigured: Boolean(authUrl && realtimeUrl && functionApiUrl),
};

export const neonAuthClient = authUrl
  ? createAuthClient(authUrl, {
      adapter: BetterAuthReactAdapter(),
    })
  : null;

export const neonRealtimeClient = realtimeUrl
  ? createRealtimeClient({
      url: realtimeUrl,
      logLevel: 'warn',
    })
  : null;

export function getStoredNeonJwt() {
  try {
    return sessionStorage.getItem('globetrotter_neon_jwt') || null;
  } catch {
    return null;
  }
}

export function setStoredNeonJwt(jwt) {
  try {
    if (jwt) {
      sessionStorage.setItem('globetrotter_neon_jwt', jwt);
    } else {
      sessionStorage.removeItem('globetrotter_neon_jwt');
    }
  } catch {
    // Ignore storage unavailability in strict privacy contexts.
  }
}

export async function fetchNeonBearerJwt() {
  if (!neonAuthClient) return null;
  try {
    if (typeof neonAuthClient.token === 'function') {
      const res = await neonAuthClient.token();
      const jwt = res?.data?.token;
      if (jwt) {
        setStoredNeonJwt(jwt);
        return jwt;
      }
    }
  } catch {
    // Fall back to stored session JWT below if token endpoint fails.
  }
  return getStoredNeonJwt();
}

export async function verifyNeonAuthSession(jwt) {
  if (!functionApiUrl || !jwt) return null;
  const res = await fetch(`${functionApiUrl}/api/auth/session`, {
    headers: { Authorization: `Bearer ${jwt}` },
  });
  if (!res.ok) return null;
  return res.json();
}

export async function signOutNeon() {
  setStoredNeonJwt(null);
  if (!neonAuthClient) return;
  try {
    await neonAuthClient.signOut();
  } catch {
    // Best-effort remote session sign out.
  }
}

function hydrateCheckinRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({
    ...row,
    created_at: row.created_at instanceof Date ? row.created_at : new Date(row.created_at),
  }));
}

export async function fetchNeonHealth() {
  if (!functionApiUrl) {
    throw new Error('Neon Function API URL is not set');
  }
  const res = await fetch(`${functionApiUrl}/api/health`);
  if (!res.ok) {
    throw new Error(`Health check returned ${res.status}`);
  }
  return res.json();
}

export async function fetchLiveCorridorSealed(stateFilter = 'All') {
  if (!functionApiUrl) {
    throw new Error('Neon Function API URL is not set');
  }
  const params = new URLSearchParams();
  if (stateFilter && stateFilter !== 'All') {
    params.set('state', stateFilter);
  }
  const query = params.toString();
  const res = await fetch(`${functionApiUrl}/api/realtime/live${query ? `?${query}` : ''}`);
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Realtime seal failed (${res.status})`);
  }
  const data = await res.json();
  return {
    ...data,
    initialRows: hydrateCheckinRows(data.initialRows),
  };
}

export async function postLiveCorridorCheckin(payload) {
  if (!functionApiUrl) {
    throw new Error('Neon Function API URL is not set');
  }
  const headers = { 'Content-Type': 'application/json' };
  const jwt = (await fetchNeonBearerJwt()) || getStoredNeonJwt();
  if (jwt) {
    headers.Authorization = `Bearer ${jwt}`;
  }
  const res = await fetch(`${functionApiUrl}/api/realtime/checkin`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Check-in failed (${res.status})`);
  }
  return {
    ...data,
    row: data.row
      ? {
          ...data.row,
          created_at: data.row.created_at instanceof Date ? data.row.created_at : new Date(data.row.created_at),
        }
      : null,
  };
}

export async function fetchNeonAiModels() {
  if (!functionApiUrl) {
    throw new Error('Neon Function API URL is not set');
  }
  const res = await fetch(`${functionApiUrl}/api/ai/models`);
  return res.json();
}
