import { Prose } from '@components/kit/Prose'
import { sanitizeBlogHtml } from '@utils/blog/SanitizeBlogHTMLUtility'

/**
 * The article text. Heading ids come from the measured sections, because two headings can produce
 * the same id and links into the article must match.
 *
 * @param {{ post: object, sections: Array<{ id: string, block: number }> }} props
 *   The article, and the sections its headings open.
 */
export default function ArticleBody({ post, sections }) {
  const idOf = new Map(sections.map(section => [section.block, section.id]))

  return (
    <Prose>
      {post.content.map((block, index) => {
        if (block.type === 'h2') {
          return (
            <h2 key={index} id={idOf.get(index)} className="scroll-mt-24">
              {block.text}
            </h2>
          )
        }
        return (
          <p
            key={index}
            className={index === 0 ? '!mt-0' : undefined}
            dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(block.text) }}
          />
        )
      })}
    </Prose>
  )
}
