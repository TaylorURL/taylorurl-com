import { SiteShot } from './SiteShot'
import { ScoreRing } from './ScoreRing'

/** A client's live site on a phone, with its speed score on a chip beside it when given. */
export function PhoneShot({ project, score = false, className = '' }) {
  const mobile = project.pagespeed?.mobile
  return (
    <div className={`relative mx-auto w-full max-w-[300px] ${className}`.trim()}>
      <div className="rounded-[40px] bg-[#0b0b0b] p-[7px] shadow-[0_40px_80px_-24px_rgba(0,0,0,0.7)] ring-1 ring-white/[0.08]">
        <SiteShot project={project} device="phone" className="rounded-[33px]" />
      </div>
      {score && mobile && (
        <div className="absolute -left-6 bottom-16 flex items-center gap-2.5 rounded-[16px] bg-[var(--card-hi)] px-4 py-3 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.65)] sm:-left-16">
          <ScoreRing score={mobile} />
          <span>
            <span className="block text-[16px] font-medium leading-tight text-ink">
              {mobile} / 100
            </span>
            <span className="block text-[12px] leading-tight text-ink-mute">
              Google speed, mobile
            </span>
          </span>
        </div>
      )}
    </div>
  )
}
