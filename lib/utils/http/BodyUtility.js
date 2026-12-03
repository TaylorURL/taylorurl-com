/**
 * The JSON body, parsed or not by the platform; {} when missing or invalid, never throws.
 *
 * @param {object} request
 * @returns {object}
 */
export function readBody(request) {
  const body = request.body
  if (body && typeof body === 'object') return body
  if (typeof body !== 'string' || !body) return {}
  try {
    return JSON.parse(body)
  } catch {
    return {}
  }
}

/**
 * The raw request text, for signature checks. Needs `config = { api: { bodyParser: false } }`.
 *
 * @param {object} request
 * @returns {Promise<string>}
 */
export async function rawBody(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks).toString('utf8')
}
