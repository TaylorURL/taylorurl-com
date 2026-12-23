import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import Trail from '@components/taylorwebsite/Trail'
import ServiceWords from './ServiceWords'

const COPY = HOME.tracking

export default function CountedAt({ path }) {
  return (
    <Band ground="navy">
      <Trail>
        <Answer as="h2" size="large" className="tw-wide">
          {COPY.heading}
        </Answer>
      </Trail>
      <ServiceWords body={COPY.body} path={path} link={COPY.link} />
    </Band>
  )
}
