import { useState } from 'react'
import { SERVICE_AREAS } from '@constants/seo/SEOConstants'
import { BrandLogo } from '@components/marks/BrandLogo'
import { Opening } from '@components/site/Opening'
import { ExampleFrame } from './ExampleFrame'

const TOWNS = SERVICE_AREAS.slice(0, 8)

/** A search from a town, and the page it lands on, with the words that match in bold. */
export default function SearchExample({ title, lead, actions }) {
  const [town, setTown] = useState('Deer Park')
  return (
    <Opening title={title} lead={lead} actions={actions}>
      <ExampleFrame caption="An example result. Pick the town someone searches from.">
        <div className="tu-ex-tabs is-towns" role="group" aria-label="Search from another town">
          {TOWNS.map(name => (
            <button
              key={name}
              type="button"
              aria-pressed={name === town}
              onClick={() => setTown(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="tu-ex-search" aria-live="polite">
          <p className="tu-ex-search-line">
            <BrandLogo name="google" />
            <span>tree service in {town.toLowerCase()}</span>
          </p>
          <p className="tu-ex-hit-where">
            yourtreeservice.com/{town.toLowerCase().replace(' ', '-')}
          </p>
          <p className="tu-ex-hit-name">Tree Service in {town} | Your Tree Service</p>
          <p>
            Removal, trimming and storm cleanup in <b>{town}</b>. What does it cost to take a tree
            down? Open Mon to Fri, 7 to 5. (281) 555-0100.
          </p>
        </div>
      </ExampleFrame>
    </Opening>
  )
}
