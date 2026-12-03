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

function articleWords(post) {
  return post.content.reduce((total, block) => {
    const words = plainText(block.text)
    return total + (words ? words.split(' ').length : 0)
  }, 0)
}

/**
 * The article's h2 sections (with anchor ids) and word count.
 * @param {object} post - The article.
 * @returns {{ sections: Array<{ id: string, text: string, block: number }>, words: number }}
 */
export function articleFrame(post) {
  return { sections: articleSections(post), words: articleWords(post) }
}
