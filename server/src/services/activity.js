/**
 * The activity log: who did what, to which record, when (docs/PHASE2_DESIGN.md §5.1).
 * Call record() inside the same database transaction as the change it describes,
 * so a change and its log entry are saved together or not at all.
 * The table is append-only: the database rejects UPDATE, DELETE and TRUNCATE.
 */
export async function record(db, { actor, action, entityType, entityId, before, after, requestId }) {
  await db.activityLog.create({
    data: {
      actorUserId: actor?.userId ?? null,
      actorWallet: actor?.wallet ?? null,
      action,
      entityType,
      entityId: String(entityId),
      before: before ?? undefined,
      after: after ?? undefined,
      requestId: requestId ?? null,
    },
  })
}

export async function list(db, { entityType, entityId, actorUserId, cursor, limit = 50 }) {
  const take = Math.min(Math.max(limit, 1), 100)
  const rows = await db.activityLog.findMany({
    where: {
      ...(entityType ? { entityType } : {}),
      ...(entityId ? { entityId } : {}),
      ...(actorUserId ? { actorUserId } : {}),
      ...(cursor ? { id: { lt: BigInt(cursor) } } : {}),
    },
    orderBy: { id: 'desc' },
    take: take + 1,
  })
  const page = rows.slice(0, take)
  return {
    data: page.map((r) => ({
      id: r.id.toString(),
      actorUserId: r.actorUserId,
      actorWallet: r.actorWallet,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      before: r.before,
      after: r.after,
      requestId: r.requestId,
      createdAt: r.createdAt.toISOString(),
    })),
    nextCursor: rows.length > take ? page[page.length - 1].id.toString() : null,
  }
}
