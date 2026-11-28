import { sha256 } from '../lib/security.js'
import { badRequest, conflict } from '../lib/errors.js'

/**
 * Duplicate-request protection. If a client sends `Idempotency-Key: <key>` with a POST,
 * the first response is saved. A retry with the same key and body gets that response
 * again instead of creating a second record. Reusing a key with a different body is refused.
 */
export async function run(db, { userId, key, route, body }, handler) {
  if (key === undefined) return handler()
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{8,80}$/.test(key)) {
    throw badRequest('Idempotency-Key must be 8–80 letters, digits, "-" or "_".')
  }
  const requestHash = sha256(JSON.stringify({ route, body }))
  const replay = async () => {
    const saved = await db.idempotencyKey.findUnique({ where: { userId_key: { userId, key } } })
    if (!saved) return null
    if (saved.requestHash !== requestHash || saved.route !== route) {
      throw conflict('This Idempotency-Key was already used for a different request.', 'IDEMPOTENCY_KEY_REUSED')
    }
    return { status: saved.responseStatus, body: saved.responseBody, replayed: true }
  }

  const earlier = await replay()
  if (earlier) return earlier
  const result = await handler()
  try {
    await db.idempotencyKey.create({
      data: { userId, key, route, requestHash, responseStatus: result.status, responseBody: result.body },
    })
  } catch (err) {
    // Another request with the same key finished first: return its answer.
    if (err.code === 'P2002') return (await replay()) ?? result
    throw err
  }
  return result
}
