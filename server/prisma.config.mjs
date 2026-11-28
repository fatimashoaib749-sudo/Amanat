import { defineConfig } from 'prisma/config'

// Prisma reads the connection string from DATABASE_URL, loaded from server/.env
// (never committed). Variables already set, such as the test URL that
// scripts/prepare-test-db.js passes in, are not overwritten.
try {
  process.loadEnvFile(new URL('./.env', import.meta.url))
} catch {
  // No .env file: rely on the environment.
}
// A placeholder lets `prisma generate`, which never connects, run without a database.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url: process.env.DATABASE_URL || 'postgresql://unset:unset@localhost:5432/unset',
  },
})
