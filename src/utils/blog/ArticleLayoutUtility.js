// Everything here must be pure: pages are prerendered then hydrated, and a differing anchor breaks links.

const TAG = /<[^>]*>/g

function plainText(html) {
  return html.replace(TAG, '').replace(/\s+/g, ' ').trim()
}

function anchorId(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Duplicate ids get a suffix on the later heading, so the first keeps the clean fragment outside links use.
function articleSections(post) {
  const taken = new Map()
  const sections = []

  post.content.forEach((block, index) => {
    if (block.type !== 'h2') return
    const base = anchorId(block.text)
    const seen = taken.get(base) || 0
    taken.set(base, seen + 1)
    sections.push({ id: seen === 0 ? base : `${base}-${seen + 1}`, text: block.text, block: index })
  })

  return sections
}

function wordsIn(blocks) {
  return blocks.reduce((total, block) => {
    const words = plainText(block.text)
    return total + (words ? words.split(' ').length : 0)
  }, 0)
}

/**
 * The article cut at its headings. The first part is what comes before any heading, so it has no
 * id and no text of its own.
 */
function articleParts(post) {
  const starts = [{ block: -1 }, ...articleSections(post)]
  return starts
    .map((start, index) => {
      const blocks = post.content.slice(start.block + 1, starts[index + 1]?.block)
      return { id: start.id, text: start.text, blocks, words: wordsIn(blocks) }
    })
    .filter(part => part.blocks.length > 0)
}

const WORDS_A_MINUTE = 200

/**
 * The article's parts (with anchor ids and blocks), its word count and the minutes it takes to read.
 * @param {object} post - The article.
 * @returns {{ parts: Array<{ id?: string, text?: string, blocks: object[], words: number }>, words: number, minutes: number }}
 */
export function articleFrame(post) {
  const words = wordsIn(post.content)
  return { parts: articleParts(post), words, minutes: Math.ceil(words / WORDS_A_MINUTE) }
}
