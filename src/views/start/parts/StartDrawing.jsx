// Each service drawn in whole squares on a 48 by 24 grid: `x,y,width,height` per colour, back to front.
const DRAWINGS = {
  'new-website': [
    ['navy', '7,2,34,22'],
    ['white', '8,5,32,19 8,3,1,1 10,3,1,1 12,3,1,1'],
    ['blue', '8,5,32,10'],
    ['white', '11,8,15,2 11,11,10,1'],
    ['pale', '11,17,7,5 20,17,7,5 29,17,7,5'],
  ],
  redesign: [
    ['soft', '3,5,22,16'],
    ['white', '4,7,20,13'],
    ['soft', '6,9,7,3 14,9,8,1 14,11,8,1 6,14,4,4 11,14,4,4'],
    ['navy', '18,2,27,20'],
    ['white', '19,5,25,16'],
    ['mark', '19,5,25,8'],
    ['navy', '22,7,12,2 22,10,8,1'],
    ['pale', '22,15,8,4 32,15,8,4'],
  ],
  'mobile-apps': [
    ['navy', '11,1,12,23 26,4,12,20'],
    ['white', '12,3,10,21 27,6,10,18'],
    ['blue', '12,3,10,6 28,17,8,3'],
    ['pale', '13,11,8,3 13,16,8,3 13,21,8,3 28,8,8,7'],
  ],
  'desktop-apps': [
    ['navy', '7,1,34,18 21,19,6,3 16,22,16,2'],
    ['white', '8,2,32,16'],
    ['blue', '8,2,8,16'],
    ['white', '10,4,4,1 10,7,4,1 10,10,4,1'],
    ['pale', '18,4,9,6 29,4,9,6 18,12,20,1 18,14,20,1 18,16,14,1'],
  ],
  automation: [
    ['navy', '3,2,9,5 3,10,9,5 3,18,9,5 12,4,6,1 12,12,12,1 12,20,6,1 18,4,1,17'],
    ['white', '4,3,7,3 4,11,7,3 4,19,7,3'],
    ['soft', '5,4,5,1 5,12,5,1 5,20,5,1'],
    ['blue', '24,3,20,19'],
    ['white', '28,12,3,3 31,14,3,3 34,11,3,3 37,8,3,3'],
  ],
}

/** The picture on a service's tile. Nothing is drawn for a service that has none. */
export default function StartDrawing({ slug }) {
  const layers = DRAWINGS[slug]
  if (!layers) return null
  return (
    <svg viewBox="0 0 48 24" shapeRendering="crispEdges" aria-hidden="true">
      {layers.map(([colour, squares], index) => (
        <path
          key={index}
          className={`is-${colour}`}
          d={squares.replace(/(\d+),(\d+),(\d+),(\d+)/g, 'M$1 $2h$3v$4h-$3z')}
        />
      ))}
    </svg>
  )
}
