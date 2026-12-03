import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

/**
 * Fills `public/` files (robots.txt, site.webmanifest) per site and removes files the current
 * site must not serve. Markers use each file's own comment syntax; JSON gets tokens only.
 * In `vite dev` these files are served unfilled, with the tokens still in them.
 */

const TOKEN = /%SITE_([A-Z_]+)%/g

/** Explicit token table so a token cannot reach a record field not meant for a public document. */
const values = site => ({
  ORIGIN: site.origin,
  BRAND: site.brandName,
  SHORT_NAME: site.shortName,
  INSTALL_DESCRIPTION: site.installDescription,
})

/** `# site:flag` … `# /site:flag` regions, kept or cut by the record's flag; marker lines are always removed. */
const FENCE = /[ \t]*# site:([a-zA-Z]+)\n([\s\S]*?)[ \t]*# \/site:\1\n/g

const STRAY = /^[ \t]*# \/?site:[a-zA-Z]+$/m

/**
 * Fills one `public/` document for one site. Throws on an unfilled token or an unmatched fence
 * marker, since both would ship silently.
 *
 * @param {string} text The file as it sits in `public/`.
 * @param {string} name Which file, for the error message.
 * @param {object} site The resolved record.
 * @param {boolean} fenced Whether this file's syntax can carry fence markers.
 * @returns {string}
 */
function withSiteValues(text, name, site = SITE, fenced = true) {
  const table = values(site)

  const cut = fenced ? text.replace(FENCE, (whole, flag, body) => (site[flag] ? body : '')) : text

  const stray = cut.match(STRAY)
  if (stray) {
    throw new Error(
      `site-static: unmatched fence marker "${stray[0].trim()}" in ${name} — ` +
        'the region it opens is being published unconditionally'
    )
  }

  return cut.replace(TOKEN, (whole, token) => {
    const value = table[token]
    if (value === undefined || value === null) {
      throw new Error(`site-static: ${whole} has no value for site "${site.key}" in ${name}`)
    }
    return String(value)
  })
}

const DOCUMENTS = [
  ['robots.txt', true],
  ['site.webmanifest', false],
]

/**
 * Paths under `public/` each site does not serve. Listed per site, not by rule, so a new folder
 * is never published on both domains silently; a site key with no entry throws.
 */
const NOT_SERVED = {
  taylorurl: ['og-taylorwebsite.png'],
  taylorwebsite: [
    'portfolio',
    'site-icons',
    'social',
    'home',
    'images/reviews',
    'images/email',
    'images/bbb-accredited-business-black.png',
    'images/trenton-taylor-email.jpg',
    'og.png',
  ],
}

/** Throws if a rendered page still names a removed file by src, srcset or url(); hrefs are checked by check-internal-links. */
async function refuseReferences(outDir, removed) {
  const names = await readdir(outDir, { recursive: true })
  const pages = names.filter(name => name.endsWith('.html'))
  const addressed = removed.map(path => [
    path,
    new RegExp(`["'(=]/${path.replace(/[.]/g, '\\$&')}(?=["')\\s/]|$)`),
  ])
  const faults = []
  for (const page of pages) {
    const html = await readFile(join(outDir, page), 'utf8')
    for (const [path, pattern] of addressed) {
      if (pattern.test(html)) faults.push(`${page} names /${path}`)
    }
  }
  if (faults.length) {
    throw new Error(
      `site-static: ${SITE.key} renders a reference to a file it does not serve: ${faults.join(', ')}`
    )
  }
}

/** Registered last: the prerendered pages it checks are written at closeBundle by the prerender plugin. */
export default function siteStaticPlugin() {
  let outDir = 'dist'
  return {
    name: 'taylorurl-site-static',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    async closeBundle() {
      for (const [name, fenced] of DOCUMENTS) {
        const path = join(outDir, name)
        const source = await readFile(path, 'utf8')
        await writeFile(path, withSiteValues(source, name, SITE, fenced), 'utf8')
      }

      const removed = NOT_SERVED[SITE.key]
      if (!removed) {
        throw new Error(`site-static: no site "${SITE.key}" in the list of what each site serves`)
      }
      await refuseReferences(outDir, removed)
      for (const path of removed) {
        await rm(join(outDir, path), { force: true, recursive: true })
      }
    },
  }
}
