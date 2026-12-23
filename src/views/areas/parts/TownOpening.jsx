import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { SceneDrawing } from '@components/scenes/SceneDrawing'
import { studyHref } from '@utils/portfolio/WorkUtility'
import { TOWN_SCENES } from '@constants/towns-and-trades/TownSceneConstants'

/**
 * The first thing under the name of a town with no client of its own: a picture of the town, and what a
 * site there has to do. `project` is a client whose work reaches the town, where there is one.
 */
export default function TownOpening({ area, project }) {
  const { title, body } = area.profile.opening
  return (
    <section className="tu-band tu-town-opening" data-town={area.slug}>
      <SceneDrawing scene={TOWN_SCENES[area.slug]} />
      <div className="tu-town-opening-words">
        <Answer as="h2">{title}</Answer>
        <p>{body}</p>
        {project && (
          <div className="tu-acts">
            <ActionLink to={studyHref(project)}>See how it was built</ActionLink>
            <ActionLink href={project.url} kind="text">
              {project.displayUrl}
            </ActionLink>
          </div>
        )}
      </div>
    </section>
  )
}
