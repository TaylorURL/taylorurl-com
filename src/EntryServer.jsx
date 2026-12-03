import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import SessionScope from './components/accounts/SessionScope'
import Providers from './components/app-shell/Providers'
import App from './App'
import { matchViewKeys } from './constants/routes/RouteConstants'

// A view's key is its file name without the trailing `View`: HomeView is Home.
const nameOf = filePath => filePath.match(/\/([^/]+)\.jsx$/)[1].replace(/View$/, '')

// Eager, not lazy: renderToString cannot await, so a lazy() view would render empty.
// Console pages are prefixed `Console` to match the route names; parts/ folders are skipped because `*` does not cross `/`.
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
 * @returns {string[]} Project-relative source paths of the views the route mounts.
 */
export function viewSourcesFor(url) {
  return matchViewKeys(url)
    .map(key => viewSources[key])
    .filter(Boolean)
}

const ROOT_OPEN_TAG = '<div id="root">'

/**
 * Renders the page as one HTML document: the built template head verbatim, then the route's own head tags.
 * Only the root goes through React, so `useId` ids match the browser; hoisted tags are moved into the head here.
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
