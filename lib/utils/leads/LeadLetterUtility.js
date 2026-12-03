// A personal reply, so no tracker or unsubscribe footer; the HTML half only links addresses.
import { escapeHtml } from '../mail/EscapeUtility.js'

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
const INK = '#141413'
const TYPE = `font-family:${SANS};font-size:15px;line-height:1.6;color:${INK};`

// Runs after escaping, so a matched address is already safe to put in href.
const LINK = /https?:\/\/[^\s<]+/g

function paragraph(text) {
  const escaped = escapeHtml(text)
    .replace(LINK, address => `<a href="${address}" style="color:${INK};">${address}</a>`)
    .replace(/\n/g, '<br>')
  return `<p style="margin:0 0 16px 0;${TYPE}">${escaped}</p>`
}

/**
 * The text and HTML halves of one reply to a lead.
 * @param {{subject: string, body: string}} message
 * @returns {{subject: string, text: string, html: string}}
 */
export function leadLetter({ subject, body }) {
  const paragraphs = String(body || '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map(part => part.trim())
    .filter(Boolean)

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#faf9f5;">
<div style="max-width:560px;padding:20px 16px;">
${paragraphs.map(paragraph).join('\n')}
</div>
</body>
</html>`

  return { subject, text: String(body || ''), html }
}
