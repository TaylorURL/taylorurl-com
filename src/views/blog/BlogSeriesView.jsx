import { Link, useParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { Opening } from '@components/site/Opening'
import { RuledList } from '@components/site/RuledList'
import NotFoundView from '@views/errors/NotFoundView'
import { BLOG_SERIES_INDEX } from '@constants/blog/BlogPostConstants'
import { findSeries } from '@utils/blog/BlogPostUtility'
import { SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { articleFrame } from '@utils/blog/ArticleLayoutUtility'
import './blog.css'

// Each article's step starts where the one before it ends, on a line as long as the whole series.
function stepsOf(posts) {
  let from = 0
  const steps = posts.map(post => {
    const { minutes } = articleFrame(post)
    const step = { post, minutes, from }
    from += minutes
    return step
  })
  return steps.map(step => ({ ...step, late: step.from + step.minutes / 2 > from / 2, all: from }))
}

const countOf = series =>
  `${series.posts.length} ${series.posts.length === 1 ? 'article' : 'articles'}`

export default function BlogSeriesView() {
  const { slug } = useParams()
  const series = findSeries(slug)

  if (!series) return <NotFoundView />

  const others = BLOG_SERIES_INDEX.filter(other => other.slug !== series.slug)

  const steps = stepsOf(series.posts)

  return (
    <>
      <SEO
        title={`${series.name}: ${series.tagline}`}
        description={series.description}
        path={`/blog/series/${series.slug}`}
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Blog', path: '/blog' },
            { name: series.name, path: `/blog/series/${series.slug}` },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: series.name,
            description: series.description,
            url: `${SITE_URL}/blog/series/${series.slug}`,
            isPartOf: { '@type': 'Blog', name: 'TaylorURL Blog', url: `${SITE_URL}/blog` },
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: series.posts.length,
              itemListElement: series.posts.map((post, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                url: `${SITE_URL}/blog/${post.slug}`,
                name: post.title,
              })),
            },
          },
        ]}
      />

      <Opening ground="navy" title={series.name} lead={series.description} className="tu-series">
        <h2>
          {countOf(series)}, {steps[0].all} minutes
        </h2>
        <div
          className="tu-stair"
          style={{ '--all': steps[0].all, '--count': steps.length }}
          aria-hidden="true"
        >
          {steps.map(({ post, minutes, from }, index) => (
            <span key={post.slug} style={{ '--from': from, '--mins': minutes }}>
              {index + 1}
            </span>
          ))}
        </div>
        <ol style={{ '--all': steps[0].all }}>
          {steps.map(({ post, minutes, from, late }, index) => (
            <li
              key={post.slug}
              className={late ? 'is-late' : undefined}
              style={{ '--from': from, '--mins': minutes }}
            >
              <Link to={`/blog/${post.slug}`}>
                <span className="tu-step" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="tu-step-words">
                  <b>{post.title}</b>
                  <span>{post.excerpt}</span>
                  <small>
                    {minutes} min, {post.date}
                  </small>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </Opening>

      <Band className="tu-series-others">
        <h2>Other series</h2>
        <RuledList
          items={others.map(other => ({
            title: other.name,
            detail: other.tagline,
            meta: countOf(other),
            to: `/blog/series/${other.slug}`,
          }))}
        />
        <ActionLink to="/blog" kind="text">
          See All Articles
        </ActionLink>
      </Band>

      <Closing text={`Hi Trenton. I read ${series.name}. Can we talk?`} />
    </>
  )
}
