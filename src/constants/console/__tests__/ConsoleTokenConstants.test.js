/**
 * Checks the console uses only palette tokens, so it works in light and dark mode.
 * Browser-drawn controls follow `color-scheme`, so both palettes and the three body portals must set it.
 * Letter previews and two-factor codes stay on white on purpose.
 */

import { readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cases, check, finish, same } from '../../../../scripts/harness/checks.js'
import { filesUnder } from '../../../../scripts/harness/files.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..')

// The status board and charts live elsewhere but only render inside the console.
const SCANNED = ['src/views/console', 'src/components/charts']

const PALETTES = 'src/styles/index.css'
const LAYER = 'src/styles/console.css'

// A rule outside this list may not name a colour at all.
const FIXED = {
  '.console-letter': 'mail written for an inbox, previewed as it will arrive',
  '.console-qr': 'a code read by a camera rather than by the reader',
}

function sources(dir) {
  return filesUnder(join(ROOT, dir), /\.(jsx?|css)$/)
    .filter(file => !file.includes('/__tests__/'))
    .map(file => relative(ROOT, file))
}

const FILES = [
  ...SCANNED.flatMap(sources),
  LAYER,
  'src/components/console/ConsoleUI.jsx',
  'src/components/console/SiteIcon.jsx',
  'src/constants/charts/ChartKitConstants.js',
]

const LITERAL =
  /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\b(?:bg|text|border|fill|stroke|ring|divide|decoration|outline|from|via|to|accent|caret|placeholder)-(?:white|black|slate|gray|grey|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)\b/

// The fixed rules are short, so each block is followed to its closing brace.
function fixedLines(css) {
  const inside = new Set()
  for (const selector of Object.keys(FIXED)) {
    let at = css.indexOf(`${selector} {`)
    while (at !== -1) {
      const close = css.indexOf('}', at)
      const first = css.slice(0, at).split('\n').length
      const last = css.slice(0, close).split('\n').length
      for (let line = first; line <= last; line += 1) inside.add(line)
      at = css.indexOf(`${selector} {`, close)
    }
  }
  return inside
}

check('no console file names a colour of its own', () => {
  const named = []
  for (const file of FILES) {
    const text = readFileSync(join(ROOT, file), 'utf8')
    const allowed = file.endsWith('.css') ? fixedLines(text) : new Set()
    text.split('\n').forEach((line, index) => {
      if (allowed.has(index + 1)) return
      // A comment is prose about a colour, not a colour.
      const code = line.replace(/\/\*.*?\*\//g, '').replace(/^\s*\*.*$/, '')
      if (LITERAL.test(code)) named.push(`${file}:${index + 1}  ${line.trim()}`)
    })
  }
  same(named.join('\n'), '', `colours named outside the palette\n${named.join('\n')}\n`)
})

check('every colour fixed on purpose is one of the two that are meant to be', () => {
  const css = readFileSync(join(ROOT, LAYER), 'utf8')
  for (const [selector, why] of Object.entries(FIXED)) {
    same(css.includes(`${selector} {`), true, `${selector} is still drawn (${why})`)
  }
})

check('both palettes tell the browser which scheme it is drawing into', () => {
  const css = readFileSync(join(ROOT, PALETTES), 'utf8')
  const light = css.slice(css.indexOf("[data-theme='console'] {"))
  same(/^[^}]*color-scheme:\s*light/s.test(light), true, 'the light palette declares color-scheme')
  const dark = css.slice(css.indexOf(":root[data-theme='dark'] [data-theme='console'] {"))
  same(/^[^}]*color-scheme:\s*dark/s.test(dark), true, 'the dark palette declares color-scheme')
})

/* Contrast floors are checked on both palettes: a scan for hexes cannot catch a token that only passes in one. */

function paint(value, ground) {
  const parse = text => {
    const solid = /^#([0-9a-f]{6})$/i.exec(text)
    if (solid) {
      const n = parseInt(solid[1], 16)
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]
    }
    const fn = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[/,]\s*([\d.%]+))?\s*\)/i.exec(
      text
    )
    if (!fn) return null
    const raw = fn[4]
    const alpha =
      raw === undefined ? 1 : raw.endsWith('%') ? parseFloat(raw) / 100 : parseFloat(raw)
    return [+fn[1], +fn[2], +fn[3], alpha]
  }
  const fore = parse(value)
  const back = parse(ground)
  if (!fore || !back) return null
  return fore.slice(0, 3).map((channel, i) => channel * fore[3] + back[i] * (1 - fore[3]))
}

