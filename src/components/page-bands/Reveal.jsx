/** Plain wrapper with no arrival motion: content must show without script. */
export default function Reveal({ as: Tag = 'div', children, className = '' }) {
  return <Tag className={className || undefined}>{children}</Tag>
}
