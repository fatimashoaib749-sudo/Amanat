import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { citext } from '@electric-sql/pglite/contrib/citext'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'

/**
 * The database the tests use.
 *
 * - If TEST_DATABASE_URL is set (server/.env), tests use that real PostgreSQL database,
 *   which scripts/prepare-test-db.js has just rebuilt from the migrations.
 * - Otherwise each test file starts its own embedded PostgreSQL (PGlite: PostgreSQL
 *   compiled to WebAssembly), applies the same migration files, and throws it away
 *   afterwards. Nothing is installed and no password is needed.
 */
const MIGRATIONS = fileURLToPath(new URL('../prisma/migrations/', import.meta.url))

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer()
    s.once('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => resolve(port))
    })
  })
}

export async function startTestDatabase() {
  if (process.env.TEST_DATABASE_URL) {
    return { kind: 'postgres', url: process.env.TEST_DATABASE_URL, stop: async () => {} }
  }
  const db = await PGlite.create({ extensions: { citext } })
  const dirs = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^\d+_/.test(d.name))
    .map((d) => d.name)
    .sort()
  for (const dir of dirs) await db.exec(readFileSync(join(MIGRATIONS, dir, 'migration.sql'), 'utf8'))

  const port = await freePort()
  const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1' })
  await server.start()
  return {
    kind: 'pglite',
    url: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
    stop: async () => {
      await server.stop()
      await db.close()
    },
  }
}
