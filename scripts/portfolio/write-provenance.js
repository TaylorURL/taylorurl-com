#!/usr/bin/env node
// Writes `src/constants/portfolio/portfolio-provenance.json` from a day's PageSpeed runs (JSONL).
// Keeps a url's old record when a run is incomplete; output is ordered and formatted for stable diffs.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { format, resolveConfig } from 'prettier'
import { PORTFOLIO_PROJECTS } from '../../src/constants/portfolio/PortfolioConstants.js'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')
const PROVENANCE = resolve(ROOT, 'src/constants/portfolio/portfolio-provenance.json')

const [scratchPath] = process.argv.slice(2)
if (!scratchPath) {
  console.error('Name the PageSpeed scratch JSONL to read. Nothing written.')
  process.exit(2)
}

let records
try {
  records = readFileSync(scratchPath, 'utf8')
    .split('\n')
    .filter(line => line.trim() !== '')
    .map(line => JSON.parse(line))
} catch (cause) {
  console.error(`Cannot read ${scratchPath} as JSON lines: ${cause.message}`)
  process.exit(2)
}

// An empty pass is a failed measurement; writing it would empty the record every figure is held to.
const measurements = records.filter(record => record.portfolio === true)
if (measurements.length === 0) {
  console.error(`No portfolio measurements in ${scratchPath}. Nothing written.`)
  process.exit(1)
}

const byUrl = new Map()
for (const record of measurements) {
  const strategies = byUrl.get(record.url) ?? {}
  strategies[record.strategy] = record
  byUrl.set(record.url, strategies)
}

const held = JSON.parse(readFileSync(PROVENANCE, 'utf8')).readings ?? {}

const readings = {}
const kept = []
for (const project of PORTFOLIO_PROJECTS) {
  const { mobile, desktop } = byUrl.get(project.url) ?? {}
  const measured = mobile?.status === 'OK' && desktop?.status === 'OK'

  if (!measured) {
    if (!held[project.url]) {
      console.error(
        `${project.slug} was not measured on both strategies and has no record to keep. Nothing written.`
      )
      process.exit(1)
    }
    readings[project.url] = held[project.url]
    kept.push(project.slug)
    continue
  }

  readings[project.url] = {
    slug: mobile.slug,
    mobile: mobile.median,
    desktop: desktop.median,
    measured: mobile.measured_at.slice(0, 10),
    runs: { mobile: mobile.runs_of_record, desktop: desktop.runs_of_record },
    confirmed: { mobile: Boolean(mobile.confirmed), desktop: Boolean(desktop.confirmed) },
  }
}

const today = new Date().toISOString().slice(0, 10)
const record = { measured: today, readings }

// Written one field per line before formatting, because Prettier keeps an object as tall as it
// was given, which keeps each reading a readable block.
const style = (await resolveConfig(PROVENANCE)) ?? {}
writeFileSync(
  PROVENANCE,
  await format(JSON.stringify(record, null, 2), { ...style, parser: 'json' })
)

console.log(
  `portfolio-provenance.json written: ${Object.keys(readings).length} records, measured ${today}` +
    (kept.length > 0 ? ` — prior record kept for ${kept.join(', ')}` : '')
)
