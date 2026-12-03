import { Route, Routes } from 'react-router-dom'
import Layout from '@components/chrome/Layout'
import { ROUTE_DEFINITIONS } from '@constants/routes/RouteConstants'

function renderRoute({ key, index, path, children }, views) {
  const View = views[key]
  if (index) return <Route key={key} index element={<View />} />
  return (
    <Route key={key} path={path} element={<View />}>
      {children?.map(child => {
        const ChildView = views[child.key]
        return child.index ? (
          <Route key={child.key} index element={<ChildView />} />
        ) : (
          <Route key={child.key} path={child.path} element={<ChildView />} />
        )
      })}
    </Route>
  )
}

/**
 * @param {{ views: Record<string, React.ComponentType> }} props - Maps each
 *   route key to its view component (lazy in the browser, eager at build time).
 */
export default function AppRoutes({ views }) {
  const SessionScope = views.SessionScope
  // Signed-in routes share one account holder so the login form and console cannot disagree.
  const account = ROUTE_DEFINITIONS.filter(route => route.session)
  const open = ROUTE_DEFINITIONS.filter(route => !route.session)

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        {open.map(route => renderRoute(route, views))}
        {account.length > 0 && (
          <Route element={<SessionScope />}>
            {account.map(route => renderRoute(route, views))}
          </Route>
        )}
      </Route>
    </Routes>
  )
}
