import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import Systems from '@components/taylorwebsite/Systems'
import ServiceWords from './ServiceWords'

const COPY = HOME.software

export default function TypedOnce({ path }) {
  return (
    <Band>
      <div className="tw-head">
        <Answer as="h2" size="large" className="tw-wide">
          {COPY.heading}
        </Answer>
        <ServiceWords body={COPY.body} path={path} link={COPY.link} />
      </div>
      <Systems />
    </Band>
  )
}
