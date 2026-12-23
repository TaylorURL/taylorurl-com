import { clientLook } from '@constants/portfolio/ClientLookConstants'
import { ClientShot } from './ClientShot'

/** A full-width band in a client's own colours: their site, large, beside `children`. */
export function ClientBand({ project, className = '', children }) {
  const { ground, ink, accent, onAccent } = clientLook(project)
  return (
    <section
      className={`tu-band tu-client ${className}`.trim()}
      aria-label={project.name}
      style={{
        '--tu-ground': ground,
        '--tu-ink': ink,
        '--tu-soft': ink,
        '--tu-act': accent,
        '--tu-act-ink': onAccent,
        '--tu-act-hi': ink,
        '--tu-act-hi-ink': ground,
        color: ink,
      }}
    >
      <ClientShot project={project} sizes="(min-width: 900px) 71vw, 134vw" />
      <div className="tu-client-words">{children}</div>
    </section>
  )
}
