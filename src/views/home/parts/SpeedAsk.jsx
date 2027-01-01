import { useNavigate } from 'react-router-dom'
import { LOWEST_MOBILE_SPEED } from '@constants/home/BoardConstants'
import { BrandLogo } from '@components/marks/BrandLogo'
import { Band } from '@components/site/Band'
import { Fields } from '@components/site/Fields'

/** Hands the address to the speed check, which fills it in and waits to be started. */
export default function SpeedAsk() {
  const navigate = useNavigate()
  const go = event => {
    event.preventDefault()
    const site = new FormData(event.currentTarget).get('site').trim()
    navigate(site ? `/speed-check?site=${encodeURIComponent(site)}` : '/speed-check')
  }
  return (
    <Band ground="pale" className="tu-speed">
      <div>
        <h2 className="tu-h2">Is your site slow on a phone?</h2>
        <p className="tu-brand">
          <BrandLogo name="google" />
          <span>
            Google’s test scores a site out of 100.
            {LOWEST_MOBILE_SPEED &&
              ` Every client site I run scores ${LOWEST_MOBILE_SPEED} or better on a phone.`}
          </span>
        </p>
      </div>
      <Fields as="form" action="/speed-check" onSubmit={go}>
        <div>
          <label htmlFor="home-site">Your web address</label>
          <div className="tu-speed-row">
            <input
              id="home-site"
              name="site"
              type="text"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="yourbusiness.com"
            />
            <button type="submit" className="tu-act is-fill">
              Test My Site
            </button>
          </div>
        </div>
      </Fields>
    </Band>
  )
}
