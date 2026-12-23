import { Link } from 'react-router-dom'
import { ClientShot } from '@components/site/ClientShot'
import { Reading } from '@components/site/Reading'
import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { sanitizeBlogHtml } from '@utils/blog/SanitizeBlogHTMLUtility'

// One picture to a part: the first client it names whose site has not been shown yet.
function clientsShown(parts) {
  const shown = new Set()
  return parts.map(part => {
    const text = part.blocks.map(block => block.text).join(' ')
    const named = PORTFOLIO_PROJECTS.filter(
      project => project.hasStudy && !shown.has(project) && text.includes(project.name)
    ).sort((a, b) => text.indexOf(a.name) - text.indexOf(b.name))[0]
    if (named) shown.add(named)
    return named
  })
}

function Paragraphs({ blocks, client }) {
  const at = client && blocks.findIndex(block => block.text.includes(client.name))
  return blocks.map((block, index) => [
    <p key={index} dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(block.text) }} />,
    index === at && (
      <figure key="client">
        <ClientShot project={client} sizes="(min-width: 1000px) 56vw, 100vw" />
        <figcaption>
          <Link to={`/portfolio/${client.slug}`}>{client.name}</Link>
        </figcaption>
      </figure>
    ),
  ])
}

/**
 * The article text, each heading beside what is under it. The heading's id sits on its part, since
 * a heading held on screen has no fixed place for a link to land on.
 * @param {{ parts: Array<{ id?: string, text?: string, blocks: object[] }>, children: React.ReactNode }} props
 *   `children` is what stands beside the opening paragraphs.
 */
export default function ArticleBody({ parts, children }) {
  const clients = clientsShown(parts)
  return parts.map((part, index) => (
    <section key={part.id ?? 'opening'} id={part.id} className="tu-article-part">
      {part.id ? <h2>{part.text}</h2> : children}
      <Reading>
        <Paragraphs blocks={part.blocks} client={clients[index]} />
      </Reading>
    </section>
  ))
}
