import { NETWORKS, DEFAULT_NETWORK, resolveRules } from '@amanat/shared'

/**
 * Reads settings from environment variables (see server/.env.example).
 * Nothing secret has a default; DATABASE_URL is required by src/index.js, not here,
 * so tests can supply their own.
 */
export function loadConfig(env = process.env) {
  const network = env.CHAIN_NETWORK || DEFAULT_NETWORK
  if (!NETWORKS[network]) throw new Error(`Unknown CHAIN_NETWORK "${network}"`)

  const port = Number(env.PORT || 8787)
  if (!Number.isInteger(port) || port <= 0) throw new Error(`PORT must be a positive integer, got "${env.PORT}"`)

  const nodeEnv = env.NODE_ENV || 'development'
  const corsOrigins = (env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((s) => s.trim()).filter(Boolean)
  const publicOrigin = env.PUBLIC_ORIGIN || corsOrigins[0]
  let publicUrl
  try {
    publicUrl = new URL(publicOrigin)
  } catch {
    throw new Error(`PUBLIC_ORIGIN must be a URL such as http://localhost:5173, got "${publicOrigin}"`)
  }

  const positive = (value, fallback, name) => {
    if (value === undefined || value === '') return fallback
    const n = Number(value)
    if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive integer, got "${value}"`)
    return n
  }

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
    corsOrigins,
    publicOrigin: publicUrl.origin,
    chain: {
      network,
      rpcUrl: env.FUJI_RPC_URL || NETWORKS[network].rpcUrl,
      contractAddress: env.CONTRACT_ADDRESS || null,
    },
    databaseUrl: env.DATABASE_URL || null,
    // The website wallets sign in to: a signed message must name exactly this site and chain.
    siwe: { domain: publicUrl.host, uri: publicUrl.origin, chainId: NETWORKS[network].chainId },
    session: {
      cookieName: 'amanat_session',
      ttlHours: positive(env.SESSION_TTL_HOURS, 7 * 24, 'SESSION_TTL_HOURS'),
      // Secure cookies need HTTPS; local development runs on http://localhost.
      secure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : nodeEnv === 'production',
    },
    rateLimit: {
      perMinute: positive(env.RATE_LIMIT_PER_MINUTE, 300, 'RATE_LIMIT_PER_MINUTE'),
      authPerMinute: positive(env.AUTH_RATE_LIMIT_PER_MINUTE, 10, 'AUTH_RATE_LIMIT_PER_MINUTE'),
    },
    pinataConfigured: Boolean(env.PINATA_JWT),
  }
}
