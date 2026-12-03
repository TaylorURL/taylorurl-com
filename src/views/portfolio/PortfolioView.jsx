import { CallToAction } from '@components/kit/CallToAction'
import { Grid } from '@components/kit/Grid'
import { PageIntro } from '@components/kit/PageIntro'
import { Section } from '@components/kit/Section'
import { WorkCard } from '@components/kit/WorkCard'
import SEO from '@components/seo/SEO'
import { PORTFOLIO_PROJECTS, formatMeasuredDate } from '@constants/portfolio/PortfolioConstants'
import { breadcrumbSchema, SITE_URL } from '@constants/seo/SEOConstants'
import { detailOf, studyHref } from '../../utils/portfolio/WorkUtility'

// Score, run count and date come from the saved entry, so a card can never disagree with its case study.
function Detail({ project }) {
  return (
    <>
      {detailOf(project)}
      <span className="mt-3 block text-ink-soft">
        PageSpeed {project.pagespeed.mobile} mobile · {project.pagespeed.desktop} desktop
      </span>
      <span className="block">
        Median of {project.pagespeed.runs} runs, {formatMeasuredDate(project.pagespeed.measured)}
      </span>
    </>
  )
}

export default function PortfolioView() {
  return (
    <>
      <SEO
        title="Recent Client Websites in Baytown, TX"
        description="Websites built for small businesses around Baytown and Houston. Every entry links to the live site and shows its measured Google PageSpeed score."
        path="/portfolio"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Portfolio', path: '/portfolio' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'TaylorURL portfolio',
            url: `${SITE_URL}/portfolio`,
            hasPart: PORTFOLIO_PROJECTS.map(project => ({
              '@type': 'WebSite',
              name: project.name,
              url: project.url,
              description: project.description,
            })),
          },
        ]}
      />

      <PageIntro
        title="Every site here is live."
        lead="Businesses around Baytown and Houston, each site built from scratch, hosted, and looked after by me."
      />

      <Section label="Work" className="!pt-4">
        <Grid cols={3}>
          {PORTFOLIO_PROJECTS.map((project, index) => (
            <WorkCard
              key={project.slug}
              project={project}
              to={studyHref(project)}
              detail={<Detail project={project} />}
              eager={index < 3}
            />
          ))}
        </Grid>
      </Section>

      <CallToAction title="Want your business in this list?" />
    </>
  )
}
