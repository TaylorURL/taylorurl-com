import vm from 'node:vm'
import { fail } from '../../harness/CheckRunnerService.js'
import { scripts } from './PageSourceService.js'
import { hideDocument, leavePage, registering, showDocument } from './PageVisibilityUtility.js'

const loader = scripts.find(source => source.includes('__siteTags = []'))
if (!loader) {
  fail('the page no longer carries the block that writes its tags')
  process.exit(1)
}

/** Runs the tag block with a fake `document.head` and returns a way to answer each tag it appends. */
export function tagLoader(search = '') {
  const filed = []
  const kept = []
  const appended = []
  const listeners = {}
  const watching = {}
  const sandbox = {
    Date,
    URL,
    setTimeout() {},
    addEventListener: registering(listeners),
    removeEventListener() {},
    location: { search },
    document: {
      visibilityState: 'visible',
      addEventListener: registering(watching),
      createElement() {
        const node = { async: false, src: '', crossOrigin: null, on: {} }
        node.addEventListener = (type, handler) => {
          node.on[type] = handler
        }
        return node
      },
      head: { appendChild: node => appended.push(node) },
    },
  }
  sandbox.window = sandbox
  // The reporter is already up by the time a tag settles.
  sandbox.__reporter = {
    file(kind, message) {
      filed.push({ kind, message })
    },
    hold(kind, message) {
      kept.push({ kind, message })
    },
  }
  const context = vm.createContext(sandbox)
  new vm.Script(loader, { filename: 'https://www.taylorurl.com/start' }).runInContext(context)
  // Without click parameters, tags load on the first touch.
  if (!search) for (const handler of listeners.pointerdown || []) handler({})
  const settled = new Set()
  return {
    filed,
    kept,
    hides: () => hideDocument(sandbox, watching),
    leaves: () => leavePage(sandbox, watching, listeners),
    shows: () => showDocument(sandbox, watching),
    written: sandbox.__siteTags,
    fetched: appended.map(node => node.src),
    // A tag refused for its CORS mode is asked for twice, so this answers the oldest unanswered ask.
    answer(host, arrived) {
      const node = appended.find(each => each.src.includes(host) && !settled.has(each))
      if (!node) throw new Error(`the page wrote no unanswered tag to ${host}`)
      settled.add(node)
      node.on[arrived ? 'load' : 'error']({})
      return node
    },
    // Returns false instead of throwing, so a missing second ask fails the check that describes it.
    again(host, arrived) {
      const node = appended.find(each => each.src.includes(host) && !settled.has(each))
      if (!node) return false
      settled.add(node)
      node.on[arrived ? 'load' : 'error']({})
      return true
    },
    asks(host) {
      return appended.filter(each => each.src.includes(host))
    },
  }
}
