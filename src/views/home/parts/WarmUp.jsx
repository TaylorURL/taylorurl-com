import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import Stair from '@components/taylorwebsite/Stair'
import ServiceWords from './ServiceWords'

const COPY = HOME.outbound

export default function WarmUp({ path }) {
  return (
    <Band ground="pale" className="tw-warm">
      <div className="tw-warm-words">
        <Answer as="h2" size="large">
          {COPY.heading}
        </Answer>
        <ServiceWords body={COPY.body} path={path} link={COPY.link} />
      </div>
      <Stair />
    </Band>
  )
}
