import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'
import { campaignHeld, referrerNow } from './CampaignService.js'

const ENDPOINT = '/api/speed-check'

const FALLBACK_ERROR = 'The check could not be completed. Try again in a few minutes.'

// In the order the endpoint finishes them. A cached reading finishes all at once.
export const STAGES = [
  { id: 'reaching', label: 'Checking the address answers' },
  { id: 'measuring', label: 'Loading your site the way a phone would' },
  { id: 'capturing', label: 'Taking a picture of the page' },
]

/** Index of a stage by id; 0 for an unknown id. */
export function stageIndex(id) {
  const at = STAGES.findIndex(stage => stage.id === id)
  return at === -1 ? 0 : at
}

/**
 * Runs a check, calling `onStage` as each stage finishes. The answer is
 * newline-delimited JSON: each line names a stage, and the last holds the
 * reading or a fault. A buffering proxy only loses the progress, not the result.
 *
 * @param {{site: string, email: string}} asked What the visitor typed.
 * @param {{onStage?: (id: string) => void, signal?: AbortSignal}} [options]
 * @returns {Promise<object>} The reading.
 */
export async function runSpeedCheck({ site, email }, { onStage, signal } = {}) {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      site: site.trim(),
      email: email.trim(),
      campaign: campaignHeld(),
      referrer: referrerNow(),
    }),
    signal,
  })

  // A refusal comes before the stream opens, as one JSON body.
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw new Error(faultFromResponse(response, payload, FALLBACK_ERROR))
  }

  let last = null
  const decoder = new TextDecoder()
  const reader = response.body?.getReader()
  let held = ''

  const take = line => {
    const text = line.trim()
    if (!text) return
    let payload
    try {
      payload = JSON.parse(text)
    } catch {
      return
    }
    if (payload.stage) onStage?.(payload.stage)
    else last = payload
  }

  if (reader) {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      held += decoder.decode(value, { stream: true })
      const lines = held.split('\n')
      held = lines.pop() ?? ''
      for (const line of lines) take(line)
    }
  } else {
    held = await response.text()
  }
  for (const line of held.split('\n')) take(line)

  if (!last) throw new Error(FALLBACK_ERROR)
  if (last.fault) throw new Error(faultMessage(last.fault, FALLBACK_ERROR))
  return last.result
}

/** The message to show when a check fails, whatever the cause. */
export function speedCheckErrorMessage(error) {
  return faultMessage(error, FALLBACK_ERROR)
}
