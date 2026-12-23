import { useState } from 'react'
import '../../../styles/home.css'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { TRADES } from '@constants/home/ExampleConstants'
import ChangeStage from './ChangeStage'
import Work from './Work'
import Reviews from './Reviews'
import Cost from './Cost'
import Weeks from './Weeks'
import Asks from './Asks'
import Person from './Person'
import Articles from './Articles'

export default function StudioHome() {
  const [trade, setTrade] = useState(TRADES[0])
  const [name, setName] = useState('')

  return (
    <>
      <Band ground="blue" className="tu-hero">
        <h1>Websites that bring in work.</h1>
        <p className="tu-lead">
          I build sites for local businesses. Text me a change and it’s live the same day.
        </p>
        <ChangeStage trade={trade} name={name} onTrade={setTrade} onName={setName} />
      </Band>
      <Work />
      <Reviews />
      <Cost />
      <Weeks trade={trade} name={name} />
      <Asks />
      <Person />
      <Articles />
      <Closing
        text={`Hi Trenton. I run a ${trade.trade}${name ? ` called ${name}` : ''} and I need a website.`}
      />
    </>
  )
}
