import { faultMessage } from '@utils/errors/FaultUtility'

// The session's state is unknown, not over.
const SESSION_UNREAD = 'Your session could not be checked. Your connection dropped, so try again.'

export function ConnectionLost({ onRetry }) {
  return (
    <div role="alert" className="flex min-h-dvh items-center justify-center p-5">
      <div className="console-card w-full max-w-[34rem]" data-color="blue">
        <p className="text-[18px] font-semibold">Connection Lost</p>
        <h1 className="mt-3 text-[32px] font-bold leading-[1.1] tracking-[-0.04em]">
          {faultMessage(null, SESSION_UNREAD)}
        </h1>
        <div className="console-actions">
          <button className="console-button is-large" type="button" onClick={onRetry}>
            Try Again
          </button>
          <a className="console-quiet is-large" href="/console/status">
            Go to Status
          </a>
        </div>
      </div>
    </div>
  )
}
