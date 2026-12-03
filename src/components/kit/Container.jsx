/** The column every section sits in, with the page's side gutters. */
export function Container({ as: Tag = 'div', className = '', children, narrow = false }) {
  // 1080px of content with 24px gutters.
  const width = narrow ? 'max-w-[948px]' : 'max-w-[1128px]'
  return <Tag className={`mx-auto w-full ${width} px-6 ${className}`.trim()}>{children}</Tag>
}
