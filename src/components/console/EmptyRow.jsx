/** The single row an empty table shows. `cols` takes the same count or list as SkeletonRows. */
export function EmptyRow({ cols, children }) {
  return (
    <tr className="border-hair-paper border-t">
      <td
        colSpan={Array.isArray(cols) ? cols.length : cols}
        className="px-5 py-10 text-center text-[13px] text-paper-soft"
      >
        {children}
      </td>
    </tr>
  )
}
