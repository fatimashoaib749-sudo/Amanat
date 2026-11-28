import { loadConfig } from './config.js'
import { buildApp } from './app.js'
import { createPrisma } from './db/client.js'

const config = loadConfig()
const prisma = createPrisma(config.databaseUrl)
const app = await buildApp(config, { prisma, logger: { level: config.env === 'production' ? 'info' : 'debug' } })
app.addHook('onClose', () => prisma.$disconnect())

try {
  await app.listen({ host: config.host, port: config.port })
} catch (err) {
  app.log.error(err)
  process.exit(1)
}
