import './Portfolio.css'
import { Link } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { BrandLogo } from '@components/marks/BrandLogo'
import { ClientRows } from '@components/portfolio/ClientRows'
import { Closing } from '@components/site/Closing'
import { Opening } from '@components/site/Opening'
import { PhoneLink } from '@components/site/PhoneLink'
import SEO from '@components/seo/SEO'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { SITE_URL } from '@constants/seo/SEOConstants'
import { LISTED_PROJECTS } from '@utils/portfolio/ClientOfferUtility'
import { formatMeasuredDate } from '@utils/portfolio/PortfolioUtility'
import { studyHref } from '@utils/portfolio/WorkUtility'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'

// Score, run count and date come from the saved entry, so a row can never disagree with its case study.
function Scores() {
  return (
    <Band ground="pale">
      <div className="tu-headed">
        <h2 className="tu-h2">How fast they load</h2>
        <p className="tu-brand">
          <BrandLogo name="google" />
          Google PageSpeed scores, out of 100.
        </p>
      </div>
      <table className="tu-scores">
        <thead>
          <tr>
            <th scope="col">Site</th>
            <th scope="col">Mobile</th>
            <th scope="col">Desktop</th>
          </tr>
        </thead>
        <tbody>
          {LISTED_PROJECTS.map(project => (
            <tr key={project.slug}>
              <th scope="row">
                <Link to={studyHref(project)}>{project.name}</Link>
                <span>
                  {formatMeasuredDate(project.pagespeed.measured)}, median of{' '}
                  {project.pagespeed.runs} runs
                </span>
              </th>
              <td>{project.pagespeed.mobile}</td>
              <td>{project.pagespeed.desktop}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Band>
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

      <Opening
        title="Every site here is live."
        lead="Businesses around Baytown and Houston. I built each site from scratch, and I host and look after all of them."
        actions={
          <>
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
            <PhoneLink place="intro" />
          </>
        }
      />

      <Band label="The sites" className="tu-wk-first">
        <ClientRows projects={LISTED_PROJECTS} as="h2" eager />
      </Band>

      <Scores />
      <Closing text="Hi Trenton. I want my business in this list." />
    </>
  )
}
