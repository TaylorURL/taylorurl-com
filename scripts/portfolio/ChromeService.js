import { spawn } from 'node:child_process'
import { access, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { wait } from '../../lib/utils/time/WaitUtility.js'

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean)

const START_TIMEOUT_MS = 30_000
const REPLY_TIMEOUT_MS = 60_000

/** Opens a Chrome and returns `send(method, params, sessionId)`, `on(listener)` and `close()`. */
export async function openChrome() {
  let binary = null
  for (const path of CHROME_PATHS) {
    if (
      await access(path).then(
        () => true,
        () => false
      )
    ) {
      binary = path
      break
    }
  }
  if (!binary) throw new Error('no Chrome found — set CHROME_PATH to one.')

  const profile = await mkdtemp(join(tmpdir(), 'portfolio-capture-'))
  const chrome = spawn(
    binary,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--hide-scrollbars',
      '--mute-audio',
      '--force-color-profile=srgb',
      // Linux otherwise rounds letter widths, which loosens text and wraps a tight menu.
      '--font-render-hinting=none',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  )
  const isGone = () => chrome.exitCode !== null || chrome.signalCode !== null || !chrome.pid
  const close = async () => {
    if (!isGone()) {
      const gone = new Promise(done => chrome.once('exit', done))
      chrome.kill('SIGKILL')
      await Promise.race([gone, wait(5000)])
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 5 }).catch(() => {})
  }

  let socket = null
  try {
    const endpoint = await new Promise((done, fail) => {
      let log = ''
      chrome.stderr.on('data', chunk => {
        log += chunk
        const address = /DevTools listening on (ws:\S+)/.exec(log)
        if (address) done(address[1])
      })
      chrome.on('error', fail)
      chrome.on('exit', () => fail(new Error(`Chrome closed before it was ready: ${log}`)))
      setTimeout(() => fail(new Error('Chrome never started')), START_TIMEOUT_MS).unref()
    })
    socket = new WebSocket(endpoint)
    await new Promise((done, fail) => {
      socket.addEventListener('open', done)
      socket.addEventListener('error', () => fail(new Error('Chrome refused the connection')))
    })
  } catch (error) {
    await close()
    throw error
  }

  let lastId = 0
  const pending = new Map()
  const listeners = new Set()
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (!message.id) {
      for (const listener of listeners) listener(message)
      return
    }
    const waiting = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) waiting?.fail(new Error(message.error.message))
    else waiting?.done(message.result)
  })

  socket.addEventListener('close', () => {
    for (const waiting of pending.values()) waiting.fail(new Error('Chrome closed'))
    pending.clear()
  })

  return {
    send: (method, params = {}, sessionId) =>
      new Promise((done, fail) => {
        if (socket.readyState !== WebSocket.OPEN) {
          fail(new Error('Chrome closed'))
          return
        }
        const id = ++lastId
        const timer = setTimeout(() => {
          pending.delete(id)
          fail(new Error(`no answer to ${method}`))
        }, REPLY_TIMEOUT_MS)
        pending.set(id, {
          done: result => {
            clearTimeout(timer)
            done(result)
          },
          fail: error => {
            clearTimeout(timer)
            fail(error)
          },
        })
        socket.send(JSON.stringify({ id, method, params, sessionId }))
      }),
    on: listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    close,
  }
}

/** Runs `visit(page)` in a private tab that is thrown away afterwards. */
export async function withPage(browser, visit) {
  const { browserContextId } = await browser.send('Target.createBrowserContext')
  try {
    const { targetId } = await browser.send('Target.createTarget', {
      url: 'about:blank',
      browserContextId,
    })
    const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
    const send = (method, params) => browser.send(method, params, sessionId)
    return await visit({
      send,
      on: listener =>
        browser.on(message => {
          if (message.sessionId === sessionId) listener(message)
        }),
      evaluate: async (fn, ...args) => {
        const { result, exceptionDetails } = await send('Runtime.evaluate', {
          expression: `(${fn})(...${JSON.stringify(args)})`,
          awaitPromise: true,
          returnByValue: true,
        })
        if (exceptionDetails) {
          throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
        }
        return result.value
      },
    })
  } finally {
    await browser.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {})
  }
}
