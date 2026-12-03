/**
 * Re-captures the home page's process shots (`public/home/step-*.webp`, light and dark, plus phone
 * cuts) from the live site or a given URL, framed on a selector with `status-board-shot.swift`.
 */
import { rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BINARY, OUT_DIR, encode, prepare, run } from './shot-renderer.js'

// The two shots in step order. `selector` frames the shot, `pad` is space above it, `settle` is
// wait time for the page to fill.
const SHOTS = [
  { name: 'step-enquiry', path: '/contact', selector: 'form', pad: 100 },
  { name: 'step-plan', path: '/process', selector: '.panel-static article:nth-child(2)', pad: 0 },
]

const PALETTES = ['light', 'dark']

const DEFAULT_ORIGIN = 'https://www.taylorurl.com'

// Captured narrow because the shot is shown about a third of the page width; full width would be
// unreadable.
const WIDTH = 760
const HEIGHT = 475

// What the file is written at, which is twice the layout so a retina screen has
// something to spend, off a raster taken at three times it.
const COMMITTED = WIDTH * 2
const SCALE = 3

// The narrow cut, for a phone that would otherwise spend four times the bytes on
// a picture it draws at half the width.
const NARROW = WIDTH

/** What a palette's file is called. The light one carries no suffix. */
const fileFor = (name, palette) => `${name}${palette === 'dark' ? '-dark' : ''}.webp`

async function main() {
  await prepare()

  const origin = process.argv[2] ?? DEFAULT_ORIGIN
  const only = process.argv.slice(3)
  const wanted = only.length ? SHOTS.filter(shot => only.includes(shot.name)) : SHOTS
  if (!wanted.length) throw new Error(`no shot named ${only.join(', ')}`)

  for (const shot of wanted) {
    for (const palette of PALETTES) {
      const file = fileFor(shot.name, palette)
      const output = join(OUT_DIR, file)
      const narrow = join(OUT_DIR, file.replace(/\.webp$/, `-${NARROW}.webp`))
      const temp = join(tmpdir(), `${shot.name}-${palette}.png`)
      try {
        const { stdout } = await run(BINARY, [
          '--url',
          `${origin}${shot.path}`,
          '--out',
          temp,
          '--width',
          String(WIDTH),
          '--height',
          String(HEIGHT),
          '--scale',
          String(SCALE),
          '--selector',
          shot.selector,
          '--pad',
          String(shot.pad),
          ...(shot.settle ? ['--settle', String(shot.settle)] : []),
          '--theme',
          palette,
        ])
        // cwebp does the resizing, so the extra density goes into the final pixels.
        for (const [target, width, height] of [
          [output, COMMITTED, COMMITTED * (HEIGHT / WIDTH)],
          [narrow, NARROW, Math.round((HEIGHT / WIDTH) * NARROW)],
        ]) {
          await encode(temp, target, width, height)
        }
        const [wide, small] = await Promise.all([stat(output), stat(narrow)])
        console.log(
          `captured ${origin}${shot.path} at ${shot.selector} in ${palette} at ${stdout.trim()}, ` +
            `written as ${file} (${wide.size} bytes) and its ${NARROW} cut (${small.size} bytes)`
        )
      } finally {
        await rm(temp, { force: true })
      }
    }
  }
}

await main()
