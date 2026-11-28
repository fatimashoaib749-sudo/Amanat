import { fileURLToPath } from 'node:url'
import { loadConfig } from '../config.js'
import { buildDemoApp } from './app.js'

/** Starts the hackathon demo API. Expects a local Hardhat node (scripts/demo.js starts one). */
const config = loadConfig()
const app = await buildDemoApp({
  rpcUrl: process.env.DEMO_RPC_URL || 'http://127.0.0.1:8545',
  mysqlUrl: process.env.MYSQL_URL || null,
  storeFile: process.env.DEMO_STORE_FILE || fileURLToPath(new URL('../../data/demo-store.json', import.meta.url)),
  rules: config.rules,
  seed: process.env.DEMO_SEED !== 'false',
  corsOrigins: config.corsOrigins,
  logger: { level: 'info' },
})

await app.listen({ host: config.host, port: config.port })
app.log.info(`Amanat demo API on http://${config.host}:${config.port}  (local simulated chain, contract ${app.demo.address})`)
