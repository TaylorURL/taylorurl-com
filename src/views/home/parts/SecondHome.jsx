import { START_LINK, SUPPORT_EMAIL } from '@constants/navigation/NavigationConstants'
import { HOME, PRICE_LIST } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { CallLink } from '@components/site/CallLink'
// Read as text, so the studio's build, which never draws this, carries none of it.
import home from '../../../styles/taylorwebsite-home.css?inline'
import CountedAt from './CountedAt'
import InWriting from './InWriting'
import PriceList from './PriceList'
import TypedOnce from './TypedOnce'
import WarmUp from './WarmUp'

const pathOf = slug => PRICE_LIST.find(service => service.slug === slug).path

export default function SecondHome() {
  return (
    <>
      <style href="taylorwebsite-home" precedence="site">
        {home}
      </style>
      <PriceList />
      <TypedOnce path={pathOf('software-engineering')} />
      <CountedAt path={pathOf('tracking-repair')} />
      <WarmUp path={pathOf('outbound')} />
      <InWriting />
      <Band ground="blue" className="tw-end">
        <h2>{HOME.closing.heading}</h2>
        <div>
          <p>{HOME.closing.body}</p>
          <div className="tu-acts">
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
            <CallLink place="cta" />
            <ActionLink href={`mailto:${SUPPORT_EMAIL}`} kind="text">
              {SUPPORT_EMAIL}
            </ActionLink>
          </div>
        </div>
      </Band>
    </>
  )
}
