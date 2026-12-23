import { useState } from 'react'
import { SERVICE_AREAS } from '@constants/seo/SEOConstants'
import { BrandLogo } from '@components/marks/BrandLogo'
import { Band } from '@components/site/Band'

const TOWNS = SERVICE_AREAS.slice(0, 8)

/** A search from a town, and the page it lands on, with the words that match marked. */
export default function SearchExample({ title, lead, actions, local }) {
  const [town, setTown] = useState('Deer Park')
  const notes = [local[0], local[2], local[1]]
  return (
    <Band className="tu-opening is-long tu-sv-search">
      <div className="tu-sv-search-top">
        <h1>{title}</h1>
        <div className="tu-acts">{actions}</div>
      </div>
      <div className="tu-sv-search-box">
        <p className="tu-sv-search-line" aria-live="polite">
          <BrandLogo name="google" />
          <span>
            tree service in <mark>{town.toLowerCase()}</mark>
          </span>
        </p>
        <div role="group" aria-label="Search from another town">
          {TOWNS.map(name => (
            <button
              key={name}
              type="button"
              className={name === town ? 'is-on' : undefined}
              aria-pressed={name === town}
              onClick={() => setTown(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="tu-sv-search-under">
        <div className="tu-sv-hit">
          <p className="tu-sv-tag">An example result</p>
          <p className="tu-sv-hit-where">
            yourtreeservice.com/{town.toLowerCase().replace(' ', '-')}
          </p>
          <p className="tu-sv-hit-name">
            Tree Service in <mark>{town}</mark> | Your Tree Service
          </p>
          <p>
            Removal, trimming and storm cleanup in <mark>{town}</mark>. What does it cost to take a
            tree down? Open Mon to Fri, 7 to 5. (281) 555-0100.
          </p>
        </div>
        <p className="tu-opening-lead">{lead}</p>
      </div>
      <div className="tu-sv-search-why">
        <h2>Found by the people nearest you</h2>
        <ul>
          {notes.map(note => (
            <li key={note.title}>
              <h3>{note.title}</h3>
              <p>{note.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </Band>
  )
}
