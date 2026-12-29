// The only backend: /api/sync, a small store for study progress shared between devices.
// Everything else is the app itself (the built files in dist/).
//
// Each device pushes its changes and pulls everything newer than its cursor in one request.
// Rows are keyed (kind, id); a newer updatedAt wins. Every write gets a new sequence number,
// so a device only has to remember the last number it has seen.
//
// Logins: the site sits behind Cloudflare Access. Each person signs in with their own email and a
// one-time code; requests must carry a valid Access token for ACCESS_AUD from ACCESS_TEAM_DOMAIN.
// Every row belongs to the email in that token, so each person only ever sees their own progress.
// Without those settings sync stays switched off (the app keeps working on its own).
// SYNC_DEV=1 (only in .dev.vars) allows local testing; the X-Dev-User header then picks the user.

interface D1Result<T> {
  results: T[]
}
interface D1Prepared {
  bind(...values: unknown[]): D1Prepared
  all<T>(): Promise<D1Result<T>>
  run(): Promise<unknown>
}
interface D1Database {
  prepare(sql: string): D1Prepared
  batch(statements: D1Prepared[]): Promise<unknown[]>
}
interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> }
  DB: D1Database
  ACCESS_TEAM_DOMAIN?: string
  ACCESS_AUD?: string
  SYNC_DEV?: string
}

export interface SyncItem {
  kind: string
  id: string
  body: string
  updatedAt: number
  deviceId: string
}

const KINDS = new Set(['review', 'intro', 'settings', 'note'])
const MAX_PUSH = 500
const PAGE = 1000

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname !== '/api/sync') return env.ASSETS.fetch(req)
    if (req.method !== 'POST') return json({ error: 'method' }, 405)

    const auth = await checkAccess(req, env)
    if (auth === 'off') return json({ error: 'not-configured' }, 503)
    if (auth === 'denied') return json({ error: 'denied' }, 403)
    const user = auth.email

    let input: { since?: unknown; push?: unknown }
    try {
      input = await req.json()
    } catch {
      return json({ error: 'bad-json' }, 400)
    }
    const since = Number(input.since ?? 0)
    const push = Array.isArray(input.push) ? input.push : []
    if (!Number.isFinite(since) || since < 0 || push.length > MAX_PUSH) return json({ error: 'bad-request' }, 400)
    const items: SyncItem[] = []
    for (const p of push as Partial<SyncItem>[]) {
      if (!p || typeof p.kind !== 'string' || !KINDS.has(p.kind)) return json({ error: 'bad-kind' }, 400)
      if (typeof p.id !== 'string' || !p.id || p.id.length > 200) return json({ error: 'bad-id' }, 400)
      if (typeof p.body !== 'string' || p.body.length > 65_536) return json({ error: 'bad-body' }, 400)
      if (typeof p.updatedAt !== 'number' || !Number.isFinite(p.updatedAt)) return json({ error: 'bad-time' }, 400)
      if (typeof p.deviceId !== 'string' || p.deviceId.length > 100) return json({ error: 'bad-device' }, 400)
      items.push(p as SyncItem)
    }

    await ensureSchema(env.DB)
    if (items.length) await save(env.DB, user, items)

    const { results } = await env.DB.prepare(
      'SELECT kind, id, body, updated_at AS updatedAt, device_id AS deviceId, seq FROM items WHERE user = ? AND seq > ? ORDER BY seq LIMIT ?',
    )
      .bind(user, since, PAGE)
      .all<SyncItem & { seq: number }>()
    const cursor = results.length ? results[results.length - 1].seq : since
    return json({ user, items: results.map(({ seq: _seq, ...r }) => r), cursor, more: results.length === PAGE })
  },
}

let schemaReady = false
async function ensureSchema(db: D1Database) {
  if (schemaReady) return
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS items (
      user TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL,
      updated_at INTEGER NOT NULL, device_id TEXT NOT NULL, seq INTEGER NOT NULL,
      PRIMARY KEY (user, kind, id))`),
    db.prepare('CREATE INDEX IF NOT EXISTS items_user_seq ON items (user, seq)'),
    db.prepare('CREATE TABLE IF NOT EXISTS counter (k INTEGER PRIMARY KEY, n INTEGER NOT NULL)'),
    db.prepare('INSERT OR IGNORE INTO counter (k, n) VALUES (1, 0)'),
  ])
  schemaReady = true
}

/** One transaction: reserve N sequence numbers, then upsert each item (newer updatedAt wins). */
async function save(db: D1Database, user: string, items: SyncItem[]) {
  const n = items.length
  const upsert = `INSERT INTO items (user, kind, id, body, updated_at, device_id, seq)
    VALUES (?, ?, ?, ?, ?, ?, (SELECT n FROM counter WHERE k = 1) - ?)
    ON CONFLICT (user, kind, id) DO UPDATE SET
      body = excluded.body, updated_at = excluded.updated_at, device_id = excluded.device_id, seq = excluded.seq
    WHERE excluded.updated_at > items.updated_at`
  await db.batch([
    db.prepare('UPDATE counter SET n = n + ? WHERE k = 1').bind(n),
    ...items.map((it, i) => db.prepare(upsert).bind(user, it.kind, it.id, it.body, it.updatedAt, it.deviceId, n - 1 - i)),
  ])
}

/* ---------- Cloudflare Access token check ---------- */

type Jwk = JsonWebKey & { kid: string }
let keys: { at: number; list: Jwk[] } | null = null

async function checkAccess(req: Request, env: Env): Promise<{ email: string } | 'off' | 'denied'> {
  if (env.SYNC_DEV === '1') return { email: (req.headers.get('X-Dev-User') || 'dev@localhost').toLowerCase() }
  const team = env.ACCESS_TEAM_DOMAIN?.replace(/^https?:\/\//, '').replace(/\/$/, '')
  const aud = env.ACCESS_AUD
  if (!team || !aud) return 'off'
  const token = req.headers.get('Cf-Access-Jwt-Assertion')
  if (!token) return 'denied'
  try {
    const [h, p, s] = token.split('.')
    const header = JSON.parse(b64text(h)) as { kid?: string; alg?: string }
    const claims = JSON.parse(b64text(p)) as { aud?: string | string[]; exp?: number; iss?: string; email?: string }
    if (header.alg !== 'RS256') return 'denied'
    const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
    if (!auds.includes(aud)) return 'denied'
    if (!claims.exp || claims.exp * 1000 < Date.now()) return 'denied'
    if (claims.iss !== `https://${team}`) return 'denied'
    if (!claims.email) return 'denied'
    const jwk = await findKey(team, header.kid)
    if (!jwk) return 'denied'
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64bytes(s), new TextEncoder().encode(`${h}.${p}`))
    return ok ? { email: claims.email.toLowerCase() } : 'denied'
  } catch {
    return 'denied'
  }
}

async function findKey(team: string, kid: string | undefined): Promise<Jwk | undefined> {
  const fresh = keys && Date.now() - keys.at < 3_600_000
  let hit = fresh ? keys!.list.find((k) => k.kid === kid) : undefined
  if (!hit) {
    const r = await fetch(`https://${team}/cdn-cgi/access/certs`)
    const data = (await r.json()) as { keys: Jwk[] }
    keys = { at: Date.now(), list: data.keys }
    hit = data.keys.find((k) => k.kid === kid)
  }
  return hit
}

function b64bytes(s: string) {
  const bin = atob(
    s
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(s.length / 4) * 4, '='),
  )
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}
const b64text = (s: string) => new TextDecoder().decode(b64bytes(s))
