import { readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')

/** `// @source path` in an inline script, replaced by that file's text. */
const SOURCE = /^([ \t]*)\/\/ @source (\S+)$/gm

const IMPORT = /^import \{[^}]*\} from '(\.[^']+)'$/gm
const EXPORT = /^export (?=function )/gm

// A file's text with each import replaced, where it stands, by the file it names. A file already
// written is not repeated, since every piece shares the one closure in the page.
function sourceText(file, written) {
  if (written.has(file)) return ''
  written.add(file)
  return readFileSync(join(ROOT, file), 'utf8')
    .trimEnd()
    .replace(EXPORT, '')
    .replace(IMPORT, (whole, address) =>
      sourceText(relative(ROOT, join(ROOT, dirname(file), address)), written)
    )
}

/** The page with every inline script written out in full. Throws when a named file is missing. */
export function withPageScripts(html) {
  return html.replace(SOURCE, (whole, indent, file) =>
    sourceText(file, new Set()).replace(/^(?=.)/gm, indent)
  )
}

/** index.html as the build reads it, its inline scripts whole and its site tokens unfilled. */
export function pageSource() {
  return withPageScripts(readFileSync(join(ROOT, 'index.html'), 'utf8'))
}

// Must run before the site-head plugin, which fills the tokens these scripts carry.
export default function pageScriptPlugin() {
  return {
    name: 'taylorurl-page-script',
    transformIndexHtml: {
      order: 'pre',
      handler: withPageScripts,
    },
  }
}