function contrast(value, ground) {
  const over = paint(value, ground)
  const under = paint(ground, ground)
  if (!over || !under) return null
  const light = rgb => {
    const parts = rgb.map(channel => {
      const unit = channel / 255
      return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]
  }
  const [high, low] = [light(over), light(under)].sort((a, b) => b - a)
  return (high + 0.05) / (low + 0.05)
}

// The light block has no theme, so it applies on both settings and the dark block layers over it.
function palettes() {
  const text = readFileSync(join(ROOT, PALETTES), 'utf8')
  const body = selector => {
    const at = text.indexOf(selector + ' {')
    if (at === -1) throw new Error(`no block for ${selector}`)
    let i = text.indexOf('{', at) + 1
    let depth = 1
    const from = i
    while (depth > 0) {
      const ch = text[i]
      if (ch === '{') depth += 1
      else if (ch === '}') depth -= 1
      i += 1
    }
    return text.slice(from, i - 1)
  }
  const read = source => {
    const found = new Map()
    for (const hit of source.replace(/\{[^{}]*\}/g, '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g))
      found.set(hit[1], hit[2].trim())
    return found
  }
  const root = read(body(':root'))
  const rootDark = read(body(":root[data-theme='dark']"))
  const conLight = read(body("[data-theme='console']"))
  const conDark = read(body(":root[data-theme='dark'] [data-theme='console']"))
  return {
    light: new Map([...root, ...conLight]),
    dark: new Map([...root, ...rootDark, ...conLight, ...conDark]),
  }
}

function value(map, name) {
  let held = map.get(name)
  let guard = 0
  while (held && /var\(/.test(held) && guard++ < 12) {
    held = held.replace(
      /var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/g,
      (_, ref, fallback) => map.get(ref) ?? fallback ?? ''
    )
  }
  return (held || '').trim()
}

// Text needs 4.5:1; dots, segments and other shapes need 3:1.
const GROUNDS = ['--console-card-bg', '--console-rail-bg', '--paper-field']
const FLOORS = [
  ['--paper-ink', 4.5, 'body copy'],
  ['--paper-ink-soft', 4.5, 'secondary copy'],
  ['--paper-ink-mute', 4.5, 'captions and quiet copy'],
  ['--paper-ink-faint', 4.5, 'the table head, the quiet button, every placeholder'],
  ['--good', 4.5, 'a passing run, as words'],
  ['--warn', 4.5, 'a warning, as words'],
  ['--danger', 4.5, 'a failure, as words'],
  ['--accent', 4.5, 'a link in a card'],
  ['--good-fill', 3, 'a state dot'],
  ['--warn-fill', 3, 'a state dot'],
  ['--danger-fill', 3, 'a state dot'],
  ['--series-1', 3, 'a chart segment'],
  ['--series-2', 3, 'a chart segment'],
  ['--series-3', 3, 'a chart segment'],
  ['--series-4', 3, 'a chart segment'],
  ['--series-5', 3, 'a chart segment'],
  ['--series-6', 3, 'a chart segment'],
  ['--series-7', 3, 'a chart segment'],
]

check('every channel clears its floor on both settings, not just on one', () => {
  const { light, dark } = palettes()
  const short = []
  for (const [name, floor, what] of FLOORS) {
    for (const [setting, map] of [
      ['light', light],
      ['dark', dark],
    ]) {
      for (const ground of GROUNDS) {
        const got = contrast(value(map, name), value(map, ground))
        if (got === null) {
          short.push(`${name} on ${ground} (${setting}): could not be read`)
        } else if (got < floor) {
          short.push(
            `${name} on ${ground} (${setting}): ${got.toFixed(2)} against a floor of ${floor} - ${what}`
          )
        }
      }
    }
  }
  same(short.join('\n'), '', `channels under their floor\n${short.join('\n')}\n`)
})

check('anything the console opens on the body carries the scope with it', () => {
  const escaped = []
  for (const file of FILES) {
    if (!file.endsWith('.jsx')) continue
    const text = readFileSync(join(ROOT, file), 'utf8')
    // The call, not the import beside it.
    const opens = text.split('createPortal(').length - 1
    if (!opens) continue
    const scoped = text.split('data-theme="console"').length - 1
    if (scoped < opens) escaped.push(`${relative('.', file)}: ${opens} opened, ${scoped} scoped`)
  }
  same(escaped.join('\n'), '', `portals drawn outside the console palette\n${escaped.join('\n')}\n`)
})

await finish()

console.log(`console theme: all ${cases.length} cases pass across ${FILES.length} files`)
