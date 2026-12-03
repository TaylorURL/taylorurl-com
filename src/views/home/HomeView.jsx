import Seo from '@components/seo/SEO'
import HomeBoard from './parts/board/HomeBoard'
import HeroLines from './parts/heroes/HeroLines'
import ServiceLinesSection from './parts/ServiceLinesSection'
import HowItWorksSection from './parts/HowItWorksSection'
import FinalCtaSection from './parts/FinalCTASection'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

// The head comes from SITE.head through the SEO component's fallback, not from here.
// The second site keeps its bands: it has no portfolio or reviews for the board to show.
export default function Home() {
  if (!IS_SECOND_SITE) {
    return (
      <>
        <Seo path="/" />
        <HomeBoard />
      </>
    )
  }

  return (
    <div>
      <Seo path="/" />
      <div id="hero">
        <HeroLines />
      </div>
      <div id="capabilities">
        <ServiceLinesSection />
      </div>
      <div id="how">
        <HowItWorksSection />
      </div>
      <div id="cta">
        <FinalCtaSection />
      </div>
    </div>
  )
}
