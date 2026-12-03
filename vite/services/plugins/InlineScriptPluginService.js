import { transformWithEsbuild } from 'vite'

// Skips scripts with `src` (bundled already) and JSON-LD (data). Vite ships the rest exactly as typed.
const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g
const JSON_LD = /type\s*=\s*(['"])application\/ld\+json\1/i

// Vite's minifier never sees these inline blocks, so this strips their comments and whitespace.
// Names are kept so error stack traces still match the source.
async function minifyInlineScripts(html) {
  const blocks = [...html.matchAll(INLINE_SCRIPT)]
  let out = html
  for (const [whole, attrs, body] of blocks) {
    if (JSON_LD.test(attrs) || !body.trim()) continue
    const { code } = await transformWithEsbuild(body, 'index-inline.js', {
      minifyWhitespace: true,
      minifyIdentifiers: false,
      minifySyntax: false,
      legalComments: 'none',
    })
    out = out.replace(whole, `<script${attrs}>${code.trim()}</script>`)
  }
  return out
}

export default function inlineScriptPlugin() {
  return {
    name: 'taylorurl-inline-script',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: minifyInlineScripts,
    },
  }
}
