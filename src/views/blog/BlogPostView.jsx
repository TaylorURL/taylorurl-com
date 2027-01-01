import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import ArticleBody from '@components/articles/ArticleBody'
import ArticleContents from '@components/articles/ArticleContents'
import ShareBar from '@components/articles/ShareBar'
import SEO from '@components/seo/SEO'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { MoreLink } from '@components/site/MoreLink'
import { Opening } from '@components/site/Opening'
import { RuledList } from '@components/site/RuledList'
import NotFoundView from '@views/errors/NotFoundView'
import { BLOG_POSTS } from '@constants/blog/BlogPostConstants'
import { findSeries, relatedPosts } from '@utils/blog/BlogPostUtility'
import { SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { articleFrame } from '@utils/blog/ArticleLayoutUtility'
import './blog.css'

const MAX_DESCRIPTION_LENGTH = 160

function clampDescription(text) {
  if (!text || text.length <= MAX_DESCRIPTION_LENGTH) return text
  const cut = text.slice(0, MAX_DESCRIPTION_LENGTH - 1)
  return `${cut.slice(0, cut.lastIndexOf(' ')).trimEnd()}…`
}

// The one after this in its series, round to the first again, then the rest of what is related.
function readNext(post, series) {
  const place = series ? series.posts.findIndex(other => other.slug === post.slug) : -1
  const next = series?.posts[(place + 1) % series.posts.length]
  const related = relatedPosts(post)
  if (!next || next.slug === post.slug) return related
  return [next, ...related.filter(other => other.slug !== next.slug)]
}

function Article({ post }) {
  const frame = useMemo(() => articleFrame(post), [post])
  const series = findSeries(post.series)
  const nextUp = readNext(post, series)
  const publishedTime = new Date(post.date).toISOString()

  return (
    <>
      <SEO
        title={post.title}
        description={clampDescription(post.excerpt)}
        path={`/blog/${post.slug}`}
        ogType="article"
        article={{
          publishedTime,
          section: post.category,
        }}
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Blog', path: '/blog' },
            { name: post.title, path: `/blog/${post.slug}` },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: post.title,
            description: post.excerpt,
            datePublished: publishedTime,
            articleSection: post.category,
            wordCount: frame.words,
            author: {
              '@type': 'Person',
              name: 'Trenton Taylor',
              url: `${SITE_URL}/about`,
            },
            publisher: {
              '@type': 'Organization',
              name: 'TaylorURL LLC',
              legalName: 'TaylorURL LLC',
              founder: {
                '@type': 'Person',
                name: 'Trenton Taylor',
              },
              logo: {
                '@type': 'ImageObject',
                url: `${SITE_URL}/images/TaylorURL-Logo.png`,
              },
            },
            mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
            ...(series
              ? {
                  isPartOf: {
                    '@type': 'CreativeWorkSeries',
                    name: series.name,
                    url: `${SITE_URL}/blog/series/${series.slug}`,
                  },
                }
              : {}),
          },
        ]}
      />

      <article>
        <Opening title={post.title} className="tu-article-top">
          <p className="tu-article-facts">
            <span>{frame.minutes} min</span>
            <span>{post.date}</span>
            {series && <Link to={`/blog/series/${series.slug}`}>{series.name}</Link>}
          </p>
        </Opening>
        <Band className="tu-article" label="Article">
          <ArticleContents parts={frame.parts} />
          <div>
            <ArticleBody parts={frame.parts} />
            <ShareBar title={post.title} path={`/blog/${post.slug}`} />
          </div>
        </Band>
      </article>

      {nextUp.length > 0 && (
        <Band ground="pale" className="tu-blog-more">
          <h2 className="tu-h2">{series ? `Next in ${series.name}` : 'Read next'}</h2>
          <RuledList
            items={nextUp.map(other => ({
              title: other.title,
              detail: other.excerpt,
              meta: `${articleFrame(other).minutes} min`,
              to: `/blog/${other.slug}`,
            }))}
          />
          <MoreLink to="/blog">See All Articles</MoreLink>
        </Band>
      )}

      <Closing text={`Hi Trenton. I read “${post.title}” and I have a question about my site.`} />
    </>
  )
}

export default function BlogPostView() {
  const { slug } = useParams()
  const post = BLOG_POSTS.find(entry => entry.slug === slug)

  if (!post) return <NotFoundView />

  // Keyed on slug so one article's state doesn't carry into the next.

  return <Article key={post.slug} post={post} />
}
