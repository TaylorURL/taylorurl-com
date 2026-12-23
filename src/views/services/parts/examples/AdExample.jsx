import { useState } from 'react'
import { Band } from '@components/site/Band'

const ADS = [
  {
    where: 'Google search ad',
    text: 'Storm took a tree down? We answer nights.',
    campaign: 'Storm cleanup',
    did: 'Called from the page',
  },
  {
    where: 'Facebook ad',
    text: 'Stumps ground out, yard raked before we leave.',
    campaign: 'Stump grinding',
    did: 'Sent the estimate form',
  },
  {
    where: 'Instagram ad',
    text: 'Oak too close to the roof? Free look this week.',
    campaign: 'Spring trimming',
    did: 'Booked a visit',
  },
]

/** Three ads and the lead one of them brought in, joined by the line the tracking draws. */
export default function AdExample({ title, lead, actions }) {
  const [at, setAt] = useState(0)
  const ad = ADS[at]
  return (
    <Band ground="navy" className="tu-opening is-long tu-sv-ads">
      <h1>{title}</h1>
      <div className="tu-opening-side">
        <p className="tu-opening-lead">{lead}</p>
        <div className="tu-acts">{actions}</div>
      </div>
      <div className="tu-sv-ads-stage">
        <div className="tu-sv-ads-list" role="group" aria-label="Pick the ad that was tapped">
          <p>Example ads. Tap one.</p>
          {ADS.map((entry, index) => (
            <button
              key={entry.where}
              type="button"
              className={index === at ? 'is-on' : undefined}
              aria-pressed={index === at}
              onClick={() => setAt(index)}
            >
              <span>{entry.where}</span>
              <b>{entry.text}</b>
            </button>
          ))}
        </div>
        <svg viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">
          <path d={`M0 ${50 + at * 100}H50V150H100`} vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="tu-sv-lead" aria-live="polite">
          <p className="tu-sv-lead-top">New lead</p>
          <dl>
            <div>
              <dt>What they did</dt>
              <dd>{ad.did}</dd>
            </div>
            <div className="is-mark">
              <dt>What brought them</dt>
              <dd>{ad.where}</dd>
            </div>
            <div>
              <dt>Campaign</dt>
              <dd>{ad.campaign}</dd>
            </div>
          </dl>
        </div>
      </div>
    </Band>
  )
}
