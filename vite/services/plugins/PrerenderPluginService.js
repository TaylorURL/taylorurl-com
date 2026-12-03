import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import Beasties from 'beasties'
import { createServer } from 'vite'
import { bootSource } from '../../utils/sources/BootSourceUtility.js'
import { sheetRecovery } from '../../utils/sources/SheetSourceUtility.js'
import { PRERENDER_ROUTES } from '../../constants/routes/SiteRouteConstants.js'

const ROOT_PLACEHOLDER = '<div id="root"></div>'
const BODY_CLOSE_TAG = '</body>'

const CONTAINER_STAMP = ' data-beasties-container'

// Inlines the CSS each route needs and loads the full sheet without blocking paint.
// Rules keyed on data-/aria- attributes and font faces are always inlined: they apply after load (theme, scroll state).
function inliner(outDir, base) {
  return new Beasties({
    path: outDir,
    publicPath: base,
    preload: 'media',
    pruneSource: false,
    inlineFonts: true,
    preloadFonts: false,
    allowRules: [/\[(data|aria)-/],
    reduceInlineStyles: false,
    mergeStylesheets: false,
    logLevel: 'silent',
  })
}

// `npm run build -- --no-prerender` skips this. A flag, not an env var, so no deploy environment has to declare it.
const SKIP_FLAG = process.argv.includes('--no-prerender')

// Finds the CSS a route's static imports need, so CSS split into async chunks is in the head for first paint.
// lazy() views render their fallback here, so their CSS is not needed yet.
function chunkForSource(bundle, source) {
  const suffix = `/${source}`
  return Object.values(bundle).find(
    output =>
      output.type === 'chunk' &&
      output.facadeModuleId &&
      output.facadeModuleId.replace(/\\/g, '/').endsWith(suffix)
  )
}

function collectCss(bundle, chunk, css, visited) {
  if (!chunk || visited.has(chunk.fileName)) return
  visited.add(chunk.fileName)
  for (const file of chunk.viteMetadata?.importedCss || []) css.add(file)
  for (const fileName of chunk.imports || []) collectCss(bundle, bundle[fileName], css, visited)
}

function cssForSources(bundle, sources) {
  const css = new Set()
  const visited = new Set()
  for (const source of sources) collectCss(bundle, chunkForSource(bundle, source), css, visited)
  return [...css]
}

// `/404` goes to the top-level 404.html that Vercel serves for unknown URLs.
function outputPathFor(outDir, route) {
  if (route === '/') return join(outDir, 'index.html')
  if (route === '/404') return join(outDir, '404.html')
  return join(outDir, route, 'index.html')
}

// Starts the bundle one frame after first paint, so a slow phone shows the page before running scripts.
// Module preloads are low priority. The entry must stay the first modulepreload: SheetSourceUtility and
// LazyWithRetryUtility read it to learn the build. Dependencies keep a preload tag, or they are fetched only at import().
function paintFirst(head) {
  const entry = head.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/)
  if (!entry) throw new Error('prerender: the built head carries no module entry')
  const [tag, src] = entry
  const preload = `<link rel="modulepreload" crossorigin fetchpriority="low" href="${src}">`
  const boot = `<script type="module">${bootSource(src)}</script>`
  const deps = []
  const lifted = head.replace(/<link rel="modulepreload"[^>]*>/g, found => {
    deps.push(
      found
        .replace(/ fetchpriority="[^"]*"/, '')
        .replace('<link rel="modulepreload"', '<link rel="modulepreload" fetchpriority="low"')
    )
    return ''
  })
  return lifted.replace(tag, `${preload}${deps.join('')}${boot}`)
}

function parseTemplate(template) {
  const headOpenTag = template.match(/<head[^>]*>/)[0]
  const headInner = paintFirst(
    template.slice(template.indexOf(headOpenTag) + headOpenTag.length, template.indexOf('</head>'))
  )
  const bodyTail = template.slice(
    template.indexOf(ROOT_PLACEHOLDER) + ROOT_PLACEHOLDER.length,
    template.indexOf(BODY_CLOSE_TAG)
  )
  return { headInner, bodyTail }
}

// Renders every route to static HTML with Vite's SSR loader (no headless browser), so it runs in Vercel's build sandbox.
export default function prerenderPlugin() {
  let outDir = 'dist'
  let base = '/'
  // Read in closeBundle, not copied: CSS file names are added to these chunks late in the build.
  let bundle = null
  return {
    name: 'taylorurl-prerender',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
      base = config.base
    },
    writeBundle(_options, written) {
      bundle = written
    },
    async closeBundle() {
      if (SKIP_FLAG) return

      // Rollup runs this even after a failed build. Without a bundle, index.html is from the last build and
      // would throw a misleading error that hides the real one.
      if (!bundle) return

      const template = await readFile(join(outDir, 'index.html'), 'utf8')
      const { headInner, bodyTail } = parseTemplate(template)
      const routes = PRERENDER_ROUTES
      const ssrServer = await createServer({
        appType: 'custom',
        server: { middlewareMode: true },
        logLevel: 'silent',
      })

      try {
        const { render, viewSourcesFor } = await ssrServer.ssrLoadModule('/src/EntryServer.jsx')
        const inline = inliner(outDir, base)
        for (const route of routes) {
          const routeCss = cssForSources(bundle, viewSourcesFor(route)).filter(
            file => !headInner.includes(file)
          )
          const head =
            headInner +
            routeCss
              .map(file => `<link rel="stylesheet" crossorigin href="${base}${file}">`)
              .join('')
          const rendered = render(route, head).replace(
            BODY_CLOSE_TAG,
            `${bodyTail}${BODY_CLOSE_TAG}`
          )
          const document = sheetRecovery(
            (await inline.process(rendered)).replace(CONTAINER_STAMP, '')
          )
          const filePath = outputPathFor(outDir, route)
          await mkdir(dirname(filePath), { recursive: true })
          await writeFile(filePath, `<!doctype html>\n${document}\n`, 'utf8')
        }
      } finally {
        await ssrServer.close()
      }
    },
  }
}
