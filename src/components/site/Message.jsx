/**
 * One text message: the visitor's on the right, the studio's on the left.
 *
 * @param {object} props
 * @param {string} [props.from] Whose it is, by the name its `is-` class carries.
 * @param {'normal' | 'large'} [props.size]
 */
export function Message({
  from = 'you',
  size = 'normal',
  as: Tag = 'p',
  className = '',
  children,
  ...rest
}) {
  return (
    <Tag className={`tu-msg is-${from} is-${size} ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  )
}
