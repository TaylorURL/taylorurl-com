/** The answer to a question whose answer is a few headed facts, after a sentence if there is one. */
export function ItemAnswer({ lede, items }) {
  return (
    <>
      {lede && <p>{lede}</p>}
      {items.map(item => (
        <p key={item.title}>
          <b>{item.title}</b> {item.body}
        </p>
      ))}
    </>
  )
}
