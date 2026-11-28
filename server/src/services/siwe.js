import { createSiweMessage, parseSiweMessage } from 'viem/siwe'
import { getAddress, verifyMessage } from 'viem'
import { randomToken } from '../lib/security.js'
import { unauthorized } from '../lib/errors.js'

/**
 * Sign-In With Ethereum (EIP-4361). The server writes the exact message, the wallet
 * signs it for free (no transaction, no gas), and the server checks that:
 *  - the message is for this site (domain, URI, chain),
 *  - its nonce was issued by us, for this address and purpose, and is unused and unexpired,
 *  - the signature was made by that address.
 * The nonce is then marked used, so the same signature can never sign in twice.
 */
const NONCE_TTL_MS = 10 * 60 * 1000
const STATEMENT = {
  signin: 'Sign in to Amanat. This does not send a transaction or cost any gas.',
  link: 'Link this wallet to your Amanat account. This does not send a transaction or cost any gas.',
}

const invalid = () => unauthorized('This wallet signature is invalid or has expired. Please sign a new request.', 'SIGNATURE_INVALID')

export async function issueNonce(db, config, { address, purpose }) {
  const nonce = randomToken(16)
  const issuedAt = new Date()
  const expiresAt = new Date(issuedAt.getTime() + NONCE_TTL_MS)
  await db.authNonce.create({ data: { nonce, address, purpose, issuedAt, expiresAt } })
  const message = createSiweMessage({
    address: getAddress(address),
    chainId: config.siwe.chainId,
    domain: config.siwe.domain,
    uri: config.siwe.uri,
    version: '1',
    nonce,
    statement: STATEMENT[purpose],
    issuedAt,
    expirationTime: expiresAt,
  })
  return { nonce, message, expiresAt }
}

/** Returns the signer's lowercase address, or throws 401. Consumes the nonce. */
export async function verifySignedMessage(db, config, { message, signature, purpose }) {
  let parsed
  try {
    parsed = parseSiweMessage(message)
  } catch {
    throw invalid()
  }
  if (!parsed?.address || !parsed.nonce) throw invalid()
  if (parsed.domain !== config.siwe.domain || parsed.uri !== config.siwe.uri) throw invalid()
  if (parsed.chainId !== config.siwe.chainId || parsed.version !== '1') throw invalid()
  const now = new Date()
  if (!parsed.expirationTime || parsed.expirationTime <= now) throw invalid()

  const address = parsed.address.toLowerCase()
  const row = await db.authNonce.findUnique({ where: { nonce: parsed.nonce } })
  if (!row || row.address !== address || row.purpose !== purpose || row.usedAt || row.expiresAt <= now) throw invalid()

  const ok = await verifyMessage({ address: parsed.address, message, signature }).catch(() => false)
  if (!ok) throw invalid()

  // Consume the nonce atomically: if two requests race, only one succeeds.
  const used = await db.authNonce.updateMany({ where: { nonce: parsed.nonce, usedAt: null }, data: { usedAt: now } })
  if (used.count !== 1) throw invalid()
  return address
}
