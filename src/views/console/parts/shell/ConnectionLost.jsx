import { faultMessage } from '@utils/errors/FaultUtility'

// The session's state is unknown, not over.
const SESSION_UNREAD = 'Your session could not be checked. Your connection dropped, so try again.'

export function ConnectionLost({ onRetry }) {
  return (
    <div role="alert" className="flex min-h-dvh items-center justify-center p-5">
      <div className="console-card w-full max-w-[30rem] gap-4 p-6 sm:p-8">
        <p className="text-[16px] text-paper-soft">Connection Lost</p>
        <h1 className="text-[26px] font-semibold leading-[1.15] tracking-tight">
          {faultMessage(null, SESSION_UNREAD)}
        </h1>
        <div className="mt-1 flex flex-wrap gap-3">
          <button className="console-button" type="button" onClick={onRetry}>
            Try Again
          </button>
          <a className="console-quiet" href="/console/status">
            Go to Status
          </a>
        </div>
      </div>
    </div>
  )
}
