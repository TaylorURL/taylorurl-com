import { SCENES } from '@constants/home/SceneConstants'

function pathOf(numbers) {
  const n = numbers.split(' ')
  let d = ''
  for (let i = 0; i < n.length; i += 4)
    d += `M${n[i]} ${n[i + 1]}h${n[i + 2]}v${n[i + 3]}h-${n[i + 2]}z`
  return d
}

/** One example picture. `take` 0 is the one the site opened with, 1 the one it was swapped for. */
export default function Scene({ trade, take = 0, className }) {
  return (
    <svg
      viewBox="0 0 60 45"
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {SCENES[trade][take].map(([fill, numbers], index) => (
        <path key={index} fill={fill} d={pathOf(numbers)} />
      ))}
    </svg>
  )
}
