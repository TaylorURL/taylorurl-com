/** The single row an empty table shows. `cols` takes the same count or list as SkeletonRows. */
export function EmptyRow({ cols, children }) {
  return (
    <tr>
      <td colSpan={Array.isArray(cols) ? cols.length : cols} className="console-none">
        {children}
      </td>
    </tr>
  )
}
