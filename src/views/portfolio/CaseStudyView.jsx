import './CaseStudy.css'
import { useParams } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { BrandLogo } from '@components/marks/BrandLogo'
import { Band } from '@components/site/Band'
import { ClientRows } from '@components/portfolio/ClientRows'
import { ClientShot } from '@components/site/ClientShot'
import { Closing } from '@components/site/Closing'
import { Opening } from '@components/site/Opening'
import SEO from '@components/seo/SEO'
import ClientTestimonialCard from '@components/reviews/ClientTestimonialCard'
import NotFoundView from '@views/errors/NotFoundView'
import { SITE_URL } from '@constants/seo/SEOConstants'
import { nextListed } from '@utils/portfolio/ClientOfferUtility'
import { formatMeasuredDate, portfolioPreviewSrc } from '@utils/portfolio/PortfolioUtility'
import { portfolioStudyBySlug } from '@utils/portfolio/PortfolioStudyUtility'
import { placeOf } from '@utils/portfolio/WorkUtility'
import { reviewFor } from '@utils/reputation/ReviewUtility'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'

function Entries({ items }) {
  return (
    <ul className="tu-wk-list">
      {items.map(item => (
        <li key={item.title}>
          <h3 className="tu-h3">{item.title}</h3>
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
  const next = nextListed(slug)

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

      <Opening
        title={project.name}
        lead={study.summary}
        actions={
          <>
            <ActionLink href={project.url} target="_blank" rel="noopener noreferrer">
              Visit {project.displayUrl}
            </ActionLink>
            <p>{[...new Set([study.sector, place])].filter(Boolean).join(', ')}</p>
          </>
        }
      >
        <div className="tu-wk-shot">
          <ClientShot project={project} eager sizes="(min-width: 1336px) 1240px, 100vw" />
        </div>
      </Opening>

      <Band className="tu-wk-split">
        <h2 className="tu-h2">What the business does</h2>
        <div className="tu-wk-words">
          {study.business.map(paragraph => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </Band>

      <Band ground="pale" className="tu-wk-split">
        <div>
          <h2 className="tu-h2">What a visitor can do here</h2>
          <div className="tu-wk-shot tu-study-phone">
            <ClientShot project={project} shape="phone" />
          </div>
        </div>
        <Entries items={study.site} />
      </Band>

      <Band className="tu-wk-split">
        <div>
          <h2 className="tu-h2">How fast it loads</h2>
          <p className="tu-brand">
            <BrandLogo name="google" />
            <span>
              Google PageSpeed Insights scores for {project.displayUrl}, out of 100, measured on{' '}
              {measured}. A single Lighthouse run moves by several points between calls, so each
              figure is the median of {pagespeed.runs} runs.
            </span>
          </p>
        </div>
        <dl className="tu-study-speed">
          <div>
            <dt>Mobile</dt>
            <dd>{pagespeed.mobile}</dd>
          </div>
          <div>
            <dt>Desktop</dt>
            <dd>{pagespeed.desktop}</dd>
          </div>
        </dl>
      </Band>

      <Band ground="pale" className="tu-wk-split">
        <div>
          <h2 className="tu-h2">For your IT person</h2>
          <p>Built with {study.stack.join(', ')}.</p>
        </div>
        <Entries items={study.build} />
      </Band>

      {review && (
        <Band className="tu-wk-split">
          <h2 className="tu-h2">
            {project.kind === 'product' ? 'A review of my work' : 'What the client said'}
          </h2>
          <ClientTestimonialCard review={review} />
        </Band>
      )}

      <Band ground={review ? 'pale' : 'white'}>
        <h2 className="tu-h2 tu-study-next">Next</h2>
        <ClientRows projects={[next]} />
      </Band>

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
