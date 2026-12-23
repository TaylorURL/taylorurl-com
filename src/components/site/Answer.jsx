/** Large text: the answer to a question, or on its own as a section's heading (`as="h2"`). */
export function Answer({ as: Tag = 'p', size = 'normal', className = '', children }) {
  return <Tag className={`tu-answer is-${size} ${className}`.trim()}>{children}</Tag>
}
