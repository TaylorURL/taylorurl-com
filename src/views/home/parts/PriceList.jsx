import { Link } from 'react-router-dom'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { HOME, PRICE_LIST } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { CallLink } from '@components/site/CallLink'

/** The headline is the price list: each of its lines sits on a rule with that service's terms. */
export default function PriceList() {
  return (
    <Band ground="blue" className="tw-top">
      <div className="tw-list">
        <h1>
          {PRICE_LIST.map(service => (
            <span key={service.slug}>{service.line} </span>
          ))}
        </h1>
        <ul>
          {PRICE_LIST.map(service => (
            <li key={service.slug}>
              <Link to={service.path}>{service.name}</Link>
              <b>{service.price}</b>
              <span>{service.time}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="tw-top-foot">
        <p>{HOME.lede}</p>
        <div className="tu-acts">
          <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
          <CallLink place="intro" />
          <ActionLink to="/services" kind="text">
            See What’s Included
          </ActionLink>
        </div>
      </div>
    </Band>
  )
}
