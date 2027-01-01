import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import { VIEW_KEYS as SECOND_SITE_VIEWS } from '../../../lib/constants/site/TaylorwebsiteRouteConstants.js'

const omitted = route => route.account && IS_SECOND_SITE

/** The second site mounts only the pages it lists, so new studio routes never reach it by default. */
export const mounted = route =>
  !omitted(route) && (!IS_SECOND_SITE || SECOND_SITE_VIEWS.includes(route.key))
