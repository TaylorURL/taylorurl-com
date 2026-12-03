// Retakes the home page's status board shots, light and dark. Captures the live site by default;
// pass a local URL to shoot an unshipped build. Run: npm run capture:status-board
import { rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BINARY, OUT_DIR, encode, prepare, run } from './shot-renderer.js'

/** The palettes captured, and the file each one is committed as. */
const SHOTS = [
  { theme: 'light', file: 'status-board.webp' },
  { theme: 'dark', file: 'status-board-dark.webp' },
]

const DEFAULT_ORIGIN = 'https://www.taylorurl.com'
const PATH = '/console/status'

// The size the home page declares for the image, at a density that survives
// being drawn on a retina screen at 128% of its card.
const WIDTH = 1200
const HEIGHT = 750
const SCALE = 3

async function main() {
  await prepare()

  const origin = process.argv[2] ?? DEFAULT_ORIGIN

  for (const shot of SHOTS) {
    const output = join(OUT_DIR, shot.file)
    const temp = join(tmpdir(), `status-board-shot-${shot.theme}.png`)
    try {
      const { stdout } = await run(BINARY, [
        '--url',
        `${origin}${PATH}`,
        '--out',
        temp,
        '--width',
        String(WIDTH),
        '--height',
        String(HEIGHT),
        '--scale',
        String(SCALE),
        '--theme',
        shot.theme,
      ])
      // cwebp resizes rather than the renderer, so the detail the extra density
      // bought is spent on the committed pixels instead of thrown away early.
      await encode(temp, output, WIDTH, HEIGHT)
      const { size } = await stat(output)
      console.log(
        `captured ${origin}${PATH} in ${shot.theme} at ${stdout.trim()}, written to ${shot.file} as ${size} bytes`
      )
    } finally {
      await rm(temp, { force: true })
    }
  }
}

await main()
