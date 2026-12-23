// Read as text, so the studio's build, which never draws these, carries none of it.
import drawings from '../../styles/taylorwebsite-drawings.css?inline'

/** The styles of this site's drawings. React keeps one copy however many are on the page. */
export default function DrawingStyles() {
  return (
    <style href="taylorwebsite-drawings" precedence="site">
      {drawings}
    </style>
  )
}
