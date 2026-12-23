import { SceneDrawing } from '@components/scenes/SceneDrawing'
import { TRADE_SCENES } from '@constants/towns-and-trades/TradeSceneConstants'

/** A trade's picture. */
export default function TradeScene({ trade }) {
  return <SceneDrawing scene={TRADE_SCENES[trade]} />
}
