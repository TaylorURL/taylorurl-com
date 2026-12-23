import { PROCESS_TIMELINE } from '@constants/pages/HomeConstants'
import { useMediaQuery } from '@hooks/chrome/useMediaQuery'
import ExampleSite from './ExampleSite'
import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { Message } from '@components/site/Message'

function Moment({ index, trade, name }) {
  if (index === 0)
    return (
      <div className="tu-moment-talk">
        <Message from="you">I run a {trade.trade}. I need a website.</Message>
        <Message from="me">Tell me about it.</Message>
      </div>
    )
  if (index === 1)
    return (
      <div className="tu-moment-plan">
        <b>Plan</b>
        <i />
        <i />
        <i />
        <b>Build</b>
        <i />
        <b>Monthly</b>
        <i />
      </div>
    )
  const stage = ['sketch', 'plain', 'live', 'live'][index - 2]
  const after = index === 5
  return (
    <ExampleSite
      trade={trade}
      name={name}
      stage={stage}
      changes={after ? ['hours', 'photo', 'price', 'notice'] : []}
      latest={after ? 'notice' : undefined}
    />
  )
}

export default function Weeks({ trade, name }) {
  const scrolls = useMediaQuery('(max-width: 999px)')
  return (
    <Band ground="pale" className="tu-weeks">
      <Answer as="h2" size="large">
        Two to four weeks from the first call.
      </Answer>
      <ol
        className="tu-strip"
        tabIndex={scrolls ? 0 : undefined}
        aria-label="The build, week by week"
      >
        {PROCESS_TIMELINE.map((step, index) => (
          <li key={step.title}>
            <div className="tu-moment" aria-hidden="true">
              <Moment index={index} trade={trade} name={name} />
            </div>
            <p>
              <b>{step.duration.replace('-', ' to ')}</b>
              {step.title}
            </p>
          </li>
        ))}
      </ol>
      <div className="tu-acts">
        <p>You watch it go up on a private link.</p>
        <ActionLink to="/process" kind="text">
          What happens in each step
        </ActionLink>
      </div>
    </Band>
  )
}
