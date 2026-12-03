import { START_LINK } from '@constants/navigation/NavigationConstants'
import { Button } from './Button'
import { PhoneButton } from './PhoneButton'

/** The two calls to action: ask for a price, or call. Full width and stacked on a phone. */
export function Actions({ label, className = '', place, primary = START_LINK }) {
  return (
    <div className={`flex flex-col gap-4 sm:flex-row sm:flex-wrap ${className}`.trim()}>
      <Button to={primary.to} arrow className="w-full sm:w-auto">
        {label || primary.label}
      </Button>
      <PhoneButton className="w-full sm:w-auto" place={place} />
    </div>
  )
}
