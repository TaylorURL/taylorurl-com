import SendButton from './SendButton'

/**
 * A full-width SendButton for enquiry forms.
 * @param {{ sending: boolean, children: import('react').ReactNode }} props - `children`
 *   is the button's label.
 */
export default function EnquirySend({ sending, children }) {
  return (
    <div className="[&>button]:w-full">
      <SendButton sending={sending}>{children}</SendButton>
    </div>
  )
}
