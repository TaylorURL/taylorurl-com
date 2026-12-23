import { BrandLogo } from '@components/marks/BrandLogo'
import Scene from './Scene'

/**
 * A small working website for a made-up business. It is sized in its own container's units, so the
 * same markup is the big one in the first screen and the thumbnails further down.
 *
 * @param {object} props
 * @param {object} props.trade An entry from `TRADES`.
 * @param {string} [props.name] What the visitor called the business.
 * @param {string[]} [props.changes] Ids from `CHANGES` that are on the site.
 * @param {string} [props.latest] The change to mark.
 * @param {'live' | 'plain' | 'sketch'} [props.stage] How far the build has got.
 */
export default function ExampleSite({ trade, name, changes = [], latest, stage = 'live' }) {
  const has = id => changes.includes(id)
  const mark = id => ({ 'data-part': id, 'data-mark': latest === id ? '' : undefined })
  const title = name || trade.name
  const price = has('price') ? trade.price.now : trade.price.was

  return (
    <div className={`ex ex-${trade.key} ex-is-${stage}`}>
      <div className="ex-page">
        <div className="ex-notice" data-on={has('notice') || undefined}>
          <p {...mark('notice')}>
            <span>{has('notice') ? trade.notice : ''}</span>
          </p>
        </div>
        <div className="ex-bar">
          <p className="ex-name">{title}</p>
          <ul className="ex-menu">
            {trade.menu.map(item => (
              <li key={item}>{item}</li>
            ))}
            {has('page') && <li {...mark('page')}>{trade.page.menu}</li>}
          </ul>
          <p className="ex-call">Call us</p>
        </div>
        <div className="ex-front">
          <div className="ex-words">
            <p className="ex-headline">{trade.headline}</p>
            <p className="ex-line">{trade.line}</p>
            <p className="ex-button">{trade.button}</p>
          </div>
          <div className="ex-picture" {...mark('photo')}>
            <Scene trade={trade.key} className="ex-scene" />
            {stage === 'live' && (
              <Scene
                trade={trade.key}
                take={1}
                className={has('photo') ? 'ex-scene ex-scene-new is-on' : 'ex-scene ex-scene-new'}
              />
            )}
          </div>
        </div>
        <dl className="ex-facts">
          <div {...mark('hours')}>
            <dt>Open</dt>
            <dd>
              {trade.hours.days}
              {has('hours') && <b> {trade.hours.added}</b>}
            </dd>
          </div>
          <div {...mark('price')}>
            <dt>{trade.price.label}</dt>
            <dd>
              <b>{price}</b>
            </dd>
          </div>
          <div {...(has('page') ? mark('page') : undefined)}>
            <dt>{has('page') ? trade.page.menu : 'Phone'}</dt>
            <dd>{has('page') ? trade.page.line : trade.phone}</dd>
          </div>
        </dl>
      </div>

      {latest === 'google' && (
        <div className="ex-search">
          <p className="ex-query tu-brand">
            <BrandLogo name="google" />
            {trade.search}
          </p>
          <div className="ex-result" {...mark('google')}>
            <p className="ex-result-title">
              {title} | {trade.headline}
            </p>
            <p className="ex-result-text">
              {trade.line} Open {trade.hours.days}
              {has('hours') ? `. ${trade.hours.added}` : ''}. {trade.price.label} {price}.
            </p>
            <p className="ex-result-links">
              {[...trade.menu, ...(has('page') ? [trade.page.menu] : [])].join('   ')}
            </p>
          </div>
          <span className="ex-ghost" />
          <span className="ex-ghost" />
        </div>
      )}
    </div>
  )
}
