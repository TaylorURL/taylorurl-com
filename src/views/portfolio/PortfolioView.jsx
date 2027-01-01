import { Band } from '@components/site/Band'
import { BrandLogo } from '@components/marks/BrandLogo'
import { Closing } from '@components/site/Closing'
import SEO from '@components/seo/SEO'
import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { formatMeasuredDate } from '@utils/portfolio/PortfolioUtility'
import { SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { studyHref } from '@utils/portfolio/WorkUtility'
import { Link } from 'react-router-dom'
import { Stop, WallRow } from './parts/Stop'
import { WALK_LEADS, WALK_REST, WALK_WALL } from '@constants/portfolio/WalkConstants'
import './Portfolio.css'

// Score, run count and date come from the saved entry, so a row can never disagree with its case study.
function Scores() {
  return (
    <Band ground="white" className="tu-scores">
      <h2>How fast they load</h2>
      <p className="tu-brand">
        <BrandLogo name="google" />
        Google PageSpeed scores, out of 100.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Site</th>
            <th scope="col">Mobile</th>
            <th scope="col">Desktop</th>
          </tr>
        </thead>
        <tbody>
          {PORTFOLIO_PROJECTS.map(project => (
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

      {WALK_LEADS.map((stop, index) => (
        <Stop key={stop.project.slug} {...stop} eager={index === 0}>
          {index === 0 && (
            <div className="tu-stop-top">
              <h1>Every site here is live.</h1>
              <p>
                Businesses around Baytown and Houston, each site built from scratch, hosted, and
                looked after by me.
              </p>
            </div>
          )}
        </Stop>
      ))}

      {WALK_WALL.map(row => (
        <WallRow key={row[0].project.slug} stops={row} />
      ))}

      {WALK_REST.map(stop => (
        <Stop key={stop.project.slug} {...stop} />
      ))}

      <Scores />
      <Closing text="Hi Trenton. I want my business in this list." />
    </>
  )
}
