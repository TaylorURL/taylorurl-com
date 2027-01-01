import { Link, useParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { MoreLink } from '@components/site/MoreLink'
import { Opening } from '@components/site/Opening'
import { RuledList } from '@components/site/RuledList'
import NotFoundView from '@views/errors/NotFoundView'
import { BLOG_SERIES_INDEX } from '@constants/blog/BlogPostConstants'
import { findSeries } from '@utils/blog/BlogPostUtility'
import { SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { articleFrame } from '@utils/blog/ArticleLayoutUtility'
import './blog.css'

const countOf = series =>
  `${series.posts.length} ${series.posts.length === 1 ? 'article' : 'articles'}`

export default function BlogSeriesView() {
  const { slug } = useParams()
  const series = findSeries(slug)

  if (!series) return <NotFoundView />

  const others = BLOG_SERIES_INDEX.filter(other => other.slug !== series.slug)

  const articles = series.posts.map(post => ({ ...post, minutes: articleFrame(post).minutes }))
  const total = articles.reduce((sum, post) => sum + post.minutes, 0)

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

      <Opening title={series.name} lead={series.description} />

      <Band>
        <h2 className="tu-h2">
          {countOf(series)}, {total} minutes
        </h2>
        <ol className="tu-blog-rows is-told">
          {articles.map(post => (
            <li key={post.slug}>
              <Link to={`/blog/${post.slug}`}>
                <b>{post.title}</b>
                <span>{post.excerpt}</span>
                <small>
                  {post.minutes} min, {post.date}
                </small>
              </Link>
            </li>
          ))}
        </ol>
      </Band>

      <Band ground="pale" className="tu-blog-more">
        <h2 className="tu-h2">Other series</h2>
        <RuledList
          items={others.map(other => ({
            title: other.name,
            detail: other.tagline,
            meta: countOf(other),
            to: `/blog/series/${other.slug}`,
          }))}
        />
        <MoreLink to="/blog">See All Articles</MoreLink>
      </Band>

      <Closing text={`Hi Trenton. I read ${series.name}. Can we talk?`} />
    </>
  )
}
