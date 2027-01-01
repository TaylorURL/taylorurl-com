import vm from 'node:vm'
import { fail } from '../../harness/CheckRunnerService.js'
import { scripts } from './PageSourceService.js'
import { hideDocument, leavePage, registering, showDocument } from './PageVisibilityUtility.js'
import { TRACKER_SRC } from './TrackerTagUtility.js'

// `vercel.json` rewrites this path to the tracker; same origin, so its status can be read.
export const FIRST_PARTY = '/site/measure.js'
const SERVED = {
  ok: true,
  status: 200,
  headers: { get: () => 'application/javascript; charset=utf-8' },
}
const trackerRecovery = scripts.find(source => source.includes('window.__trackerLost = function'))
if (!trackerRecovery) {
  fail('the page no longer carries the block that asks for the tracker a second time')
  process.exit(1)
}

/** Runs the tracker recovery block and returns ways to end each of its asks. */
export function trackerLoader({ plain = true } = {}) {
  const filed = []
  const kept = []
  const probes = []
  const appended = []
  const listeners = {}
  const watching = {}
  const sandbox = {
    addEventListener: registering(listeners),
    document: {
      visibilityState: 'visible',
      addEventListener: registering(watching),
      createElement: () => scriptElement({}),
      head: { appendChild: node => appended.push(node) },
    },
  }
  sandbox.window = sandbox
  sandbox.__reporter = {
    file(kind, message) {
      filed.push({ kind, message })
    },
    hold(kind, message) {
      kept.push({ kind, message })
    },
  }
  // Each check answers the plain request itself. `plain: false` models a browser with no `fetch`.
  if (plain) {
    sandbox.__reporter.plain = (address, options) => {
      let answer
      let refuse
      const answered = new Promise((resolve, reject) => {
        answer = resolve
        refuse = reject
      })
      probes.push({
        address,
        options,
        answers: (response = SERVED) => {
          answer(response)
          return answered.then(
            () => {},
            () => {}
          )
        },
        refuses: () => {
          refuse(new TypeError('Failed to fetch'))
          return answered.then(
            () => {},
            () => {}
          )
        },
      })
      return answered
    }
  }
  const context = vm.createContext(sandbox)
  new vm.Script(trackerRecovery, {
    filename: 'https://www.taylorurl.com/industries/marine-services',
  }).runInContext(context)
  const tag = scriptElement({
    'data-site': 'taylorurl',
    'data-ignore': '/console,/login',
    'data-tracker': '',
  })
  tag.src = TRACKER_SRC
  return {
    filed,
    kept,
    tag,
    refused: () => sandbox.window.__trackerLost(tag),
    again: () => appended[0] && appended[0].on.error({}),
    firstParty: () => appended[1] && appended[1].on.error({}),
    arrives: () => appended[1] && appended[1].on.load && appended[1].on.load({}),
    asks: () => appended,
    probes: () => probes,
    hides: () => hideDocument(sandbox, watching),
    shows: () => showDocument(sandbox, watching),
    leaves: () => leavePage(sandbox, watching, listeners),
  }
}

/** A script element as the DOM hands one over, which is attributes and not fields. */
export function scriptElement(attributes) {
  const held = { ...attributes }
  const node = {
    tagName: 'SCRIPT',
    async: false,
    src: '',
    crossOrigin: null,
    on: {},
    get attributes() {
      return Object.keys(held).map(name => ({ name, value: held[name] }))
    },
    setAttribute(name, value) {
      held[name] = String(value)
    },
    getAttribute(name) {
      return name in held ? held[name] : null
    },
    hasAttribute(name) {
      return name in held
    },
    addEventListener(type, handler) {
      node.on[type] = handler
    },
  }
  return node
}
