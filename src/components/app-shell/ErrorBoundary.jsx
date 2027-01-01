import { Component } from 'react'
import { markReloaded, recentlyReloaded } from '@services/loading/ReloadGuardService'

// Messages browsers and Vite give when a code-split chunk fails to load; one hard reload fixes them.
const CHUNK_ERROR_PATTERN =
  /ChunkLoadError|Loading chunk|dynamically imported module|Importing a module script failed|error loading dynamically imported/i

function isChunkLoadError(error) {
  return Boolean(error && CHUNK_ERROR_PATTERN.test(error.name + ' ' + error.message))
}

/**
 * Catches errors in the route tree so a failed chunk or view throw does not blank the app. A chunk
 * error reloads once and draws nothing meanwhile; other errors show a fallback with a reload button.
 */
export default class ErrorBoundary extends Component {
  state = { failed: false, reloading: false }

  static getDerivedStateFromError(error) {
    if (isChunkLoadError(error) && !recentlyReloaded()) {
      return { failed: true, reloading: true }
    }
    return { failed: true, reloading: false }
  }

  componentDidCatch(error) {
    if (isChunkLoadError(error) && !recentlyReloaded()) {
      if (markReloaded()) window.location.reload()
      else this.setState({ reloading: false })
    }
  }

  render() {
    if (!this.state.failed) return this.props.children

    // The reload is already scheduled; an error screen before it lands would look like a fault.
    if (this.state.reloading) return null

    return (
      <div
        role="alert"
        className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-bg px-6 text-center text-ink"
      >
        <p className="section-label text-accent">Something Went Wrong</p>
        <h1 className="display-5 max-w-md font-semibold leading-[1.1] tracking-tightest [text-wrap:balance]">
          This page didn’t load correctly.
        </h1>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => window.location.reload()}
          >
            Reload the Page
          </button>
          {/* A plain link, not a router link: the boundary keeps its error state until a full page load. */}
          <a className="btn btn-secondary" href="/">
            Return to Home
          </a>
        </div>
      </div>
    )
  }
}
