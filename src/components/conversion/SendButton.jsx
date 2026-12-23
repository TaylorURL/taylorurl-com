/**
 * A form's submit button. While its request is out it says so in place of its label and stops
 * taking presses.
 *
 * @param {object} props
 * @param {boolean} props.sending - Whether the request is out.
 * @param {import('react').ReactNode} props.children - The button's label.
 */
export default function SendButton({ sending, children }) {
  return (
    <button
      type="submit"
      disabled={sending}
      className="tu-act is-fill disabled:cursor-wait disabled:opacity-70"
    >
      {sending ? 'Sending…' : children}
    </button>
  )
}
