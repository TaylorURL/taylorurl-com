import { useMemo, useState } from 'react'
import { PRICE_BOARD } from '@constants/home/PriceBoardConstants'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { REGISTER_VIEWS } from '@constants/register/RegisterConstants'
import { clientSite } from '@utils/portfolio/ClientSiteUtility'
import { portfolioPreviewSrc } from '@utils/portfolio/PortfolioUtility'
import { placeOf } from '@utils/portfolio/WorkUtility'
import { CashRegister } from '@components/register/CashRegister'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { MoreLink } from '@components/site/MoreLink'
import { PhoneLink } from '@components/site/PhoneLink'

const sayHello = live => live.hello()

/** The register, and six clients to ring up on it. */
export default function PriceBoard() {
  const rows = useMemo(
    () =>
      PRICE_BOARD.map(row => {
        const project = clientSite(row.host)
        return {
          ...row,
          name: project.name,
          place: placeOf(project),
          sale: { src: portfolioPreviewSrc(project, 'desktop-2x'), ...row.window },
        }
      }),
    []
  )
  const [chosen, setChosen] = useState(0)
  const { name, still, sale } = rows[chosen]

  return (
    <Band ground="pale" className="tu-reg">
      <div className="tu-reg-words">
        <h1 className="tu-h1">Your website should bring in money.</h1>
        <p className="tu-lead">
          I build sites that give people something to buy, book or call about. Here’s what six of
          them sell.
        </p>
        <div className="tu-acts">
          <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
          <PhoneLink place="hero" />
        </div>
      </div>
      <div className="tu-reg-picture">
        <CashRegister
          eager
          view={REGISTER_VIEWS.hero}
          still={still}
          sale={sale}
          alt={`A cash register with the ${name} website on its screen and “${sale.price}” in its price window`}
          sizes="(min-width: 1000px) 700px, calc(100vw - 20px)"
          onReady={sayHello}
        />
      </div>
      <ul className="tu-board" aria-label="Six clients and what they sell">
        {rows.map((row, index) => (
          <li key={row.host}>
            <button type="button" aria-pressed={index === chosen} onClick={() => setChosen(index)}>
              <span>
                <b>{row.name}</b>
                <span>
                  {row.sells}, {row.place}
                </span>
              </span>
              <span className="tu-board-price">
                <b>{row.price}</b>
                <span>{row.unit}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="tu-board-foot">
        <p>Pick one to ring it up. Those are the prices on their sites.</p>
        <MoreLink to="/portfolio">See All the Work</MoreLink>
      </div>
    </Band>
  )
}
