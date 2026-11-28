import { z } from 'zod'
import { keccak256, toHex } from 'viem'
import * as svc from './service.js'
import { CHAIN_LABEL, advanceTime, read, send } from './chain.js'
import { badRequest, forbidden, notFound, unauthorized } from '../lib/errors.js'

/**
 * Hackathon demo API (/api/v1). Authentication is deliberately simple: the caller picks
 * a demo account with the `X-Demo-Account` header (see GET /demo/accounts). The server
 * checks that account's role, and the contract then enforces every rule again.
 */
const DOMAINS = ['flood', 'food', 'medical', 'education', 'zakat', 'qarz']
const avax = z.union([z.string(), z.number()])
const hex32 = z.string().regex(/^0x[0-9a-fA-F]{64}$/)
const idParam = z.object({ id: z.coerce.number().int().positive() })

function persona(ctx, request, roles) {
  const id = request.headers['x-demo-account']
  if (!id) throw unauthorized('Choose a demo account with the X-Demo-Account header (see GET /api/v1/demo/accounts).', 'DEMO_ACCOUNT_REQUIRED')
  const p = ctx.personas.find((x) => x.id === id)
  if (!p) throw badRequest(`Unknown demo account "${id}".`)
  if (roles && !roles.includes(p.role)) throw forbidden(`The "${id}" account is a ${p.role}; this needs: ${roles.join(' or ')}.`)
  return p
}

const done = (reply, status, body, tx) => {
  reply.status(status)
  return { ...body, ...(tx ? { transaction: { ...tx, chain: CHAIN_LABEL } } : {}) }
}

