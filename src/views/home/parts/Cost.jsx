import { START_LINK } from '@constants/navigation/NavigationConstants'
import { MONTHLY } from '@constants/home/BoardConstants'
import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { Question } from '@components/site/Question'

export default function Cost() {
  return (
    <Band className="tu-cost">
      <Question>What will it cost?</Question>
      <div className="tu-cost-answer">
        <Answer size="large">
          Two prices: one to build it, one a month to run it. You get both in writing before I
          start.
        </Answer>
        <p>
          Tell me what you do and what the site has to do. Asking is free, and the plan is yours to
          turn down.
        </p>
        <div className="tu-acts">
          <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
          <ActionLink to="/faq" kind="text">
            Read the questions
          </ActionLink>
        </div>
      </div>
      <div className="tu-plan">
        <h3>The build</h3>
        <p>One fee, paid once, before work begins.</p>
        <h3>The monthly</h3>
        <ul>
          {MONTHLY.map(item => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>Month to month. No annual term and no cancellation fee.</p>
      </div>
    </Band>
  )
}
