import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CallToAction } from '@components/kit/CallToAction'
import { Grid } from '@components/kit/Grid'
import { LinkCard } from '@components/kit/LinkCard'
import { PageIntro } from '@components/kit/PageIntro'
import { Section } from '@components/kit/Section'
import { SectionHead } from '@components/kit/SectionHead'
import { TYPE } from '@constants/kit/KitStyleConstants'
import SEO from '@components/seo/SEO'
import NotFoundView from '@views/errors/NotFoundView'
import ShareBar from '@components/articles/ShareBar'
import ArticleBody from '@components/articles/ArticleBody'
import { BLOG_POSTS, findSeries, relatedPosts } from '@constants/blog/BlogPostConstants'
import { articleFrame } from '@utils/blog/ArticleLayoutUtility'
import { breadcrumbSchema, SITE_URL } from '@constants/seo/SEOConstants'
import { postMeta } from '../../utils/blog/PostMetaUtility'

const MAX_DESCRIPTION_LENGTH = 160

function clampDescription(text) {
  if (!text || text.length <= MAX_DESCRIPTION_LENGTH) return text
  const cut = text.slice(0, MAX_DESCRIPTION_LENGTH - 1)
  return `${cut.slice(0, cut.lastIndexOf(' ')).trimEnd()}…`
}

// Headings keep their ids so links into a section still land on it.
function Article({ post }) {
  const frame = useMemo(() => articleFrame(post), [post])
  const series = findSeries(post.series)
  const related = relatedPosts(post)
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

      <PageIntro title={post.title} lead={post.excerpt} actions={false} />

      <Section className="!pt-2" label="Article">
        <article className="mx-auto max-w-[720px]">
          <p className={TYPE.small}>
            {post.date} · {post.readTime}
            {series && (
              <>
                {' · '}
                <Link
                  to={`/blog/series/${series.slug}`}
                  className="text-[color:var(--link)] transition-colors duration-150 hover:text-ink"
                >
                  {series.name}
                </Link>
              </>
            )}
          </p>
          <div className="mt-8">
            <ArticleBody post={post} sections={frame.sections} />
          </div>
          <div className="mt-14">
            <ShareBar title={post.title} path={`/blog/${post.slug}`} />
          </div>
        </article>
      </Section>

      {related.length > 0 && (
        <Section label="Read next">
          <SectionHead title="Read next" link={{ to: '/blog', label: 'See All Articles' }} />
          <Grid cols={3}>
            {related.map(next => (
              <LinkCard
                key={next.slug}
                to={`/blog/${next.slug}`}
                meta={postMeta(next)}
                title={next.title}
              />
            ))}
          </Grid>
        </Section>
      )}

      <CallToAction title="Need help with your website?" />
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
