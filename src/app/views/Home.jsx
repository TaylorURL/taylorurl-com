import Seo from '@components/Seo'
import HeroSection from './home/HeroSection'
import CapabilitiesSection from './home/CapabilitiesSection'
import TestimonialsSection from './home/TestimonialsSection'
import HowItWorksSection from './home/HowItWorksSection'
import FinalCtaSection from './home/FinalCtaSection'

export default function Home() {
  return (
    <div>
      <Seo path="/" />
      <div id="hero">
        <HeroSection />
      </div>
      <div id="capabilities">
        <CapabilitiesSection />
      </div>
      <div id="testimonials">
        <TestimonialsSection />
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
