import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'

const COPY = HOME.process

/** The three steps of a job beside the sheet the second one produces. */
export default function InWriting() {
  return (
    <Band className="tw-how">
      <Answer as="h2" size="large" className="tw-wide">
        {COPY.heading}
      </Answer>
      <div className="tw-sheet">
        <h3>{COPY.sheet}</h3>
        <ul>
          {COPY.scope.map(line => (
            <li key={line}>{line}</li>
          ))}
          <li>
            <span className="tw-mark">{COPY.excluded}</span>
          </li>
        </ul>
      </div>
      <ol className="tw-steps">
        {COPY.steps.map(step => (
          <li key={step.title}>
            <h3>{step.title}</h3>
            <p>{step.detail}</p>
          </li>
        ))}
      </ol>
    </Band>
  )
}
