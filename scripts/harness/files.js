// How a check reaches files: paths start from the repository root, and every sweep walks the
// whole tree in the same order so two checks read the same files.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

/** A file's text, by its path from the root of the repository. */
export const read = path => readFileSync(join(ROOT, path), 'utf8')

/** Every file under `dir` whose name matches `pattern`, as a full path. */
export function filesUnder(dir, pattern) {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) return filesUnder(full, pattern)
    return pattern.test(entry) ? [full] : []
  })
}
