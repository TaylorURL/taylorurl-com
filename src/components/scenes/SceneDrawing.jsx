import { pathOf } from '@utils/scenes/SceneGridUtility'

/**
 * A drawing on a grid of squares. It says nothing the words beside it don't, so a screen reader skips
 * it.
 *
 * @param {object} props
 * @param {Array<[string, string]>} props.scene Each colour, then the rectangles painted in it.
 * @param {string} [props.size] The grid, as `width height`.
 * @param {Array<[number, number, string]>} [props.labels] Words on it: x, y and the text.
 */
export function SceneDrawing({ scene, size = '60 45', labels = [], className }) {
  return (
    <svg
      viewBox={`0 0 ${size}`}
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {scene.map(([fill, numbers], index) => (
        <path key={index} fill={fill} d={pathOf(numbers)} />
      ))}
      {labels.map(([x, y, text]) => (
        <text key={text} x={x} y={y}>
          {text}
        </text>
      ))}
    </svg>
  )
}
