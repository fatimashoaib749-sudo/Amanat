import { z } from 'zod'
import * as users from '../services/users.js'
import * as roles from '../services/roles.js'
import * as activity from '../services/activity.js'
import * as idempotency from '../services/idempotency.js'
import { actorOf, requirePermission } from '../auth/guard.js'
import { badRequest } from '../lib/errors.js'
import * as S from './schemas.js'

/** Admin tools: accounts, roles and the activity log. Auditors may read the activity log. */
export default async function adminRoutes(app) {
  const { prisma: db } = app

  app.get('/admin/users', async (request) => {
    requirePermission(request, 'users:read')
    const q = z.object({ q: z.string().max(100).optional() }).parse(request.query)
    return { data: await users.search(db, q) }
  })

  app.patch('/admin/users/:id/status', async (request) => {
    requirePermission(request, 'users:suspend')
    const { id } = z.object({ id: S.uuid }).parse(request.params)
    const body = z.object({ status: z.enum(['active', 'suspended']), reason: S.reason }).strict().parse(request.body)
    const user = await users.setStatus(db, { actor: actorOf(request), userId: id, ...body, requestId: request.id })
    return { user: users.publicUser(user) }
  })

  app.get('/admin/roles', async (request) => {
    requirePermission(request, 'roles:read')
    const q = z.object({ includeRevoked: z.enum(['true', 'false']).optional() }).parse(request.query)
    return { data: await roles.list(db, { includeRevoked: q.includeRevoked === 'true' }) }
  })

  app.post('/admin/roles', async (request, reply) => {
    const auth = requirePermission(request, 'roles:grant')
    const body = z
      .object({
        role: z.enum(['admin', 'auditor']),
        reason: S.reason,
        userId: S.uuid.optional(),
        wallet: S.address.optional(),
        email: S.email.optional(),
      })
      .strict()
      .parse(request.body)
    const targets = ['userId', 'wallet', 'email'].filter((k) => body[k])
    if (targets.length !== 1) throw badRequest('Identify the account by exactly one of userId, wallet or email.')

    const result = await idempotency.run(
      db,
      { userId: auth.userId, key: request.headers['idempotency-key'], route: 'POST /admin/roles', body },
      async () => {
        const grant = await roles.grant(db, {
          actor: actorOf(request),
          target: { userId: body.userId, wallet: body.wallet, email: body.email },
          role: body.role,
          reason: body.reason,
          requestId: request.id,
        })
        return { status: 201, body: { grant } }
      },
    )
    if (result.replayed) reply.header('Idempotent-Replayed', 'true')
    reply.status(result.status)
    return result.body
  })

  app.delete('/admin/roles/:id', async (request) => {
    requirePermission(request, 'roles:revoke')
    const { id } = z.object({ id: S.uuid }).parse(request.params)
    const body = z.object({ reason: S.reason }).strict().parse(request.body ?? {})
    return { grant: await roles.revoke(db, { actor: actorOf(request), grantId: id, reason: body.reason, requestId: request.id }) }
  })

  app.get('/admin/activity', async (request) => {
    requirePermission(request, 'activity:read')
    const q = z
      .object({
        entityType: z.string().max(40).optional(),
        entityId: z.string().max(80).optional(),
        actorUserId: S.uuid.optional(),
        cursor: z.string().regex(/^\d+$/).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      })
      .parse(request.query)
    return activity.list(db, q)
  })
}
