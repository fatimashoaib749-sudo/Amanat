// Rebuilds the TEST database from the migrations before the test suite runs.
// Without TEST_DATABASE_URL there is nothing to rebuild: each test file starts its own
// embedded PostgreSQL (test/database.js).
// Safety: refuses to touch any database whose name doesn't end in "_test",
// so it can never wipe your development data.
import { spawnSync } from 'node:child_process'

const url = process.env.TEST_DATABASE_URL
if (!url) {
  console.log('TEST_DATABASE_URL is not set: tests use an embedded PostgreSQL (PGlite). See test/database.js.')
  process.exit(0)
}
const name = new URL(url).pathname.replace(/^\//, '')
if (!name.endsWith('_test')) {
  console.error(`\nRefusing to reset "${name}": the test database name must end in "_test".\n`)
  process.exit(1)
}

const result = spawnSync('npx', ['prisma', 'migrate', 'reset', '--force'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, DATABASE_URL: url },
})
process.exit(result.status ?? 1)
