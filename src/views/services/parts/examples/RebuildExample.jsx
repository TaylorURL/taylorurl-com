import { Opening } from '@components/site/Opening'
import { ExampleFrame } from './ExampleFrame'

const ADDRESS = 'yourrepairshop.com/brakes'

function OldPage() {
  return (
    <div className="tu-ex-old">
      <p className="tu-ex-old-name">~ Your Repair Shop ~</p>
      <p className="tu-ex-old-welcome">Welcome to our web site!!</p>
      <p>We do brakes, tires and more. Please call for hours.</p>
      <p>
        <u>Home</u> | <u>Links</u> | <u>Guestbook</u>
      </p>
      <p>Photos coming soon</p>
      <p>
        <u>Click here</u> to e-mail us
      </p>
    </div>
  )
}

function NewPage() {
  return (
    <div className="tu-ex-new">
      <p>
        <b>Your Repair Shop</b>
        <span>(281) 555-0100</span>
      </p>
      <p className="tu-ex-new-line">Brakes done today.</p>
      <p className="tu-ex-new-act">Book a Bay</p>
      <ul>
        <li>Front and rear pads</li>
        <li>Rotors</li>
        <li>Open Mon to Fri, 8 to 5</li>
      </ul>
    </div>
  )
}

/** One page before and after, under an address that stays the same. */
export default function RebuildExample({ title, lead, actions }) {
  return (
    <Opening title={title} lead={lead} actions={actions}>
      <ExampleFrame caption="An example, before and after. The address stays.">
        <div className="tu-ex-cols">
          {[
            { when: 'Before', Page: OldPage },
            { when: 'After', Page: NewPage },
          ].map(({ when, Page }) => (
            <div key={when} className="tu-ex-page">
              <p className="tu-ex-address">
                <b>{when}</b> {ADDRESS}
              </p>
              <Page />
            </div>
          ))}
        </div>
      </ExampleFrame>
    </Opening>
  )
}
