import { useCallback, useEffect, useRef, useState } from 'react'
import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'
import { readEndpoint, writeEndpoint } from '../../services/console/ConsoleEndpointService'
import { sendIDs } from '../../services/leads/SendIDService'
import { answerFor, NOTHING_HELD } from '../../utils/console/FeedStateUtility'
import { useAlive } from './useAlive'
import { usePulse } from './usePulse'

const LEADS_PATH = '/api/leads-admin'

/** How often the Inbox is read again, so a reply that lands walks in on its own. */
const PULSE_MS = 15_000

const NO_READ = 'The Inbox could not be read. Try again in a moment.'
const NO_MARK = 'That did not save. Try again in a moment.'
const NO_SEND = 'That did not go. Try again in a moment.'

const replies = sendIDs()

/**
 * The Inbox. Marks and sends patch what's in hand instead of re-reading; the timer pauses while
 * either is in flight, because a read landing under a save can restore the row's old shape. A read
 * already on its way when one starts keeps the row in hand for that lead and takes the rest.
 *
 * @param {{token: string|null, enabled: boolean, openId: string|null}} options
 */
export function useInboxFeed({ token, enabled, openId }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(null)
  const [sending, setSending] = useState(false)
  // The open lead's conversation, filed under the lead it belongs to, so the
  // last lead's letters are never read as this one's.
  const [held, setHeld] = useState(NOTHING_HELD)
  const [heldFault, setHeldFault] = useState(NOTHING_HELD)
  const alive = useAlive()
  // When each lead was last written, counted in steps, so a read knows which rows it is too old for.
  const step = useRef(0)
  const written = useRef(new Map())

  const noteWrite = useCallback(id => {
    step.current += 1
    written.current.set(id, step.current)
  }, [])

  const load = useCallback(async () => {
    if (!token || !enabled) return false
    const began = step.current
    try {
      const { response, payload } = await readEndpoint(token, `${LEADS_PATH}?t=${Date.now()}`)
      if (!alive.current) return false
      if (!response.ok) {
        setError(faultFromResponse(response, payload, NO_READ))
        return false
      }
      const newer = new Set(
        [...written.current].filter(([, at]) => at > began).map(([leadId]) => leadId)
      )
      setData(current => {
        if (!current || !newer.size) return payload
        const inHand = new Map(current.leads.map(row => [row.id, row]))
        return {
          ...payload,
          leads: payload.leads.map(row => (newer.has(row.id) && inHand.get(row.id)) || row),
        }
      })
      setError(null)
      return true
    } catch (cause) {
      if (alive.current) setError(faultMessage(cause, NO_READ))
      return false
    }
  }, [token, enabled, alive])

  useEffect(() => {
    load()
  }, [load])

  usePulse(load, {
    enabled: Boolean(token) && enabled,
    intervalMs: PULSE_MS,
    holdWhile: Boolean(saving) || sending,
  })

  // The open lead's conversation, asked for when it is opened rather than
  // carried on every row of the list.
  useEffect(() => {
    if (!token || !enabled || !openId) return undefined
    let stale = false
    const ask = async () => {
      try {
        const { response, payload } = await readEndpoint(
          token,
          `${LEADS_PATH}?lead=${encodeURIComponent(openId)}`
        )
        if (stale || !alive.current) return
        if (!response.ok) {
          setHeldFault({ key: openId, value: faultFromResponse(response, payload, NO_READ) })
          return
        }
        setHeld({ key: openId, value: payload.conversation || [] })
        setHeldFault(NOTHING_HELD)
      } catch (cause) {
        if (!stale && alive.current)
          setHeldFault({ key: openId, value: faultMessage(cause, NO_READ) })
      }
    }
    ask()
    return () => {
      stale = true
    }
  }, [token, enabled, openId, alive])

  /** One lead's row, put back where it stands, keeping what the list read beside it. */
  const place = useCallback(lead => {
    if (!lead) return
    setData(current =>
      current
        ? {
            ...current,
            leads: current.leads.map(row => (row.id === lead.id ? { ...row, ...lead } : row)),
          }
        : current
    )
  }, [])

  /** Marks one lead answered or ruled out, or takes the mark back. */
  const mark = useCallback(
    async (id, change) => {
      if (!token || !id) return false
      setSaving(id)
      noteWrite(id)
      try {
        const { response, payload } = await writeEndpoint(
          token,
          LEADS_PATH,
          { id, ...change },
          { method: 'PATCH' }
        )
        if (!alive.current) return false
        if (!response.ok || !payload?.lead) {
          setError(faultFromResponse(response, payload, NO_MARK))
          return false
        }
        place(payload.lead)
        setError(null)
        return true
      } catch (cause) {
        if (alive.current) setError(faultMessage(cause, NO_MARK))
        return false
      } finally {
        noteWrite(id)
        if (alive.current) setSaving(null)
      }
    },
    [token, place, noteWrite, alive]
  )

  /** Sends one reply to one lead. A refusal returns as a sentence for the reply box, not the Inbox error line. */
  const send = useCallback(
    async ({ id, subject, body, templateId }) => {
      if (!token || !id) return { ok: false, error: NO_SEND }
      const words = JSON.stringify([id, subject, body])
      setSending(true)
      noteWrite(id)
      try {
        const { response, payload } = await writeEndpoint(token, LEADS_PATH, {
          action: 'send',
          id,
          subject,
          body,
          template_id: templateId || null,
          send_id: replies.idFor(words),
        })
        if (!response.ok) {
          return { ok: false, error: faultFromResponse(response, payload, NO_SEND) }
        }
        replies.sent(words)
        if (alive.current) {
          place(payload.lead)
          if (payload.message) {
            setHeld(current =>
              current.key === id &&
              !(current.value || []).some(entry => entry.id === payload.message.id)
                ? { key: id, value: [...(current.value || []), payload.message] }
                : current
            )
          }
        }
        return { ok: true }
      } catch (cause) {
        return { ok: false, error: faultMessage(cause, NO_SEND) }
      } finally {
        noteWrite(id)
        if (alive.current) setSending(false)
      }
    },
    [token, place, noteWrite, alive]
  )

  return {
    data,
    error,
    loading: !data && !error,
    saving,
    sending,
    mark,
    send,
    conversation: answerFor(held, openId || null),
    conversationError: answerFor(heldFault, openId || null),
  }
}