export default async function demoRoutes(app) {
  const ctx = app.demo

  // ─── Demo helpers ─────────────────────────────────────────────────────────────
  app.get('/demo/accounts', async () => {
    const data = []
    for (const p of ctx.personas) {
      const org = p.role === 'organisation' ? await svc.organisation(ctx, p.address) : null
      data.push({ id: p.id, label: p.label, role: p.role, address: p.address, balance: svc.amount(await ctx.pub.getBalance({ address: p.address })), organisationStatus: org?.status ?? null })
    }
    return { data, contract: ctx.address, chain: CHAIN_LABEL }
  })

  // Only possible because the chain is simulated: skips the 2-minute objection window.
  app.post('/demo/advance-time', async (request) => {
    const { seconds } = z.object({ seconds: z.number().int().min(1).max(365 * 86400) }).parse(request.body)
    await advanceTime(ctx, seconds)
    return { advancedBy: seconds, chainTime: new Date(Number((await ctx.pub.getBlock()).timestamp) * 1000).toISOString(), chain: CHAIN_LABEL }
  })

  app.get('/rules', async () => ({
    minObjectionWindowSeconds: Number(await read(ctx, 'minObjectionWindow')),
    freezeThresholdBps: Number(await read(ctx, 'freezeThresholdBps')),
    contract: ctx.address,
    chain: CHAIN_LABEL,
  }))

  // ─── 1. Organisations ─────────────────────────────────────────────────────────
  app.get('/organisations', async () => ({ data: await svc.organisations(ctx) }))

  app.get('/organisations/:address', async (request) => {
    const address = svc.resolveAddress(ctx, request.params.address)
    const org = await svc.organisation(ctx, address)
    if (!org) throw notFound('That wallet has not registered as an organisation.')
    return { organisation: org }
  })

  app.post('/organisations', async (request, reply) => {
    const p = persona(ctx, request, ['organisation'])
    const body = z.object({ name: z.string().trim().min(1).max(100), about: z.string().max(1000).optional(), city: z.string().max(80).optional(), province: z.string().max(80).optional() }).strict().parse(request.body)
    const tx = await send(ctx, p.id, 'registerOrg', [body.name, ''])
    await ctx.store.update((d) => { d.orgs[p.address] = { about: body.about ?? null, city: body.city ?? null, province: body.province ?? null } })
    return done(reply, 201, { organisation: await svc.organisation(ctx, p.address) }, tx)
  })

  for (const [action, fn] of [['approve', 'approveOrg'], ['suspend', 'suspendOrg']]) {
    app.post(`/admin/organisations/:address/${action}`, async (request, reply) => {
      const p = persona(ctx, request, ['admin'])
      const address = svc.resolveAddress(ctx, request.params.address)
      const tx = await send(ctx, p.id, fn, [address])
      return done(reply, 200, { organisation: await svc.organisation(ctx, address) }, tx)
    })
  }

  // ─── 2 & 4. Campaigns and milestones ──────────────────────────────────────────
  app.get('/campaigns', async (request) => {
    const q = z.object({ domain: z.enum(DOMAINS).optional(), status: z.enum(['active', 'completed', 'refundable']).optional() }).parse(request.query)
    return { data: await svc.campaigns(ctx, q) }
  })

  app.get('/campaigns/:id', async (request) => ({ campaign: await svc.campaign(ctx, idParam.parse(request.params).id) }))

  app.post('/campaigns', async (request, reply) => {
    const p = persona(ctx, request, ['organisation'])
    const body = z
      .object({
        title: z.string().trim().min(3).max(120),
        description: z.string().max(2000).optional(),
        domain: z.enum(DOMAINS).optional(),
        district: z.string().max(80).optional(),
        fundingDays: z.number().positive().max(730),
        completionDays: z.number().positive().max(730),
        objectionWindowSeconds: z.number().int().positive().optional(),
        milestones: z
          .array(z.object({ title: z.string().trim().min(1).max(120), description: z.string().max(1000).optional(), amountAvax: avax, destination: z.string() }).strict())
          .min(1)
          .max(20),
      })
      .strict()
      .parse(request.body)
    if (body.completionDays < body.fundingDays) throw badRequest('completionDays must be on or after fundingDays.')
    const { id, tx } = await svc.createCampaign(ctx, p.id, body)
    return done(reply, 201, { campaign: await svc.campaign(ctx, id) }, tx)
  })

  app.post('/campaigns/:id/cancel', async (request, reply) => {
    const p = persona(ctx, request, ['organisation'])
    const { id } = idParam.parse(request.params)
    const tx = await send(ctx, p.id, 'cancelCampaign', [BigInt(id)])
    return done(reply, 200, { campaign: await svc.campaign(ctx, id) }, tx)
  })

  // ─── 3. Donations ─────────────────────────────────────────────────────────────
  app.post('/campaigns/:id/donations', async (request, reply) => {
    const p = persona(ctx, request, ['donor', 'organisation', 'admin', 'destination'])
    const { id } = idParam.parse(request.params)
    const { amountAvax } = z.object({ amountAvax: avax }).strict().parse(request.body)
    const tx = await send(ctx, p.id, 'donate', [BigInt(id)], svc.parseAvax(amountAvax))
    return done(reply, 201, { campaign: await svc.campaign(ctx, id) }, tx)
  })

  app.get('/campaigns/:id/donations', async (request) => {
    const { id } = idParam.parse(request.params)
    await svc.campaign(ctx, id)
    return svc.ledger(ctx, { campaignId: id, type: 'Donated' })
  })

  // ─── 5. Proof ─────────────────────────────────────────────────────────────────
  app.post('/campaigns/:id/milestones/current/proof', async (request, reply) => {
    const p = persona(ctx, request, ['organisation'])
    const { id } = idParam.parse(request.params)
    // Either the file's own fingerprint (sha256 computed in the browser) or a text note,
    // which is fingerprinted here. Only the 32-byte fingerprint goes on chain.
    const body = z.object({ label: z.string().trim().min(1).max(200), sha256: hex32.optional(), note: z.string().max(2000).optional() }).strict().parse(request.body)
    const proofHash = body.sha256 ?? keccak256(toHex(`${body.label}\n${body.note ?? ''}`))
    const tx = await send(ctx, p.id, 'submitProof', [BigInt(id), proofHash])
    const c = await svc.campaign(ctx, id)
    const m = c.milestones[c.currentMilestone]
    await ctx.store.update((d) => { d.proofs[`${id}:${m.index}:${m.round}`] = { label: body.label, note: body.note ?? null, fingerprintOf: body.sha256 ? 'file (sha256)' : 'label and note (keccak256)' } })
    return done(reply, 201, { milestone: (await svc.campaign(ctx, id)).milestones[m.index] }, tx)
  })

  // ─── 6 & 7. Objections, voting and the threshold ──────────────────────────────
  app.get('/campaigns/:id/milestones/:index/objections', async (request) => {
    const { id, index } = z.object({ id: z.coerce.number().int().positive(), index: z.coerce.number().int().min(0) }).parse(request.params)
    return { objections: await svc.objections(ctx, id, index) }
  })

  app.post('/campaigns/:id/milestones/current/objections', async (request, reply) => {
    const p = persona(ctx, request)
    const { id } = idParam.parse(request.params)
    const c = await svc.campaign(ctx, id)
    if (c.currentMilestone === null) throw badRequest('All milestones are already released.')
    const tx = await send(ctx, p.id, 'voteToFreeze', [BigInt(id)])
    return done(reply, 201, { objections: await svc.objections(ctx, id, c.currentMilestone) }, tx)
  })

  // ─── 8. Release (or the freeze holds) ─────────────────────────────────────────
  app.post('/campaigns/:id/milestones/current/release', async (request, reply) => {
    const p = persona(ctx, request) // anyone may trigger a due release; money only goes to the fixed destination
    const { id } = idParam.parse(request.params)
    const before = await svc.campaign(ctx, id)
    const index = before.currentMilestone
    const tx = await send(ctx, p.id, 'releaseMilestone', [BigInt(id)])
    const after = await svc.campaign(ctx, id)
    return done(reply, 200, { released: after.milestones[index], campaign: after }, tx)
  })

  // Refunds after cancellation, a second freeze, or a missed deadline (contract rules F6).
  app.post('/campaigns/:id/refunds', async (request, reply) => {
    const p = persona(ctx, request)
    const { id } = idParam.parse(request.params)
    const claimable = await read(ctx, 'claimableRefund', [BigInt(id), p.address])
    const tx = await send(ctx, p.id, 'claimRefund', [BigInt(id)])
    return done(reply, 201, { refunded: svc.amount(claimable), campaign: await svc.campaign(ctx, id) }, tx)
  })

  // ─── 9. Public history ────────────────────────────────────────────────────────
  app.get('/ledger', async (request) => {
    const q = z.object({ campaignId: z.coerce.number().int().positive().optional(), type: z.string().max(40).optional(), address: z.string().max(42).optional(), limit: z.coerce.number().int().min(1).max(500).optional() }).parse(request.query)
    return svc.ledger(ctx, q)
  })

  app.get('/transactions/:hash', async (request) => {
    const { hash } = z.object({ hash: hex32 }).parse(request.params)
    const events = (await ctx.events()).filter((e) => e.txHash === hash.toLowerCase())
    if (!events.length) throw notFound('No Amanat transaction with that hash on the local chain.')
    return { txHash: hash.toLowerCase(), events, chain: CHAIN_LABEL }
  })

  app.get('/donors/:address/donations', async (request) => svc.donationsOf(ctx, svc.resolveAddress(ctx, request.params.address)))
}
