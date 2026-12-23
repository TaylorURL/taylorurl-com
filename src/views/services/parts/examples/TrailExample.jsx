import { Opening } from '@components/site/Opening'
import Trail from '@components/taylorwebsite/Trail'

export default function TrailExample({ title, lead, actions }) {
  return (
    <Opening ground="navy" title={title} lead={lead} actions={actions}>
      <Trail>
        <p className="tu-sv-tag">An example: one ad, followed to the job it brought in.</p>
      </Trail>
    </Opening>
  )
}
