import { useCallback, useRef } from 'react'
import { PRICE_BOARD } from '@constants/home/PriceBoardConstants'
import { REGISTER_VIEWS } from '@constants/register/RegisterConstants'
import { clientSite } from '@utils/portfolio/ClientSiteUtility'
import { portfolioPreviewSrc } from '@utils/portfolio/PortfolioUtility'
import { CashRegister } from '@components/register/CashRegister'
import { Band } from '@components/site/Band'

const PARTS = [
  {
    key: 'screen',
    title: 'It gets you found.',
    body: 'Each service you sell and each town you work can have its own page, so Google has something to show when people search.',
  },
  {
    key: 'price',
    title: 'It answers before they call.',
    body: 'Prices, hours and how it works are on the page. When the phone rings, it’s about the job.',
  },
  {
    key: 'keys',
    title: 'It takes the job.',
    body: 'People book, order or pay on the site, including after you’ve closed.',
  },
  {
    key: 'receipt',
    title: 'It shows what’s working.',
    body: 'You can see which ad or search your leads came from, so you know where to spend.',
  },
]

// Shares of the screen's height: whole when its top is at the first, fully apart at the second.
const STARTS = 0.85
const ENDS = 0.28

/** The register coming apart as it is scrolled to, with what each part does for a business. */
export default function TakenApart() {
  const burstRef = useRef(null)
  const { host, window: sign } = PRICE_BOARD[0]
  const sale = useRef({ src: portfolioPreviewSrc(clientSite(host), 'desktop-2x'), ...sign })

  const followScroll = useCallback(live => {
    const burst = burstRef.current
    const follow = () => {
      const top = burst.getBoundingClientRect().top / window.innerHeight
      const amount = Math.max(0, Math.min(1, (STARTS - top) / (STARTS - ENDS)))
      live.takeApart(amount)
      burst.style.setProperty('--tu-apart', amount.toFixed(3))
    }
    follow()
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    return () => {
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
      burst.style.removeProperty('--tu-apart')
    }
  }, [])

  return (
    <Band className="tu-apart">
      <h2 className="tu-h2">Four ways it earns its keep.</h2>
      <div ref={burstRef} className="tu-burst">
        <CashRegister
          view={REGISTER_VIEWS.open}
          still="open"
          sale={sale.current}
          alt="The cash register taken apart: screen, price window, keys, receipt printer and drawer"
          sizes="(min-width: 1000px) 640px, calc(100vw - 40px)"
          onReady={followScroll}
        />
        <dl>
          {PARTS.map(({ key, title, body }) => (
            <div key={key} className={`is-${key}`}>
              <dt className="tu-h3">{title}</dt>
              <dd>{body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Band>
  )
}
