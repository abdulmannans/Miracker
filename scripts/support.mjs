// Operator-only. No support messages or inbox credentials are served to the browser.
import { createClient } from '@libsql/client'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
const [action = 'list', id, confirm] = process.argv.slice(2)
const env = parseEnv(readFileSync('.env', 'utf8'))
const url = env.NUXT_MIRACKER_DB_URL
if (
  !/^libsql:\/\/miracker(?:-[a-z0-9-]+)?(?:\.[a-z0-9-]+)?\.turso\.io\/?$/.test(url) ||
  !env.NUXT_MIRACKER_DB_TOKEN
)
  throw Error('Set the Miracker database in .env first.')
const db = createClient({ url: url.replace('libsql:', 'https:'), authToken: env.NUXT_MIRACKER_DB_TOKEN })
try {
  if (action === 'list') {
    const { rows } = await db.execute('SELECT id,created,topic FROM miracker_support ORDER BY created DESC')
    console.table(
      rows.map((r) => ({ id: r.id, received: new Date(Number(r.created)).toISOString(), topic: r.topic })),
    )
  } else if (action === 'read' && id) {
    const { rows } = await db.execute({
      sql: 'SELECT email,topic,message FROM miracker_support WHERE id=?',
      args: [id],
    })
    console.log(rows[0] ? JSON.stringify(rows[0], null, 2) : 'No matching request.')
  } else if (action === 'close' && id && confirm === '--confirm') {
    const r = await db.execute({ sql: 'DELETE FROM miracker_support WHERE id=?', args: [id] })
    console.log(r.rowsAffected === 1 ? 'Request permanently removed.' : 'No matching request.')
  } else throw Error('Use list, read <id>, or close <id> --confirm')
} finally {
  db.close()
}
