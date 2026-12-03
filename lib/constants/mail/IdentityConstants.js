// Shared by cold mail and the newsletter so the two cannot drift apart. The
// phone comes from the bio so one message never shows two numbers.
import { BIO_PHONE } from '../../utils/mail/BioUtility.js'

const SITE = 'https://www.taylorurl.com'

/** Light-on-dark cut. The name also sits in the text lines for clients that block images. */
export const WORDMARK = {
  src: `${SITE}/images/email/wordmark-on-dark.png`,
  width: 120,
  height: 36,
}

export const ANNOTATION = ['TaylorURL LLC', 'Baytown, TX', BIO_PHONE]

/** Footer line for plain letters; no phone because the sign-off already gives it. */
export const TRADING_LINE = `${ANNOTATION[0]}, ${ANNOTATION[1]}`
