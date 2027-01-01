import { Link } from 'react-router-dom'
import { PRICE_BOARD } from '@constants/home/PriceBoardConstants'
import { SERVICE_AREAS } from '@constants/seo/SEOConstants'
import { ALWAYS_IN, PAID_BY, SERVICE_GROUPS } from '@constants/pages/ServiceIndexConstants'
import { REGISTER_VIEWS } from '@constants/register/RegisterConstants'
import { clientSite } from '@utils/portfolio/ClientSiteUtility'
import { portfolioPreviewSrc } from '@utils/portfolio/PortfolioUtility'
import { placeOf } from '@utils/portfolio/WorkUtility'
import { servicePage } from '@utils/services/ServicePageUtility'
import { CashRegister } from '@components/register/CashRegister'
import { Band } from '@components/site/Band'
import { CheckList } from '@components/site/CheckList'
import { ClientShot } from '@components/site/ClientShot'
import { Closing } from '@components/site/Closing'
import ServiceActions from './ServiceActions'
import './StudioServices.css'

const [FIRST] = PRICE_BOARD
const SALE = { src: portfolioPreviewSrc(clientSite(FIRST.host), 'desktop-2x'), ...FIRST.window }

function PaidTag({ by }) {
  return <span className={`tu-sx-tag is-${by}`}>{PAID_BY[by].label}</span>
}

/** One group: a client's site on the left, the services that go with it on the right. */
function Group({ title, lead, site, caption, services }) {
  const project = clientSite(site)
  return (
    <section className="tu-sx-group">
      <div className="tu-sx-side">
        <h2 className="tu-h2">{title}</h2>
        <p>{lead}</p>
        <figure>
          <Link to={`/portfolio/${project.slug}`}>
            <ClientShot project={project} sizes="(min-width: 900px) 490px, 100vw" />
          </Link>
          <figcaption>{caption ?? `${project.name}, ${placeOf(project)}`}</figcaption>
        </figure>
      </div>
      <ul className="tu-sx-list">
        {services.map(({ slug, said, does, paid }) => {
          const { name, path } = servicePage(slug)
          return (
            <li key={slug} id={slug}>
              <Link to={path}>
                <span>
                  <b className="tu-h3">{said}</b>
                  <span className="tu-sx-does">
                    <b>{name}.</b> {does}
                  </span>
                </span>
                <PaidTag by={paid} />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The studio's services page under its search tags. Each id is the slug `/services#<slug>` lands on. */
export default function StudioServices() {
  return (
    <>
      <Band ground="pale" className="tu-sx-top">
        <div className="tu-sx-words">
          <h1 className="tu-h1">Pick what you want more of.</h1>
          <p className="tu-lead">
            Most of this comes with the site. Anything that’s its own project gets its own price, in
            writing, before I start.
          </p>
          <div className="tu-acts">
            <ServiceActions />
          </div>
        </div>
        <div className="tu-sx-picture">
          <CashRegister
            eager
            view={REGISTER_VIEWS.keys}
            still="keys"
            sale={SALE}
            alt="Cash register keys marked Call, Book, Order, Quote and Paid"
            sizes="(min-width: 1000px) 640px, calc(100vw - 40px)"
          />
        </div>
      </Band>

      <Band className="tu-sx">
        {SERVICE_GROUPS.map(group => (
          <Group key={group.title} {...group} />
        ))}
      </Band>

      <Band ground="pale" className="tu-sx-paid">
        <h2 className="tu-h2">How you pay for it</h2>
        <dl>
          {Object.entries(PAID_BY).map(([by, { means }]) => (
            <div key={by}>
              <dt>
                <PaidTag by={by} />
              </dt>
              <dd>{means}</dd>
            </div>
          ))}
          <div>
            <dt>Where I work</dt>
            <dd>{SERVICE_AREAS.join(', ')}</dd>
          </div>
        </dl>
      </Band>

      <Band className="tu-sx-always">
        <h2 className="tu-h2">Six things you never have to ask for</h2>
        <CheckList items={ALWAYS_IN} />
      </Band>

      <Closing
        text="Hi Trenton. Here’s what I need:"
        title="Not sure which one?"
        lead="Tell me what’s costing you money right now. I’ll tell you whether a website fixes it."
      />
    </>
  )
}
