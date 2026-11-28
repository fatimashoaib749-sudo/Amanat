import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

/** A random token for sessions, nonces and email links (hex, `bytes` × 2 characters). */
export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('hex')
}

export function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

/** Compares two strings in constant time, so the comparison can't leak how much matched. */
export function safeEqual(a, b) {
  const x = Buffer.from(String(a))
  const y = Buffer.from(String(b))
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Lowercase 0x address, or null if it isn't a well-formed address. */
export function normaliseAddress(value) {
  if (typeof value !== 'string') return null
  const v = value.trim().toLowerCase()
  return /^0x[0-9a-f]{40}$/.test(v) ? v : null
}
