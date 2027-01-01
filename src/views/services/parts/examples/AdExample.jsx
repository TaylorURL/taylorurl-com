import { useState } from 'react'
import { BrandLogo } from '@components/marks/BrandLogo'
import { Opening } from '@components/site/Opening'
import { ExampleFrame } from './ExampleFrame'

const ADS = [
  {
    brand: 'google',
    where: 'Google search ad',
    text: 'Storm took a tree down? We answer nights.',
    campaign: 'Storm cleanup',
    did: 'Called from the page',
  },
  {
    brand: 'facebook',
    where: 'Facebook ad',
    text: 'Stumps ground out, yard raked before we leave.',
    campaign: 'Stump grinding',
    did: 'Sent the estimate form',
  },
  {
    brand: 'instagram',
    where: 'Instagram ad',
    text: 'Oak too close to the roof? Free look this week.',
    campaign: 'Spring trimming',
    did: 'Booked a visit',
  },
]

/** Three ads, and the lead the picked one brought in with its name on it. */
export default function AdExample({ title, lead, actions }) {
  const [at, setAt] = useState(0)
  const ad = ADS[at]
  return (
    <Opening title={title} lead={lead} actions={actions}>
      <ExampleFrame caption="Example ads. Pick one and see the lead it brings in.">
        <div className="tu-ex-cols">
          <div className="tu-ex-options" role="group" aria-label="Pick the ad that was tapped">
            {ADS.map((entry, index) => (
              <button
                key={entry.where}
                type="button"
                aria-pressed={index === at}
                onClick={() => setAt(index)}
              >
                <span className="tu-brand">
                  <BrandLogo name={entry.brand} tile />
                  {entry.where}
                </span>
                <b>{entry.text}</b>
              </button>
            ))}
          </div>
          <div className="tu-ex-lead" aria-live="polite">
            <p>New lead</p>
            <dl>
              <div>
                <dt>What they did</dt>
                <dd>{ad.did}</dd>
              </div>
              <div>
                <dt>What brought them</dt>
                <dd className="tu-brand">
                  <BrandLogo name={ad.brand} tile />
                  {ad.where}
                </dd>
              </div>
              <div>
                <dt>Campaign</dt>
                <dd>{ad.campaign}</dd>
              </div>
            </dl>
          </div>
        </div>
      </ExampleFrame>
    </Opening>
  )
}
