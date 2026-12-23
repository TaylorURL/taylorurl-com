import { ActionLink } from '@components/site/ActionLink'

/** What a service is, and the way to its page. */
export default function ServiceWords({ body, path, link }) {
  return (
    <div className="tw-words">
      <p>{body}</p>
      <ActionLink to={path} kind="text">
        {link}
      </ActionLink>
    </div>
  )
}
