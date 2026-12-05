/**
 * What bounds outreach sending, held where every end of it reads the same
 * figures.
 *
 * The two ceilings bound different things and different things fix them. A
 * day's ceiling is what one mailbox can send as cold mail before the receiving
 * side starts reading the sender rather than the message. A run's ceiling is
 * what one invocation of the send job can deliver inside the function's own
 * time limit. The day is spread across many runs by lib/outreach/schedule.js,
 * so the second is not a division of the first and neither moves when the other
 * does.
 *
 * The rest are the ramp's figures: the bounce rates a cap may rise and must
 * fall on, how much sending a rate has to be read over, how large a step is,
 * and how far the climb goes without a complaint signal to judge it by.
 * lib/outreach/ramp.js decides with them and the console draws the same
 * thresholds it does.
 */

/**
 * Messages one day of outreach can carry.
 *
 * Sending is over Gmail SMTP as one Google Workspace mailbox, so this is the
 * whole of the day and it is a statement about reputation: past it the volume
 * itself is what the receiving side reads. A hundred and fifty is set by hand
 * above the plateau a single mailbox holds cleanly, so the working cap can be
 * pushed for volume; the trailing bounce rate is what says whether it held,
 * and the ramp rolls the cap back to the floor and halts once that rate
 * crosses its threshold. The settings column refuses a larger figure and the
 * console's field offers this as its maximum.
 */
export const DAILY_CAP_MAX = 150

/**
 * Messages one invocation of the send job can carry.
 *
 * A message costs an MX lookup, a capture warm, a send timeout, and the
 * spacing before the next one: eight, twenty-five, twenty and twenty seconds
 * at worst, which is seventy-three. Three of those and the writes around them
 * fit inside the five minutes api/outreach/send.js is given; four would leave
 * the platform to decide where the run stops, and a run killed partway is a
 * queue held by claims nobody released.
 *
 * The schedule places the day's messages a few minutes apart at the tightest
 * cap and the cron fires every ten, so a run at the full cap has about three
 * messages due and sends them; below the cap it has fewer, and the headroom is
 * the catch-up a missed run needs.
 */
export const SEND_PER_RUN_MAX = 3

/**
 * The trailing hard-bounce rate the cap may rise under, as a percentage.
 *
 * Under it the list is clean enough that the volume is the only thing changing,
 * which is the condition a step is allowed on. At or above it the next thing to
 * do is read the bounces rather than send more, so the ramp holds and the
 * console draws the figure as a warning.
 */
export const BOUNCE_STEPS_UNDER = 2

/**
 * The trailing hard-bounce rate that takes the cap back down, as a percentage.
 *
 * Five per cent is where a receiving side stops treating the sender as a
 * mailbox with a stale list and starts treating it as one that does not know
 * who it is writing to. Past it the damage is to the domain, which the
 * newsletter and the client mail share, so the ramp returns the cap to the last
 * level it proved clean and stops climbing until a person restarts it.
 */
export const BOUNCE_ROLLS_BACK_OVER = 5

/**
 * Sends the trailing window needs before its rate decides anything.
 *
 * Below fifty a single hard bounce is already at or over BOUNCE_STEPS_UNDER, so
 * "clean" would mean "no bounce at all" - and no bounce across a handful of
 * sends is an absence of evidence rather than evidence of health. Fifty is the
 * smallest window whose rate can tell a clean list from one unlucky address,
 * which is the only reading a step is worth making on.
 */
export const RAMP_MIN_SENDS = 50

/**
 * The share of the current cap one step adds.
 *
 * A fixed step is wrong at both ends of the range: two is a sixth of a cap of
 * twelve and a twentieth of a cap of forty, so the same number is a bold move
 * early and a stall later. A share holds the pace steady instead, and a quarter
 * is the rate a warming mailbox is normally taken up at.
 */
export const RAMP_STEP_SHARE = 0.25

/**
 * The smallest step worth a day.
 *
 * daily_cap is a ceiling rather than a quota: the send job delivers whatever is
 * due up to it, so a day whose queue runs one short looks exactly like a day
 * one message under the cap. A step of one is inside that noise and would spend
 * a day proving nothing, so the ramp moves by at least two. It only binds below
 * a cap of eight, where a quarter rounds under two.
 */
export const RAMP_STEP_MIN = 2

/**
 * The highest cap the ramp climbs to on its own.
 *
 * DAILY_CAP_MAX is a statement about reputation, and reputation is carried far
 * more by complaints than by bounces: a hard bounce says an address does not
 * exist, which is a fact about the list, while a complaint says a person who
 * read the message reported it, which is the fact the plateau is about. Gmail
 * SMTP runs no feedback loop, so nothing here can read a complaint, and
 * outreach_messages has no column that could hold one. Google Postmaster Tools
 * is the only route to that signal and it is not set up.
 *
 * Twenty a day is the steady state a single Workspace mailbox sends cold mail
 * at without the volume itself being the thing the receiving side reads. Above
 * it, whether mail lands is decided by sender reputation rather than by list
 * quality, and that is exactly the half with no reading behind it. So the ramp
 * climbs to twenty unattended and stops there with the reason recorded. Going
 * past it takes the complaint signal, not a larger number here.
 */
export const RAMP_BLIND_MAX = 20

/**
 * Days between one letter to a business and the next.
 *
 * A follow-up three days on lands while the first is still in the inbox and
 * before it reads as nagging. Every step of a chain keeps the same spacing, so
 * the day a letter goes out is the step times this.
 */
export const FOLLOW_UP_DAYS = 3

/**
 * Follow-ups one invocation sends, after the first letters it owes.
 *
 * They run outside the daily cap and the ramp, so this is the only thing that
 * bounds them, and it is set by the time an invocation has left once its
 * first letters and their captures are done.
 */
export const FOLLOW_UPS_PER_RUN = 4

/** Businesses due a follow-up read in one invocation, ahead of the ones it sends. */
export const FOLLOW_UP_LIMIT = 40
