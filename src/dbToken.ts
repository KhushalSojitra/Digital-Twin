interface CachedToken {
  token: string
  expiresAt: number
}

const REFRESH_MARGIN_MS = 60_000

let cached: CachedToken | null = null
let inflight: Promise<string | null> | null = null
/** Bumped when the signed-in user changes, so a token requested for the previous user is never kept. */
let generation = 0
let lastFailure: string | null = null
/** After a refusal the server is left alone for a while: half a minute, then longer each time, at most 10 minutes. */
let failures = 0
let waitUntil = 0

async function requestToken(): Promise<string | null> {
  const requestedFor = generation
  try {
    const response = await fetch('/api/db-token', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
    if (!response.ok) {
      const failure = (await response.json().catch(() => ({}))) as { error?: unknown }
      lastFailure = typeof failure.error === 'string' ? failure.error : `Database access was refused (${response.status}).`
      return null
    }
    const body = (await response.json()) as { data?: { token?: unknown; expiresAt?: unknown } }
    const token = body.data?.token
    const expiresAt = body.data?.expiresAt
    if (typeof token !== 'string' || typeof expiresAt !== 'number') {
      lastFailure = 'The server returned an unreadable database access token.'
      return null
    }
    if (requestedFor !== generation) return getDbToken()
    cached = { token, expiresAt }
    lastFailure = null
    return token
  } catch {
    lastFailure = 'The server could not be reached to authorise database access.'
    return null
  }
}

/** Why the most recent token request failed, or null when it succeeded. */
export function getDbTokenFailure(): string | null {
  return lastFailure
}

/** The session answer already carries a token, so a page load needs no extra call for it. */
export function setDbToken(token: string, expiresAt: number): void {
  cached = { token, expiresAt }
  lastFailure = null
  failures = 0
  waitUntil = 0
}

let signedIn: boolean | null = null
let known: () => void = () => undefined
const sessionKnown = new Promise<void>((resolve) => { known = resolve })
/** The session check answered. Until then nobody asks for a token, and without a signed-in user nobody asks at all. */
export function setSignedIn(value: boolean | null): void {
  signedIn = value
  known()
}

/** The person pressed Retry: ask again now. */
export function retryDbToken(): void {
  waitUntil = 0
}

/** Short-lived read-only database token for the signed-in user, or null when signed out. Shared across callers. */
export async function getDbToken(): Promise<string | null> {
  await sessionKnown
  if (signedIn === false) return null
  if (cached && cached.expiresAt - Date.now() > REFRESH_MARGIN_MS) return cached.token
  if (Date.now() < waitUntil) return null
  inflight ??= requestToken().then((token) => {
    if (token) failures = 0
    else waitUntil = Date.now() + Math.min(600_000, 30_000 * 2 ** failures++)
    return token
  }).finally(() => {
    inflight = null
  })
  return inflight
}

/** Forget the token when the signed-in user changes so the next read uses the new session. */
export function clearDbToken(): void {
  cached = null
  inflight = null
  generation += 1
  failures = 0
  waitUntil = 0
}
