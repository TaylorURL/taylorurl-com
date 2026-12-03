/**
 * Controls beside a preview that stays in view on wide screens. On a phone the preview comes
 * right after the one required control, so the result shows before the optional settings.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.first - The control that has to be
 *   answered before there is anything to show.
 * @param {import('react').ReactNode} props.preview - The thing being made.
 * @param {import('react').ReactNode} props.children - The rest of the
 *   controls, stacked in the order they are used.
 */
export function ToolStep({ first, preview, children }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14">
      <div className="min-w-0 space-y-8 lg:col-start-1">{first}</div>
      <div className="min-w-0 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
        {preview}
      </div>
      <div className="min-w-0 space-y-8 lg:col-start-1">{children}</div>
    </div>
  )
}
