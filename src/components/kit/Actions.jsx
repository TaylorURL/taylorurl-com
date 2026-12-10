import { START_LINK } from '@constants/navigation/NavigationConstants'
import { Button } from './Button'
import { PhoneButton } from './PhoneButton'

/** The two calls to action: ask for a price, or call. Full width and stacked on a phone. */
export function Actions({ className = '', place }) {
  return (
    <div className={`flex flex-col gap-4 sm:flex-row sm:flex-wrap ${className}`.trim()}>
      <Button to={START_LINK.to} arrow className="w-full sm:w-auto">
        {START_LINK.label}
      </Button>
      <PhoneButton className="w-full sm:w-auto" place={place} />
    </div>
  )
}
