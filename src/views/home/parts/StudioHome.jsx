import '../../../styles/home.css'
import { Closing } from '@components/site/Closing'
import PriceBoard from './PriceBoard'
import TakenApart from './TakenApart'
import Cost from './Cost'
import Reviews from './Reviews'
import Person from './Person'
import SpeedAsk from './SpeedAsk'

export default function StudioHome() {
  return (
    <>
      <PriceBoard />
      <TakenApart />
      <Cost />
      <Reviews />
      <Person />
      <SpeedAsk />
      <Closing text="Hi Trenton. I need a website. Here’s what I sell:" />
    </>
  )
}
