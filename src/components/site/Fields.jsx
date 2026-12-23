/**
 * Dresses the form controls inside it. Labels, names, ids and logic stay with the form. A label
 * with the class `tu-tile` around a radio or checkbox is a tile; `tu-hint` and `tu-error` are the
 * lines under a control.
 */
export function Fields({ as: Tag = 'div', className = '', children, ...rest }) {
  return (
    <Tag className={`tu-fields ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  )
}
