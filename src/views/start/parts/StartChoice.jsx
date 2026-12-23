import StartDrawing from './StartDrawing'

/**
 * One thing to pick, as a tile: its drawing when it has one, its name and what it is. Everything
 * else goes on the radio or checkbox inside.
 */
export default function StartChoice({ service, ...input }) {
  const { slug, name, summary } = service
  return (
    <label className="tu-tile tu-start-tile">
      <StartDrawing slug={slug} />
      <input
        value={name}
        aria-labelledby={`${slug}-name`}
        aria-describedby={`${slug}-summary`}
        {...input}
      />
      <span>
        <b id={`${slug}-name`}>{name}</b>
        <span id={`${slug}-summary`}>{summary}</span>
      </span>
    </label>
  )
}
