import '@app/styles/console.css'

/**
 * The plain dark background behind the console and auth screens. The console theme scope remaps
 * the paper tokens to dark values, so a panel written once works on both.
 */
export default function ConsoleShell({ children }) {
  return (
    <div data-theme="console" className="console-ground">
      {children}
    </div>
  )
}
