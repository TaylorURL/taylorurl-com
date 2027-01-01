import { MessageClosing } from './MessageClosing'
import { PhoneClosing } from './PhoneClosing'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

/** The end of a page. */
export const Closing = IS_SECOND_SITE ? MessageClosing : PhoneClosing
