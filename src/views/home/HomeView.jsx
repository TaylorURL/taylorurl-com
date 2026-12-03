import SEO from '@components/seo/SEO'
import HomeBoard from './parts/board/HomeBoard'
import HeroLines from './parts/heroes/HeroLines'
import ServiceLinesSection from './parts/ServiceLinesSection'
import HowItWorksSection from './parts/HowItWorksSection'
import FinalCTASection from './parts/FinalCTASection'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

// The head comes from SITE.head through the SEO component's fallback, not from here.
// The second site keeps its bands: it has no portfolio or reviews for the board to show.
export default function HomeView() {
  if (!IS_SECOND_SITE) {
    return (
      <>
        <SEO path="/" />
        <HomeBoard />
      </>
    )
  }

  return (
    <div>
      <SEO path="/" />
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
        <FinalCTASection />
      </div>
    </div>
  )
}
