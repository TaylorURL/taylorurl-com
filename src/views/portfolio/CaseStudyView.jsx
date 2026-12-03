import { useParams } from 'react-router-dom'
import { CallToAction } from '@components/kit/CallToAction'
import { DeviceShowcase } from '@components/kit/DeviceShowcase'
import { FactRow } from '@components/kit/FactRow'
import { PageIntro } from '@components/kit/PageIntro'
import { Prose } from '@components/kit/Prose'
import { Section } from '@components/kit/Section'
import SEO from '@components/seo/SEO'
import ClientTestimonialCard from '@components/reviews/ClientTestimonialCard'
import NotFoundView from '@views/errors/NotFoundView'
import { formatMeasuredDate, portfolioPreviewSrc } from '@constants/portfolio/PortfolioConstants'
import { portfolioStudyBySlug } from '@constants/portfolio/PortfolioStudyConstants'
import { reviewFor } from '@constants/reputation/ReviewConstants'
import { breadcrumbSchema, SITE_URL } from '@constants/seo/SEOConstants'
import { placeOf } from '../../utils/portfolio/WorkUtility'

const STUDY_HEADING = 'text-[24px] font-medium leading-[1.3] tracking-[-0.02em] text-ink'

function Entries({ items }) {
  return items.map(item => (
    <div key={item.title}>
      <h3>{item.title}</h3>
      <p className="!mt-2">{item.body}</p>
    </div>
  ))
}

// A studio product is labelled as one, so it never passes as a client job.
function Study({ project }) {
  const { study, pagespeed, slug } = project

  const studyUrl = `${SITE_URL}/portfolio/${slug}`
  const measured = formatMeasuredDate(pagespeed.measured)
  const review = reviewFor(project.displayUrl)
  const place = project.kind === 'product' ? null : placeOf(project)

  const facts = [
    { label: project.kind === 'product' ? 'Studio product' : 'Business', value: study.sector },
    place && { label: 'Town', value: place },
    { label: 'Google speed', value: `${pagespeed.mobile} mobile · ${pagespeed.desktop} desktop` },
    { label: 'Live site', value: project.displayUrl, href: project.url },
  ].filter(Boolean)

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

      <PageIntro
        title={project.name}
        lead={study.summary}
        media={<DeviceShowcase project={project} eager />}
      />

      <Section tight label="The facts" className="!pt-0">
        <FactRow
          items={facts}
          className={`max-sm:!grid-cols-1 sm:max-lg:!grid-cols-2 ${facts.length < 4 ? 'lg:!grid-cols-3' : ''}`.trim()}
        />
      </Section>

      <Section narrow label="The study" className="!pt-6">
        <Prose className="[&>h2:first-child]:mt-0">
          <h2>What the business does</h2>
          {study.business.map(paragraph => (
            <p key={paragraph}>{paragraph}</p>
          ))}

          <h2>What a visitor can do here</h2>
          <Entries items={study.site} />

          <h2>How it is put together</h2>
          <Entries items={study.build} />
          <p>Built with {study.stack.join(', ')}.</p>

          <h2>How fast it loads</h2>
          <p>
            {project.displayUrl} scores {pagespeed.mobile} on mobile and {pagespeed.desktop} on
            desktop in Google PageSpeed Insights, out of 100, measured on {measured}. A single
            Lighthouse run moves by several points between calls, so each figure is the median of{' '}
            {pagespeed.runs} runs.
          </p>
        </Prose>

        {review && (
          <div className="mt-14">
            <h2 className={`${STUDY_HEADING} mb-6`}>What the client said</h2>
            <ClientTestimonialCard review={review} />
          </div>
        )}
      </Section>

      <CallToAction title="Want your business built like this?" />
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
