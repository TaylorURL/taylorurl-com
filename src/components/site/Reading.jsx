/** Long text at a measure that can be read. Its children are plain elements: headings, paragraphs, pictures. */
export function Reading({ className = '', children, ...rest }) {
  return (
    <div className={`tu-read ${className}`.trim()} {...rest}>
      {children}
    </div>
  )
}
