// In-memory authenticated API client for MakerForge 2D Studio.
// Holds session Bearer tokens strictly in JS memory (never localStorage/sessionStorage).

let memoryBearerToken: string | null = null;
let memorySessionInfo: {
  sessionId: string;
  clientName: string;
  kind: 'studio' | 'satellite';
  expiresAt: string;
} | null = null;
let handshakeInFlight: Promise<string | null> | null = null;

const blobUrlCache = new Map<string, string>();

export interface AuthSessionSummary {
  sessionId: string;
  clientName: string;
  kind: 'studio' | 'satellite';
  createdAt: string;
  expiresAt: string;
}

export interface AuthStatusPayload {
  ok: boolean;
  bindHost: string;
  port: number;
  corsMode: string;
  currentSession: AuthSessionSummary | null;
  pairedSessions: AuthSessionSummary[];
}

export function getInMemorySession() {
  return {
    authenticated: Boolean(memoryBearerToken),
    session: memorySessionInfo,
  };
}

export function clearInMemoryToken(): void {
  memoryBearerToken = null;
  memorySessionInfo = null;
  for (const url of blobUrlCache.values()) {
    URL.revokeObjectURL(url);
  }
  blobUrlCache.clear();
}

export async function ensureStudioToken(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && memoryBearerToken) {
    return memoryBearerToken;
  }
  if (handshakeInFlight && !forceRefresh) {
    return handshakeInFlight;
  }

  handshakeInFlight = (async () => {
    try {
      const res = await fetch('/api/auth/handshake', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-MakerForge-Client': 'web-studio',
        },
        body: JSON.stringify({ clientName: 'MakerForge Web Studio' }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        session?: typeof memorySessionInfo;
      };
      if (data.ok && typeof data.token === 'string' && data.token.length > 0) {
        memoryBearerToken = data.token;
        memorySessionInfo = data.session ?? null;
        return memoryBearerToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      handshakeInFlight = null;
    }
  })();

  return handshakeInFlight;
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  let token = await ensureStudioToken(false);
  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let res = await fetch(input, { ...init, headers });
  if (res.status === 401) {
    clearInMemoryToken();
    token = await ensureStudioToken(true);
    if (token) {
      const retryHeaders = new Headers(init.headers || {});
      retryHeaders.set('Authorization', `Bearer ${token}`);
      res = await fetch(input, { ...init, headers: retryHeaders });
    }
  }
  return res;
}

export async function fetchAuthenticatedObjectUrl(
  apiUrl: string,
  cacheBust = false
): Promise<string | null> {
  if (!cacheBust && blobUrlCache.has(apiUrl)) {
    return blobUrlCache.get(apiUrl) ?? null;
  }
  try {
    const res = await apiFetch(apiUrl, { cache: 'no-store' });
    if (!res.ok) return null;
    const blob = await res.blob();
    const prev = blobUrlCache.get(apiUrl);
    if (prev) URL.revokeObjectURL(prev);
    const objUrl = URL.createObjectURL(blob);
    blobUrlCache.set(apiUrl, objUrl);
    return objUrl;
  } catch {
    return null;
  }
}

export async function getAuthStatus(): Promise<AuthStatusPayload | null> {
  try {
    const res = await apiFetch('/api/auth/status');
    if (!res.ok) return null;
    return (await res.json()) as AuthStatusPayload;
  } catch {
    return null;
  }
}

export async function createSatellitePairingCode(): Promise<{
  ok: boolean;
  pairingCode?: string;
  expiresAt?: string;
  error?: string;
}> {
  const res = await apiFetch('/api/auth/pairing-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  return (await res.json()) as {
    ok: boolean;
    pairingCode?: string;
    expiresAt?: string;
    error?: string;
  };
}

export async function pairSatelliteWithCode(
  pairingCode: string,
  clientName: string
): Promise<{
  ok: boolean;
  token?: string;
  expiresAt?: string;
  error?: string;
}> {
  const res = await fetch('/api/auth/pair', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pairingCode, clientName }),
  });
  return (await res.json()) as {
    ok: boolean;
    token?: string;
    expiresAt?: string;
    error?: string;
  };
}

export async function revokeSatelliteSession(sessionId?: string): Promise<boolean> {
  const res = await apiFetch('/api/auth/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sessionId ? { sessionId } : { revokeAllSatellites: true }),
  });
  return res.ok;
}
