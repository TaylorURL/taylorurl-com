import { Link } from 'react-router-dom'
import {
  INCLUDED_SERVICES,
  SERVICE_LINES,
  SOFTWARE_SERVICES,
} from '@constants/pages/ServiceConstants'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'

// How an owner would put it, by service slug. A service with no line here shows its own name.
const ASKS = {
  'new-website': 'I need a website.',
  redesign: 'My site looks ten years old.',
  'online-tools': 'Let people book online.',
  'business-email': 'I want email at my own name.',
  'ad-tracking': 'Which ad made the phone ring?',
  seo: 'Get me found on Google.',
  care: 'Keep it running for me.',
  'mobile-apps': 'We need a phone app.',
  'desktop-apps': 'The office needs its own software.',
  automation: 'I’m typing the same thing twice.',
  'ai-integration': 'Could AI answer the easy ones?',
}

export default function Asks() {
  return (
    <Band ground="blue" className="tu-asks">
      <Answer as="h2" size="large">
        You can ask for any of these.
      </Answer>
      <ul>
        {[...SERVICE_LINES, ...INCLUDED_SERVICES, ...SOFTWARE_SERVICES].map(service => (
          <li key={service.slug}>
            <Link to={service.path} className="tu-msg is-you">
              <span>{ASKS[service.slug] ?? service.name}</span>
              <small>{service.name}</small>
            </Link>
          </li>
        ))}
      </ul>
    </Band>
  )
}
