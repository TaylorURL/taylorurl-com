import vm from 'node:vm'
import { fail } from '../../harness/CheckRunnerService.js'
import { scripts } from './PageSourceService.js'
import { hideDocument, leavePage, registering, showDocument } from './PageVisibilityUtility.js'

const reporter = scripts.find(source => source.includes('/report'))
if (!reporter) {
  fail('the page no longer carries an inline script that names the collector')
  process.exit(1)
}

// Without this the VM appends `file://` frames no page sees, which would pass the extension test
// for the wrong reason.
Error.stackTraceLimit = 2

/**
 * Runs the reporter alone and returns what it posts. `fetch` never answers on its own, so reports
 * fall through to `sendBeacon`, which a test can read.
 */
export function collector(scriptTags, siteTags, trackerLost) {
  const posted = []
  const listeners = {}
  const watching = {}
  // Held open: the fault depends on what the document does while a request is in flight.
  const inFlight = []
  const sandbox = {
    Promise,
    TypeError,
    fetch(address) {
      let settle
      let fail
      const answer = new Promise((resolve, reject) => {
        settle = resolve
        fail = reject
      })
      inFlight.push({ address, settle, fail })
      return answer
    },
    JSON,
    URL,
    Error,
    Blob: class {},
    location: {
      href: 'https://www.taylorurl.com/start',
      search: '',
      origin: 'https://www.taylorurl.com',
      hostname: 'www.taylorurl.com',
    },
    navigator: {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_6_1 like Mac OS X) Safari/604.1',
      sendBeacon(endpoint, body) {
        posted.push(JSON.parse(body))
        return true
      },
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener: registering(listeners),
    document: {
      visibilityState: 'visible',
      addEventListener: registering(watching),
      getElementsByTagName: () => scriptTags || [],
    },
    console: { error() {}, warn() {}, trace() {}, assert() {}, log() {} },
    setTimeout() {},
    clearTimeout() {},
  }
  sandbox.window = sandbox
  sandbox.self = sandbox
  // Left off, these model a page whose tag block or tracker recovery never ran, which must stay loud.
  if (siteTags) sandbox.__siteTags = siteTags
  if (trackerLost) sandbox.__trackerLost = () => {}
  const context = vm.createContext(sandbox)
  new vm.Script(reporter, { filename: 'https://www.taylorurl.com/start' }).runInContext(context)
  return {
    posted,
    // The filename becomes the origin in the frames the reporter reads.
    from(origin, body) {
      new vm.Script(body, { filename: origin }).runInContext(context)
    },
    throws(event) {
      for (const handler of listeners.error || []) handler({ preventDefault() {}, ...event })
    },
    rejects(reason) {
      for (const handler of listeners.unhandledrejection || [])
        handler({ preventDefault() {}, reason })
    },
    held() {
      return sandbox.window.__reporter.replay()
    },
    hidden: () => hideDocument(sandbox, watching),
    shown: () => showDocument(sandbox, watching),
    frozen: () => leavePage(sandbox, watching, listeners),
    thawed() {
      sandbox.document.visibilityState = 'visible'
      for (const handler of listeners.pageshow || []) handler({})
      for (const handler of watching.visibilitychange || []) handler({})
    },
    /**
     * Fetches through the page's wrapped `fetch`. The test fails the request after hiding and
     * showing the document, the order it happens on a phone.
     */
    asks(address) {
      const answer = sandbox.window.fetch(address)
      // The wrapper rethrows; caught so this process has no unhandled rejection.
      answer.catch(() => {})
      const request = inFlight[inFlight.length - 1]
      const drain = () => new Promise(resolve => setImmediate(resolve))
      return {
        loses() {
          request.fail(new TypeError('Load failed'))
          return drain()
        },
        answers(status) {
          request.settle({ status })
          return drain()
        },
      }
    },
  }
}
