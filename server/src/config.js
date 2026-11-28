import { NETWORKS, DEFAULT_NETWORK, resolveRules } from '@amanat/shared'

/**
 * Reads settings from environment variables (see server/.env.example).
 * Values that later phases need are allowed to be empty for now; each phase
 * makes its own settings required when it starts using them.
 */
export function loadConfig(env = process.env) {
  const network = env.CHAIN_NETWORK || DEFAULT_NETWORK
  if (!NETWORKS[network]) throw new Error(`Unknown CHAIN_NETWORK "${network}"`)

  const port = Number(env.PORT || 8787)
  if (!Number.isInteger(port) || port <= 0) throw new Error(`PORT must be a positive integer, got "${env.PORT}"`)

  const nodeEnv = env.NODE_ENV || 'development'

  // Owner-approved rule values (F2, F4); overridable for local testing (see .env.example).
  // Phase 3 will read the live values from the deployed contract instead.
  const rules = resolveRules({
    profile: env.RULES_PROFILE || (nodeEnv === 'production' ? 'production' : 'demo'),
    objectionWindowProductionSeconds: env.OBJECTION_WINDOW_PRODUCTION_SECONDS,
    objectionWindowDemoSeconds: env.OBJECTION_WINDOW_DEMO_SECONDS,
    freezeThresholdBps: env.FREEZE_THRESHOLD_BPS,
  })

  return {
    env: nodeEnv,
    rules,
    host: env.HOST || '127.0.0.1',
    port,
    corsOrigins: (env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
    chain: {
      network,
      rpcUrl: env.FUJI_RPC_URL || NETWORKS[network].rpcUrl,
      contractAddress: env.CONTRACT_ADDRESS || null,
    },
    databaseUrl: env.DATABASE_URL || null,
    pinataConfigured: Boolean(env.PINATA_JWT),
    sessionSecretSet: Boolean(env.SESSION_SECRET),
  }
}
