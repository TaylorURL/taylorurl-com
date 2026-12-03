import { hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { rememberCampaign } from './services/leads/CampaignService'
import './styles/index.css'
import Providers from './components/app-shell/Providers'
import App from './App'
import { resolveArrival, views } from './services/routes/ViewLoaderService'
import { onCaughtError, onRecoverableError } from './utils/errors/CaughtErrorUtility'
import { takeEarlyPress } from './hooks/chrome/useEarlyPress'

// Before the router mounts: the first navigation replaces the address that carries the campaign tags.
rememberCampaign(window.location.search)

// Hydrates the prerendered markup. The landed route's chunk loads first, or its boundary would be
// torn down and redrawn. The error handlers make each failure one report (see CaughtErrorUtility).
// Early presses are taken in the same tick React attaches its listeners, so none is answered twice.
resolveArrival(window.location.pathname).then(arrival => {
  takeEarlyPress()
  hydrateRoot(
    document.getElementById('root'),
    <Providers>
      <BrowserRouter>
        <App views={{ ...views, ...arrival }} />
      </BrowserRouter>
    </Providers>,
    { onCaughtError, onRecoverableError }
  )
})
