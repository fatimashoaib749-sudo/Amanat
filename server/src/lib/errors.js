import { ZodError } from 'zod'

/**
 * An error the API reports to the client on purpose, with a stable `code`.
 * Anything else that goes wrong becomes a generic 500 (details only in the server log).
 */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export const badRequest = (message, details) => new AppError(400, 'VALIDATION_FAILED', message, details)
export const unauthorized = (message = 'Sign in to continue.', code = 'NOT_SIGNED_IN') => new AppError(401, code, message)
export const forbidden = (message = 'You don’t have permission to do this.', code = 'FORBIDDEN') => new AppError(403, code, message)
export const notFound = (message = 'Not found.') => new AppError(404, 'NOT_FOUND', message)
export const conflict = (message, code = 'CONFLICT') => new AppError(409, code, message)
export const unprocessable = (message, code = 'RULE_VIOLATION') => new AppError(422, code, message)
export const tooMany = (message, code = 'TOO_MANY_REQUESTS') => new AppError(429, code, message)

/** Fastify error handler: turns every failure into { error: { code, message, details?, requestId } }. */
export function errorHandler(err, request, reply) {
  let status = 500
  let body = { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side. Please try again.' }

  if (err instanceof AppError) {
    status = err.status
    body = { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) }
  } else if (err instanceof ZodError) {
    status = 400
    body = {
      code: 'VALIDATION_FAILED',
      message: 'Some fields are missing or invalid.',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    }
  } else if (err.statusCode === 429) {
    status = 429
    body = { code: 'TOO_MANY_REQUESTS', message: 'Too many requests. Please wait a moment and try again.' }
  } else if (err.code === 'P2002') {
    status = 409
    body = { code: 'CONFLICT', message: 'That record already exists.' }
  } else if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
    // Fastify's own client errors (bad JSON, body too large, unsupported media type).
    status = err.statusCode
    body = { code: err.code || 'BAD_REQUEST', message: err.message }
  }

  if (status >= 500) request.log.error({ err }, 'request failed')
  reply.status(status).send({ error: { ...body, requestId: request.id } })
}
