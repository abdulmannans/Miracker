import { createClient, type Client } from '@libsql/client'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

let connection: Promise<Client> | undefined
export const isLocal = () => !useRuntimeConfig().mirackerDbUrl

async function connect() {
  const { mirackerDbUrl: url, mirackerDbToken: authToken } = useRuntimeConfig()
  let db: Client
  if (url || authToken) {
    if (process.env.MIRACKER_LOCAL === '1')
      throw createError({ statusCode: 503, statusMessage: 'Local test mode cannot use a remote database.' })
    if (!authToken || !/^libsql:\/\/miracker(?:-[a-z0-9-]+)?(?:\.[a-z0-9-]+)?\.turso\.io\/?$/.test(url))
      throw createError({ statusCode: 503, statusMessage: 'Check the dedicated Miracker database settings.' })
    db = createClient({ url: url.replace('libsql:', 'https:'), authToken })
  } else {
    if ((!import.meta.dev && process.env.MIRACKER_LOCAL !== '1') || process.env.NETLIFY)
      throw createError({ statusCode: 503, statusMessage: 'Miracker needs a dedicated Turso database.' })
    const dir = resolve('data')
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    db = createClient({ url: pathToFileURL(resolve(dir, 'miracker.db')).href })
  }
  const existing = await db.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_*' AND name NOT GLOB 'miracker_*' LIMIT 1",
  )
  if (existing.rows.length)
    throw createError({ statusCode: 503, statusMessage: 'Use a new, empty Miracker database.' })
  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS miracker_users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password_hash TEXT, google_subject TEXT UNIQUE, profile TEXT,
      CHECK((password_hash IS NULL) <> (google_subject IS NULL))
    );
    CREATE TABLE IF NOT EXISTS miracker_sessions (
      token_hash TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES miracker_users(id), expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS miracker_expiry ON miracker_sessions(expires);
    CREATE TABLE IF NOT EXISTS miracker_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS miracker_support (
      id TEXT PRIMARY KEY, created INTEGER NOT NULL, email TEXT NOT NULL,
      topic TEXT NOT NULL, message TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS miracker_challenges (nonce TEXT PRIMARY KEY, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS miracker_entries (
      owner TEXT NOT NULL REFERENCES miracker_users(id), entry_key TEXT NOT NULL, record TEXT NOT NULL,
      batch TEXT, created INTEGER NOT NULL, PRIMARY KEY(owner, entry_key)
    );
    CREATE INDEX IF NOT EXISTS miracker_batch ON miracker_entries(owner,batch);
    CREATE TABLE IF NOT EXISTS miracker_daily (
      owner TEXT NOT NULL REFERENCES miracker_users(id), day TEXT NOT NULL, kind TEXT NOT NULL,
      value TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(owner,day,kind)
    );
    CREATE TABLE IF NOT EXISTS miracker_push (
      endpoint TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES miracker_users(id),
      session TEXT NOT NULL, subscription TEXT NOT NULL, last_sent TEXT
    );
    CREATE INDEX IF NOT EXISTS miracker_push_session ON miracker_push(session);
    CREATE TABLE IF NOT EXISTS miracker_checkins (
      owner TEXT NOT NULL REFERENCES miracker_users(id), day TEXT NOT NULL, task TEXT NOT NULL, amount INTEGER NOT NULL,
      PRIMARY KEY(owner,day,task)
    );
  `)
  return db
}
export function database() {
  connection ??= connect().catch((error) => {
    connection = undefined
    if (error.statusCode === 503) throw error
    throw createError({ statusCode: 503, statusMessage: 'Could not connect to the Miracker database.' })
  })
  return connection
}
