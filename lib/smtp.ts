import nodemailer from 'nodemailer'
import { safeDecrypt } from './encryption'
import { createUnsubscribeToken } from './unsubscribe'
import type { Inbox, EmailQueue } from './types'

export interface SendResult {
  success: boolean
  messageId?: string
  error?: string
}

function createTransport(inbox: Inbox) {
  const password = safeDecrypt(inbox.app_password)
  return nodemailer.createTransport({
    host: inbox.smtp_host,
    port: inbox.smtp_port,
    secure: false,
    auth: { user: inbox.email, pass: password },
    tls: { rejectUnauthorized: true },
  })
}

export async function sendEmail(
  inbox: Inbox,
  item: EmailQueue,
  appUrl: string
): Promise<SendResult> {
  const transport = createTransport(inbox)
  const messageId = `<${item.id}@${new URL(appUrl).hostname}>`
  const unsubscribeToken = await createUnsubscribeToken({
    email: item.recipient_email,
    campaign_id: item.campaign_id,
    queue_id: item.id,
  })
  const unsubscribeUrl = `${appUrl}/unsub?token=${encodeURIComponent(unsubscribeToken)}`

  const from = inbox.display_name
    ? `"${inbox.display_name}" <${inbox.email}>`
    : inbox.email

  const listUnsub = `<mailto:unsub@${new URL(appUrl).hostname}?subject=unsubscribe>, <${unsubscribeUrl}>`
  const html = item.mutated_body_html
    ? `${item.mutated_body_html}<p style="font-size:12px;color:#666;margin-top:24px"><a href="${unsubscribeUrl}">Unsubscribe</a></p>`
    : undefined
  const text = item.mutated_body_plain
    ? `${item.mutated_body_plain}\n\nUnsubscribe: ${unsubscribeUrl}`
    : undefined

  try {
    const info = await transport.sendMail({
      from,
      to: item.recipient_name
        ? `"${item.recipient_name}" <${item.recipient_email}>`
        : item.recipient_email,
      replyTo: inbox.reply_to ?? inbox.email,
      subject: item.mutated_subject ?? '',
      html,
      text,
      messageId,
      headers: {
        'List-Unsubscribe': listUnsub,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        'X-Mailer': '',
      },
    })
    return { success: true, messageId: info.messageId ?? messageId }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, error: msg }
  }
}

// Verify SMTP credentials for an inbox
export async function testConnection(inbox: Inbox): Promise<{ ok: boolean; error?: string }> {
  try {
    const transport = createTransport(inbox)
    await transport.verify()
    return { ok: true }
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// Exponential backoff delay in ms for retry attempt n (1-indexed)
export function backoffMs(attempt: number): number {
  return Math.min(1000 * Math.pow(2, attempt - 1), 30000)
}
