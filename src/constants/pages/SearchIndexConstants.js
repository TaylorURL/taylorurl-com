/* Loaded with `import()` so the blog text stays out of the first bundle. Built from the page data, so it cannot go stale. */

import { NAV_GROUPS } from '@constants/navigation/NavigationConstants'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import {
  merge,
  fromNavigation,
  fromFooter,
  fromTrades,
  fromPortfolio,
  fromAreas,
  fromBlog,
  entry,
  kindOfRoute,
} from '../../utils/search/SearchEntryUtility.js'

/**
 * The second site keeps only the two sources about itself; the other four list studio-only pages.
 * Three of those four modules still get fetched, since the bundler cannot prove them free of side effects.
 */
export const SEARCH_ENTRIES = merge(
  IS_SECOND_SITE
    ? [...fromNavigation(), ...fromFooter()]
    : [
        ...fromNavigation(),
        ...fromTrades(),
        ...fromPortfolio(),
        ...fromAreas(),
        ...fromBlog(),
        ...fromFooter(),
      ]
)

/** Uses each group's own lead page, so the empty-box suggestions cannot go stale. */
export const SEARCH_STARTERS = NAV_GROUPS.map(group => group.feature)
  .filter(Boolean)
  .map(feature =>
    entry(feature.href ? 'section' : kindOfRoute(feature.to), {
      to: feature.to,
      href: feature.href,
      label: feature.label,
      summary: feature.summary,
      mark: feature.mark,
    })
  )
