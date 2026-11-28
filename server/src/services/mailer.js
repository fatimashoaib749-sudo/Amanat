/**
 * Email delivery (D6). No provider has been chosen yet, so:
 *  - in development and tests, messages are written to the server log;
 *  - in production, nothing is sent and a warning is logged. The link is never logged
 *    there, because a production log may be read by people who shouldn't see it.
 * Replace this module's `send` when a provider is approved.
 */
export function createMailer(config, log) {
  return {
    async send({ to, subject, text }) {
      if (config.env === 'production') {
        log.warn({ subject }, 'email not sent: no email provider is configured')
        return { delivered: false }
      }
      log.info({ to, subject, text }, 'DEVELOPMENT EMAIL (not sent)')
      return { delivered: false, logged: true }
    },
  }
}

export function verificationEmail(config, { to, token }) {
  return {
    to,
    subject: 'Confirm your email for Amanat',
    text: `Open this link to confirm your email address:\n${config.publicOrigin}/verify-email?token=${token}\n\nIt expires in 24 hours.`,
  }
}

export function resetEmail(config, { to, token }) {
  return {
    to,
    subject: 'Reset your Amanat password',
    text: `Open this link to choose a new password:\n${config.publicOrigin}/reset-password?token=${token}\n\nIt expires in 1 hour. If you didn't ask for this, you can ignore this email.`,
  }
}
