import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import SessionScope from './components/account/SessionScope'
import Providers from './components/app-shell/Providers'
import App from './App'
import { matchViewKeys } from './constants/routes/RouteConstants'

// A view's key is its file name without the trailing `View`: HomeView is Home.
const nameOf = filePath => filePath.match(/\/([^/]+)\.jsx$/)[1].replace(/View$/, '')

// Eager, not lazy: renderToString cannot await, so a lazy() view would
// render as an empty shell here.
//
// Every route view is views/<section>/<Thing>View.jsx and is keyed by its file
// name without `View`. The console's pages sit a folder down, in
// views/console/pages/<section>/, and take `Console` in front of that name -
// OverviewView becomes ConsoleOverview - the way the routes name them, so the
// two lists cannot drift apart by a rename.
//
// A view's parts sit a folder deeper, in views/<section>/parts/, and Vite's
// single `*` does not cross a `/`, so the glob below never picks them up.
const viewEntries = [
  ...Object.entries(import.meta.glob('./views/*/*.jsx', { eager: true })).map(
    ([filePath, module]) => [nameOf(filePath), filePath, module.default]
  ),
  ...Object.entries(import.meta.glob('./views/console/pages/*/*.jsx', { eager: true })).map(
    ([filePath, module]) => [`Console${nameOf(filePath)}`, filePath, module.default]
  ),
]

const views = {
  ...Object.fromEntries(viewEntries.map(([key, , view]) => [key, view])),
  SessionScope,
}

// Source paths, project-relative, keyed the same way. The build matches them
// against the client bundle's chunks to find each route's stylesheets.
const viewSources = Object.fromEntries(
  viewEntries.map(([key, filePath]) => [key, filePath.replace(/^\.\//, 'src/')])
)

/**
 * @param {string} url - Route path to render.
 * @returns {string[]} Project-relative source paths of the views the route
 *   mounts. Everything else on the page comes in through the browser entry, so
 *   its CSS is already in the built template's <head>.
 */
export function viewSourcesFor(url) {
  return matchViewKeys(url)
    .map(key => viewSources[key])
    .filter(Boolean)
}

const ROOT_OPEN_TAG = '<div id="root">'

/**
 * The page as one document. The built template's <head> goes in verbatim so
 * hashed asset tags survive, and the route's own head tags - title,
 * description, canonical, share cards - go in after it, which is what gets
 * crawlers real per-route SEO instead of the shell's.
 *
 * Only the root is rendered through React. The browser adopts the served page
 * from the root down, and React numbers the ids behind `useId` by position in
 * the tree: an <html> with a <head> and a <body> under it is a branch the
 * browser never sees, and every generated id below it comes out different in
 * the markup than in the browser. With no <head> in the tree, React writes the
 * route's hoisted tags ahead of the root, and they are moved into the document
 * head here.
 *
 * @param {string} url - Route path to render (e.g. `/blog/some-slug`).
 * @param {string} headInner - Inner HTML of the built template's <head>.
 * @returns {string} A complete HTML document (without the leading doctype).
 */
export function render(url, headInner) {
  const markup = renderToString(
    <div id="root">
      <Providers>
        <StaticRouter location={url}>
          <App views={views} />
        </StaticRouter>
      </Providers>
    </div>
  )
  const rootAt = markup.indexOf(ROOT_OPEN_TAG)
  const hoisted = markup.slice(0, rootAt)
  const root = markup.slice(rootAt)
  return `<html lang="en"><head>${headInner}${hoisted}</head><body>${root}</body></html>`
}
