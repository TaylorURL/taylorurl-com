import { useParams } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { BrandLogo } from '@components/marks/BrandLogo'
import { Band } from '@components/site/Band'
import { ClientBand } from '@components/site/ClientBand'
import { Closing } from '@components/site/Closing'
import SEO from '@components/seo/SEO'
import ClientTestimonialCard from '@components/reviews/ClientTestimonialCard'
import NotFoundView from '@views/errors/NotFoundView'
import { formatMeasuredDate, portfolioPreviewSrc } from '@utils/portfolio/PortfolioUtility'
import { portfolioStudyBySlug } from '@utils/portfolio/PortfolioStudyUtility'
import { reviewFor } from '@utils/reputation/ReviewUtility'
import { SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { placeOf, studyHref } from '@utils/portfolio/WorkUtility'
import { SitePicture } from './parts/SitePicture'
import { cropOf, loudOf, nextOnWalk, whatAndWhere, worldOf } from '@utils/portfolio/WalkUtility'
import './CaseStudy.css'

// Past this many characters a name is set smaller, so it stays within two lines.
const LONG_NAME = 26

function Entries({ items }) {
  return (
    <ul className="tu-study-rows">
      {items.map(item => (
        <li key={item.title}>
          <h3>{item.title}</h3>
          <p>{item.body}</p>
        </li>
      ))}
    </ul>
  )
}

// A studio product is labelled as one, so it never passes as a client job.
function Study({ project }) {
  const { study, pagespeed, slug } = project

  const studyUrl = `${SITE_URL}/portfolio/${slug}`
  const measured = formatMeasuredDate(pagespeed.measured)
  const review = reviewFor(project.displayUrl)
  const place = placeOf(project)
  const next = nextOnWalk(slug)

  return (
    <>
      <SEO
        title={study.title}
        description={study.description}
        path={`/portfolio/${slug}`}
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Portfolio', path: '/portfolio' },
            { name: project.name, path: `/portfolio/${slug}` },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'CreativeWork',
            name: `${project.name} website`,
            headline: study.title,
            description: study.description,
            url: studyUrl,
            mainEntityOfPage: studyUrl,
            image: `${SITE_URL}${portfolioPreviewSrc(project, 'desktop')}`,
            genre: study.sector,
            inLanguage: 'en-US',
            creator: {
              '@type': 'Organization',
              name: 'TaylorURL LLC',
              url: SITE_URL,
            },
            about: {
              '@type': 'Organization',
              name: project.name,
              url: project.url,
              ...(project.location ? { address: project.location } : {}),
            },
          },
        ]}
      />

      <section className="tu-band tu-study-top" style={loudOf(project)}>
        <div className="tu-study-name">
          <h1 className={project.name.length > LONG_NAME ? 'is-long' : undefined}>
            {project.name}
          </h1>
          <div>
            <p className="tu-study-lead">{study.summary}</p>
            <div className="tu-study-visit-it">
              <ActionLink href={project.url} target="_blank" rel="noopener noreferrer">
                Visit {project.displayUrl}
              </ActionLink>
              <p>{[...new Set([study.sector, place])].filter(Boolean).join(', ')}</p>
            </div>
          </div>
        </div>
        {project.widest ? (
          <div className="tu-study-pair" style={{ '--widest': `${project.widest}px` }}>
            <SitePicture project={project} eager sizes={`min(${project.widest}px, 52vw)`} />
            <SitePicture project={project} wide="phone" />
          </div>
        ) : (
          <SitePicture project={project} eager />
        )}
      </section>

      <Band ground="white" className="tu-study-does">
        <h2>What the business does</h2>
        <div>
          {study.business.map(paragraph => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </Band>

      <Band ground="pale" className="tu-study-visit">
        <SitePicture project={project} wide="phone" />
        <div>
          <h2>What a visitor can do here</h2>
          <Entries items={study.site} />
        </div>
      </Band>

      <Band ground="white" className="tu-study-build">
        <h2>How it is put together</h2>
        <Entries items={study.build} />
        <p>Built with {study.stack.join(', ')}.</p>
      </Band>

      <section className="tu-band tu-study-speed" style={worldOf(project)}>
        <h2>How fast it loads</h2>
        <p className="tu-brand">
          <BrandLogo name="google" tile />
          <span>
            Google PageSpeed Insights scores for {project.displayUrl}, out of 100, measured on{' '}
            {measured}. A single Lighthouse run moves by several points between calls, so each
            figure is the median of {pagespeed.runs} runs.
          </span>
        </p>
        <dl>
          <div>
            <dt>Mobile</dt>
            <dd>{pagespeed.mobile}</dd>
          </div>
          <div>
            <dt>Desktop</dt>
            <dd>{pagespeed.desktop}</dd>
          </div>
        </dl>
      </section>

      {review && (
        <Band ground="pale" className="tu-study-said">
          <h2>What the client said</h2>
          <ClientTestimonialCard review={review} />
        </Band>
      )}

      <ClientBand project={next} className={`tu-study-next ${cropOf(next)}`.trim()}>
        <h2>Next: {next.name}</h2>
        <p>{whatAndWhere(next)}</p>
        <ActionLink to={studyHref(next)}>
          How it was built<span className="sr-only">: {next.name}</span>
        </ActionLink>
      </ClientBand>

      <Closing text="Hi Trenton. I want my business built like this." />
    </>
  )
}

export default function CaseStudyView() {
  const { slug } = useParams()
  const project = portfolioStudyBySlug(slug)

  // Only known slugs are prerendered, so a mistyped or retired URL lands here in the browser.
  if (!project) return <NotFoundView />

  return <Study project={project} />
}
