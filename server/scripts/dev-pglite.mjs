// Runs the API's database as an embedded PostgreSQL (PGlite) over a TCP socket,
// for local development when no PostgreSQL server is installed.
//
//   node scripts/dev-pglite.mjs
//
// Prints the DATABASE_URL to use, then keeps running until Ctrl+C. Data is in memory
// and migrations are applied on every start, so it is a throwaway development database.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { citext } from '@electric-sql/pglite/contrib/citext'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'

const port = Number(process.env.PGLITE_PORT || 5433)
const MIGRATIONS = fileURLToPath(new URL('../prisma/migrations/', import.meta.url))

const db = await PGlite.create({ extensions: { citext } })
const dirs = readdirSync(MIGRATIONS, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^\d+_/.test(d.name))
  .map((d) => d.name)
  .sort()
for (const dir of dirs) await db.exec(readFileSync(join(MIGRATIONS, dir, 'migration.sql'), 'utf8'))

const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 10 })
await server.start()

console.log(`Embedded PostgreSQL (PGlite) listening on 127.0.0.1:${port}`)
console.log(`DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:${port}/postgres`)

async function shutdown() {
  await server.stop()
  await db.close()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
