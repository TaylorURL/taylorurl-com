import { faultMessage } from '@utils/errors/FaultUtility'

// The session's state is unknown, not over.
const SESSION_UNREAD = 'Your session could not be checked. Your connection dropped, so try again.'

export function ConnectionLost({ onRetry }) {
  return (
    <div
      role="alert"
      className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center"
    >
      <p className="section-label text-accent">Connection Lost</p>
      <h1 className="display-5 max-w-md font-semibold leading-[1.1] tracking-tightest [text-wrap:balance]">
        {faultMessage(null, SESSION_UNREAD)}
      </h1>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <button className="btn btn-primary" type="button" onClick={onRetry}>
          Try Again
        </button>
        <a className="btn btn-secondary" href="/console/status">
          Go to Status
        </a>
      </div>
    </div>
  )
}
