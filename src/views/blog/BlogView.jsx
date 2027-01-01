import { Link } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { MoreLink } from '@components/site/MoreLink'
import { Opening } from '@components/site/Opening'
import { BLOG_POSTS, BLOG_SERIES_INDEX } from '@constants/blog/BlogPostConstants'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { articleFrame } from '@utils/blog/ArticleLayoutUtility'
import { retryable } from '@services/loading/RetryImageService'
import './blog.css'

// Its picture is the form it is about, so a new lead needs its own.
const LEAD = BLOG_POSTS.find(post => post.slug === 'why-nobodys-filling-out-your-contact-form')

const SERIES = BLOG_SERIES_INDEX.map(series => ({
  ...series,
  posts: series.posts
    .filter(post => post !== LEAD)
    .map(post => ({ ...post, minutes: articleFrame(post).minutes })),
}))

export default function BlogView() {
  return (
    <>
      <SEO
        title="Website & Google Tips for Baytown Businesses"
        description="Plain-English notes on websites, Google, and getting more customers, written for small businesses around Baytown, Houston, and Southeast Texas."
        path="/blog"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Blog', path: '/blog' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Blog',
            name: 'TaylorURL Blog',
            url: `${SITE_URL}/blog`,
            description:
              'Plain-English notes on websites, Google, and getting more customers, written for small businesses in Baytown and the Houston area.',
            publisher: { '@id': BUSINESS_ID },
          },
        ]}
      />

      <Opening
        title="Straight answers about websites and Google."
        lead="Why customers can’t find you on Google, and what to fix first on the site they do land on."
      >
        <nav aria-label="Series">
          <ul className="tu-blog-jump">
            {SERIES.map(series => (
              <li key={series.slug}>
                <a href={`#${series.slug}`}>{series.name}</a>
              </li>
            ))}
          </ul>
        </nav>
      </Opening>

      <Band className="tu-blog-lead">
        <div>
          <h2 className="tu-h2">
            <Link to={`/blog/${LEAD.slug}`}>{LEAD.title}</Link>
          </h2>
          <p>{LEAD.excerpt}</p>
          <p>{articleFrame(LEAD).minutes} min</p>
          <MoreLink to={`/blog/${LEAD.slug}`}>Read It</MoreLink>
        </div>
        <figure>
          <img
            src="/images/blog/hollingshead-harbor-application.webp"
            alt="The first questions of the Hollingshead Harbor job application: position, experience, licenses and start date"
            width={1536}
            height={1440}
            fetchPriority="high"
            decoding="sync"
            {...retryable()}
          />
          <figcaption>
            The top of the job application on{' '}
            <Link to="/portfolio/hollingshead-harbor">Hollingshead Harbor</Link>
          </figcaption>
        </figure>
      </Band>

      <Band ground="pale" className="tu-blog-index" label="All articles">
        {SERIES.map(series => (
          <section key={series.slug} id={series.slug}>
            <h2 className="tu-h2">{series.name}</h2>
            <p>
              {series.tagline}
              <MoreLink to={`/blog/series/${series.slug}`}>See the Series</MoreLink>
            </p>
            <ul className="tu-blog-rows">
              {series.posts.map(post => (
                <li key={post.slug}>
                  <Link to={`/blog/${post.slug}`}>
                    <b>{post.title}</b>
                    <span>{post.minutes} min</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Band>

      <Closing text="Hi Trenton. I have a question about my website." />
    </>
  )
}
