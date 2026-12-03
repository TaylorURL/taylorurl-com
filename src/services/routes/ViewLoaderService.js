import { lazyWithRetry } from '@utils/loading/LazyWithRetryUtility'
import { HAS_ACCOUNTS, matchViewKeys } from '@constants/routes/RouteConstants'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

// Factories, not lazy() components, so resolveArrival can load a module before
// hydration. Gated on the same build-time constants as the route table, so
// Rollup drops chunks a site can never mount (the console stays out of the second site).
const loaders = {
  Home: () => import('@views/home/HomeView'),
  About: () => import('@views/companies/AboutView'),
  Services: () => import('@views/services/ServicesView'),
  ServiceDetail: () => import('@views/services/ServiceDetailView'),
  ...(IS_SECOND_SITE
    ? {}
    : {
        BusinessEmail: () => import('@views/services/BusinessEmailView'),
        ServiceSEO: () => import('@views/services/ServiceSEOView'),
        MobileApps: () => import('@views/services/MobileAppsView'),
        OnlineTools: () => import('@views/services/OnlineToolsView'),
      }),
  Contact: () => import('@views/companies/ContactView'),
  ...(IS_SECOND_SITE
    ? {}
    : {
        Live: () => import('@views/companies/LiveView'),
        Start: () => import('@views/start/StartView'),
      }),
  Privacy: () => import('@views/legal/PrivacyView'),
  Terms: () => import('@views/legal/TermsView'),
  ...(IS_SECOND_SITE
    ? {}
    : {
        License: () => import('@views/legal/LicenseView'),
        Process: () => import('@views/companies/ProcessView'),
        Portfolio: () => import('@views/portfolio/PortfolioView'),
        Industries: () => import('@views/industries/IndustriesView'),
        Industry: () => import('@views/industries/IndustryView'),
        Areas: () => import('@views/areas/AreasView'),
        Area: () => import('@views/areas/AreaView'),
        CaseStudy: () => import('@views/portfolio/CaseStudyView'),
        Tools: () => import('@views/tools/ToolsView'),
        ToolPage: () => import('@views/tools/ToolPageView'),
        SpeedCheck: () => import('@views/tools/SpeedCheckView'),
        Blog: () => import('@views/blog/BlogView'),
        BlogPost: () => import('@views/blog/BlogPostView'),
        BlogSeries: () => import('@views/blog/BlogSeriesView'),
        FAQ: () => import('@views/companies/FAQView'),
        // Target of `api/lead-unsubscribe.js` and `api/outreach/unsubscribe.js`.
        Unsubscribe: () => import('@views/subscriptions/UnsubscribeView'),
      }),
  NotFound: () => import('@views/errors/NotFoundView'),
  ...(HAS_ACCOUNTS
    ? {
        Console: () => import('@views/console/ConsoleView'),
        ConsoleOverview: () => import('@views/console/pages/traffic/OverviewView'),
        ConsoleVitals: () => import('@views/console/pages/health/VitalsView'),
        ConsoleStatus: () => import('@views/console/pages/health/StatusView'),
        ConsoleInbox: () => import('@views/console/pages/inbox/InboxView'),
        ConsoleCalls: () => import('@views/console/pages/calls/CallListView'),
        ConsolePayments: () => import('@views/console/pages/studio/PaymentsView'),
        ConsoleAdmin: () => import('@views/console/pages/studio/AdminView'),
        ConsoleServer: () => import('@views/console/pages/health/ServerView'),
        ConsoleSettings: () => import('@views/console/pages/studio/SettingsView'),
        Login: () => import('@views/auth/LoginView'),
        Welcome: () => import('@views/auth/WelcomeView'),
        ForgotPassword: () => import('@views/auth/ForgotPasswordView'),
        ResetPassword: () => import('@views/auth/ResetPasswordView'),
        // Gated with accounts: paying opens an account.
        Pay: () => import('@views/pay/PayView'),
        SessionScope: () => import('@components/accounts/SessionScope'),
      }
    : {}),
}

// Chunk load errors from resolveArrival, by view key, handed to lazyWithRetry.
const failedOnArrival = new Map()

export const views = Object.fromEntries(
  Object.entries(loaders).map(([key, factory]) => [
    key,
    // Read lazily: this map is built before resolveArrival runs.
    lazyWithRetry(factory, { after: () => failedOnArrival.get(key) || null }),
  ])
)

/**
 * Loads the modules for a path before hydration. A lazy() view that suspends
 * during hydration makes React throw away the server markup. A chunk that fails
 * is left to the lazy() copy and its retries.
 *
 * @param {string} pathname - The address the browser opened.
 * @returns {Promise<Record<string, React.ComponentType>>} Views keyed as the
 *   lazy map is, holding every view that arrived.
 */
export async function resolveArrival(pathname) {
  const keys = matchViewKeys(pathname).filter(key => loaders[key])
  // allSettled so one failed chunk does not discard the ones that loaded.
  const arrivals = await Promise.allSettled(keys.map(key => loaders[key]()))
  const ready = {}
  keys.forEach((key, index) => {
    const arrival = arrivals[index]
    if (arrival.status === 'fulfilled') {
      ready[key] = arrival.value.default
      return
    }
    // The browser caches a failed import() by URL, so retrying the same address
    // returns the cached failure with no request; lazyWithRetry needs to know.
    failedOnArrival.set(key, arrival.reason)
  })
  return ready
}
