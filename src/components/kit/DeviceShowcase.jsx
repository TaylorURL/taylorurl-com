import { SiteShot } from './SiteShot'
import { ScoreRing } from './ScoreRing'

/** A client's live site on a laptop window and a phone, with its speed score. */
export function DeviceShowcase({ project, eager = false, className = '' }) {
  const mobile = project.pagespeed?.mobile
  return (
    <div className={`relative pb-10 pr-6 sm:pb-14 sm:pr-14 ${className}`.trim()}>
      <figure className="overflow-hidden rounded-[14px] bg-[var(--card)] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-1.5 bg-[var(--card-hi)] px-4 py-2.5">
          <span className="h-[9px] w-[9px] rounded-full bg-white/[0.16]" aria-hidden="true" />
          <span className="h-[9px] w-[9px] rounded-full bg-white/[0.16]" aria-hidden="true" />
          <span className="h-[9px] w-[9px] rounded-full bg-white/[0.16]" aria-hidden="true" />
          <span className="ml-2 truncate rounded-md bg-white/[0.06] px-3 py-1 text-[12px] text-ink-mute">
            {project.displayUrl}
          </span>
        </div>
        <SiteShot project={project} eager={eager} />
      </figure>
      <div className="absolute bottom-0 right-0 w-[26%] min-w-[96px] max-w-[170px] rounded-[26px] bg-[#0b0b0b] p-[5px] shadow-[0_24px_50px_-12px_rgba(0,0,0,0.65)]">
        <SiteShot project={project} device="phone" className="rounded-[21px]" />
      </div>
      {mobile && (
        <div className="absolute -bottom-1 left-4 flex items-center gap-2.5 rounded-[12px] bg-[var(--card-hi)] px-3.5 py-2.5 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.6)] sm:left-[-1.25rem]">
          <ScoreRing score={mobile} />
          <span>
            <span className="block text-[15px] font-semibold leading-tight text-ink">
              {mobile} / 100
            </span>
            <span className="block text-[12px] leading-tight text-ink-mute">Google speed</span>
          </span>
        </div>
      )}
    </div>
  )
}
