import { Band } from './Band'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

// Past this many characters a title is a sentence, and is set at a size a sentence can be read at.
const LONG_TITLE = 30

/**
 * The top of a page, with its h1. taylorurl.com opens every page on the same pale ground.
 *
 * @param {object} props
 * @param {'white' | 'pale' | 'blue' | 'navy'} [props.ground]
 * @param {import('react').ReactNode} props.title
 * @param {import('react').ReactNode} [props.lead]
 * @param {import('react').ReactNode} [props.actions] `ActionLink`s and `CallLink`s.
 * @param {import('react').ReactNode} [props.children] A shot, a form, a message, a list, under the title.
 */
export function Opening({ ground = 'blue', title, lead, actions, className = '', children }) {
  const long = typeof title !== 'string' || title.length > LONG_TITLE
  return (
    <Band
      ground={IS_SECOND_SITE ? ground : 'pale'}
      className={`tu-opening is-span ${long ? 'is-long' : ''} ${className}`.trim()}
    >
      <h1>{title}</h1>
      {(lead || actions) && (
        <div className="tu-opening-side">
          {lead && <p className="tu-opening-lead">{lead}</p>}
          {actions && <div className="tu-acts">{actions}</div>}
        </div>
      )}
      {children && <div className="tu-opening-with">{children}</div>}
    </Band>
  )
}
