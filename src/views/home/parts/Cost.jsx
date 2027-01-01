import { MONTHLY_WORK, BUILD_WORK } from '@constants/home/BoardConstants'
import { Band } from '@components/site/Band'
import { CheckList } from '@components/site/CheckList'

export default function Cost() {
  return (
    <Band ground="pale">
      <div className="tu-headed">
        <h2 className="tu-h2">Two prices. You see both before I start.</h2>
        <p>
          Asking is free. The price depends on the size of the job, and I put it in writing. After
          that it’s month to month, with no cancellation fee.
        </p>
      </div>
      <div className="tu-bill">
        <div>
          <h3>To build it</h3>
          <p>One fee, paid once</p>
          <CheckList items={BUILD_WORK} />
        </div>
        <div>
          <h3>To run it</h3>
          <p>One fee a month</p>
          <CheckList items={MONTHLY_WORK} />
        </div>
      </div>
    </Band>
  )
}
