import { BLOG_SERIES } from '@constants/blog/BlogSeriesConstants'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'

const SHOWN = ['getting-found', 'what-it-costs', 'trade-playbooks']

export default function Articles() {
  return (
    <Band ground="pale" label="Articles" className="tu-articles">
      <p>I write down what I tell clients.</p>
      {BLOG_SERIES.filter(series => SHOWN.includes(series.slug)).map(series => (
        <ActionLink key={series.slug} to={`/blog/series/${series.slug}`} kind="text">
          {series.name}
        </ActionLink>
      ))}
      <ActionLink to="/blog" kind="text">
        All the articles
      </ActionLink>
    </Band>
  )
}
