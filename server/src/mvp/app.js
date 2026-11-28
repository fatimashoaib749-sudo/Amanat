import { randomUUID } from 'node:crypto'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import { errorHandler } from '../lib/errors.js'
import { CHAIN_LABEL, connect, deploy, loadArtifact, read, revertReason } from './chain.js'
import { amount } from './service.js'
import { openStore } from './store.js'
import { openMysqlStore } from './store-mysql.js'
import { seedDemo } from './seed.js'
import demoRoutes from './routes.js'

/**
 * Hackathon demo API: the real Amanat contract on a local Hardhat test chain, plus a
 * small JSON file for titles and descriptions. No database, no real network, no real money.
 */
const AMOUNT_FIELDS = new Set(['amount', 'totalDonated', 'weight', 'freezeVotes', 'snapshotTotal', 'refundPool', 'goal'])

/** Plain-language explanations of the contract's refusals. */
const REASONS = {
  OrganisationNotApproved: 'The organisation is not approved (or is suspended) in the contract.',
  AlreadyRegistered: 'This wallet is already registered as an organisation.',
  InvalidOrgStatus: 'The organisation is not in a state that allows this.',
  ExceedsGoal: 'This donation would go past the campaign goal. Donate at most the remaining amount.',
  ZeroDonation: 'A donation must be more than zero.',
  FundingClosed: 'The funding deadline has passed.',
  CampaignNotActive: 'The campaign is no longer active (completed, refundable, or past a deadline).',
  NotCampaignOrganisation: 'Only the organisation that runs this campaign can do this.',
  InsufficientLockedFunds: 'Not enough money is locked yet to cover this milestone.',
  MilestoneNotAwaitingProof: 'This milestone already has proof under objection, or is finished.',
  NoProofPending: 'There is no proof waiting for this milestone (or it was frozen).',
  ObjectionWindowOpen: 'The objection window is still open. Releases happen after it closes.',
  ObjectionWindowClosed: 'The objection window has closed.',
  NotEligibleToVote: 'Only donors who gave before the proof was submitted can object.',
  AlreadyVoted: 'This donor has already objected in this round.',
  FundsAlreadyReleased: 'Money has already been released, so the campaign can no longer be cancelled.',
  NotRefundable: 'Refunds open only after cancellation, a second freeze, or a missed deadline.',
  NothingToClaim: 'There is nothing to claim for this account.',
  InvalidDestination: 'A destination can’t be empty, the contract, or the organisation’s own wallet.',
  InvalidDeadlines: 'The deadlines are invalid (past, out of order, or more than two years ahead).',
  InvalidObjectionWindow: 'The objection window is shorter than the platform minimum or longer than a year.',
  InvalidMilestoneCount: 'A campaign needs 1–20 milestones.',
  InvalidMilestoneAmount: 'Every milestone amount must be more than zero.',
  EnforcedPause: 'Donations are paused by the admin.',
}

function shapeArgs(args) {
  const out = {}
  for (const [k, v] of Object.entries(args ?? {})) {
    if (typeof v === 'bigint') out[k] = AMOUNT_FIELDS.has(k) ? amount(v) : v.toString()
    else if (typeof v === 'string' && /^0x[0-9a-fA-F]{40}$/.test(v)) out[k] = v.toLowerCase()
    else out[k] = v
  }
  return out
}

export async function buildDemoApp({ rpcUrl, storeFile, mysqlUrl, rules, seed = true, corsOrigins, logger = false }) {
  const ctx = await connect(rpcUrl)
  ctx.artifact = loadArtifact()
  // MySQL when MYSQL_URL is set (browsable in VS Code); otherwise a small JSON file.
  ctx.store = mysqlUrl ? await openMysqlStore(mysqlUrl) : openStore(storeFile)

  // Reuse the deployed contract if it is still on this chain; otherwise deploy a fresh one
  // (the local chain forgets everything when it restarts).
  const genesis = (await ctx.pub.getBlock({ blockNumber: 0n })).hash
  const known = ctx.store.data.contractAddress
  const stillThere = known && ctx.store.data.genesisHash === genesis && (await ctx.pub.getCode({ address: known }))
  let deployedNow = false
  if (stillThere) {
    ctx.address = known
  } else {
    ctx.address = await deploy(ctx, { minObjectionWindow: rules.objectionWindowSeconds.demo, freezeThresholdBps: rules.freezeThresholdBps })
    await ctx.store.reset({ contractAddress: ctx.address, genesisHash: genesis })
    deployedNow = true
  }

  const blockTimes = new Map()
  let recorded = 0
  ctx.events = async () => {
    const logs = await ctx.pub.getContractEvents({ address: ctx.address, abi: ctx.artifact.abi, fromBlock: 0n })
    const rows = []
    for (const log of logs) {
      if (!blockTimes.has(log.blockNumber)) blockTimes.set(log.blockNumber, Number((await ctx.pub.getBlock({ blockNumber: log.blockNumber })).timestamp))
      const args = shapeArgs(log.args)
      rows.push({
        type: log.eventName,
        campaignId: args.campaignId !== undefined ? Number(args.campaignId) : null,
        args,
        txHash: log.transactionHash.toLowerCase(),
        blockNumber: Number(log.blockNumber),
        logIndex: log.logIndex,
        at: new Date(blockTimes.get(log.blockNumber) * 1000).toISOString(),
        chain: CHAIN_LABEL,
      })
    }
    // Copy only events not copied yet (events are append-only on the chain).
    if (rows.length > recorded) {
      await ctx.store.recordEvents(rows.slice(recorded))
      recorded = rows.length
    }
    return rows
  }

  if (seed && deployedNow) await seedDemo(ctx)

  const app = Fastify({ logger, genReqId: () => randomUUID() })
  app.decorate('demo', ctx)
  app.addHook('onClose', () => ctx.store.close())
  // Accept `Content-Type: application/json` with an empty body (common for action
  // buttons such as "object" or "release"); bad JSON is still a 400.
  app.removeContentTypeParser('application/json')
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (request, body, done) => {
    if (body.trim() === '') return done(null, undefined)
    try {
      done(null, JSON.parse(body))
    } catch {
      done(Object.assign(new Error('The request body is not valid JSON.'), { statusCode: 400, code: 'INVALID_JSON' }))
    }
  })
  app.setErrorHandler((err, request, reply) => {
    const reason = revertReason(err)
    if (reason) {
      return reply.status(422).send({
        error: {
          code: reason.name,
          message: REASONS[reason.name] ?? 'The contract refused this action.',
          details: reason.args?.length ? reason.args.map((a) => (typeof a === 'bigint' ? a.toString() : a)) : undefined,
          source: 'contract',
          requestId: request.id,
        },
      })
    }
    return errorHandler(err, request, reply)
  })
  app.setNotFoundHandler((request, reply) => reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'No such endpoint.', requestId: request.id } }))
  await app.register(cors, { origin: corsOrigins ?? ['http://localhost:5173', 'http://127.0.0.1:5173'] })

  app.get('/health', async () => ({
    status: 'ok',
    mode: 'hackathon-demo',
    storage: ctx.store.kind === 'mysql' ? `mysql (${ctx.store.database})` : 'json file',
    contract: ctx.address,
    campaigns: Number(await read(ctx, 'campaignCount')),
    chain: CHAIN_LABEL,
  }))
  await app.register(demoRoutes, { prefix: '/api/v1' })
  return app
}
