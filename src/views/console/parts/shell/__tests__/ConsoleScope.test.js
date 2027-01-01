// Checks which console sections each role's menu offers, with admin-only sections kept out of a client's menu.

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { cases, check, finish, same } from '../../../../../../scripts/harness/CheckRunnerService.js'

// Imports through the build's resolver so the real rules are tested, not a copy that could drift.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..')
const out = mkdtempSync(path.join(tmpdir(), 'console-scope-'))
const bundle = path.join(out, 'sections.mjs')
await build({
  stdin: {
    contents:
      "export { SECTIONS } from './src/constants/console/ConsoleSectionConstants.js'\n" +
      "export { menuSections } from './src/utils/console/ConsoleSectionUtility.js'",
    resolveDir: root,
  },
  outfile: bundle,
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
  alias: { '@components': path.join(root, 'src/components') },
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  jsx: 'automatic',
})
const { menuSections, SECTIONS } = await import(bundle)
rmSync(out, { recursive: true, force: true })

const has = (rows, id) => rows.some(section => section.id === id)

const ids = rows => rows.map(section => section.id).join(',')

const CLIENT = ['overview', 'vitals', 'status']
const STUDIO = ['inbox', 'payments', 'admin', 'server']

check('a client is offered Overview, Speed and Status', () => {
  same(ids(menuSections({ signedIn: true, role: 'client' })), CLIENT.join(','), 'menu')
})

check('Settings is a section and not a row in the menu', () => {
  same(has(SECTIONS, 'settings'), true, 'a section')
  same(has(menuSections({ signedIn: true, role: 'admin' }), 'settings'), false, 'in the menu')
})

check('a signed-out reader may open Status and nothing else', () => {
  const open = menuSections({ signedIn: false }).filter(section => !section.locked)
  same(ids(open), 'status', 'unlocked')
})

check('the admin rule holds on its own', () => {
  const client = menuSections({ signedIn: true, role: 'client' })
  for (const id of STUDIO) same(has(client, id), false, `${id} for a client`)
  const admin = menuSections({ signedIn: true, role: 'admin' })
  for (const id of [...CLIENT, ...STUDIO]) same(has(admin, id), true, `${id} for an admin`)
})

await finish()

console.log(`console scope: all ${cases.length} cases pass`)
