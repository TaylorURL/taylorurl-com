import { Opening } from '@components/site/Opening'
import Systems from '@components/taylorwebsite/Systems'

export default function SystemsExample({ title, lead, actions }) {
  return (
    <Opening ground="white" title={title} lead={lead} actions={actions}>
      <p className="tu-sv-tag">An example. Type in the first system and the second has it.</p>
      <Systems heading="h2" />
    </Opening>
  )
}
