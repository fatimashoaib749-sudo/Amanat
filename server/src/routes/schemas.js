import { z } from 'zod'
import { normaliseAddress } from '../lib/security.js'
import { PASSWORD_MAX } from '../services/passwords.js'

/** Request body validators shared by the routes. Every incoming body is parsed with one of these. */
export const address = z
  .string()
  .transform((v, ctx) => {
    const a = normaliseAddress(v)
    if (!a) ctx.addIssue({ code: 'custom', message: 'Must be a wallet address (0x followed by 40 hex characters).' })
    return a ?? z.NEVER
  })

export const email = z.string().trim().max(254).pipe(z.email({ message: 'Must be a valid email address.' }))
// Length rules (12–128) are checked by the password service so they live in one place.
export const password = z.string().max(PASSWORD_MAX)
export const displayName = z.string().trim().min(1).max(80)
export const reason = z.string().trim().min(3, 'Give a short reason.').max(500)
export const siweSigned = z.object({ message: z.string().min(1).max(2000), signature: z.string().regex(/^0x[0-9a-fA-F]+$/).max(1000) })
export const token = z.string().regex(/^[0-9a-f]{64}$/, 'Invalid token.')
export const uuid = z.uuid()
