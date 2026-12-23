import { useState } from 'react'
import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import { Fields } from '@components/site/Fields'
import DrawingStyles from './DrawingStyles'

const COPY = HOME.software

/**
 * Two systems joined up: what the visitor types in the first is already in the second.
 *
 * @param {object} props
 * @param {'h2' | 'h3'} [props.heading]
 * @param {boolean} [props.still] A small picture of it, with one field and nothing to type in.
 */
export default function Systems({ heading: Heading = 'h3', still = false }) {
  const [record, setRecord] = useState(() =>
    Object.fromEntries(COPY.fields.map(field => [field.key, field.value]))
  )
  const [changed, setChanged] = useState(COPY.fields[0].key)
  const fields = still ? COPY.fields.slice(0, 1) : COPY.fields
  const Title = still ? 'b' : Heading

  return (
    <div className={still ? 'tw-systems is-still' : 'tw-systems'}>
      <DrawingStyles />
      <Fields className="tw-system">
        <Title>{COPY.from}</Title>
        {fields.map(field =>
          still ? (
            <span key={field.key} className="tw-typed">
              {field.value}
            </span>
          ) : (
            <div key={field.key}>
              <label htmlFor={`typed-${field.key}`}>{field.label}</label>
              <input
                id={`typed-${field.key}`}
                autoComplete="off"
                maxLength={40}
                value={record[field.key]}
                onChange={event => {
                  setRecord({ ...record, [field.key]: event.target.value })
                  setChanged(field.key)
                }}
              />
            </div>
          )
        )}
      </Fields>
      <div className="tw-wire" aria-hidden="true" />
      <div className="tw-system tw-second tu-on-navy">
        <Title>{COPY.to}</Title>
        <dl>
          {fields.map(field => (
            <div key={field.key}>
              <dt>{field.label}</dt>
              <dd>
                <span className={field.key === changed ? 'tw-mark' : undefined}>
                  {record[field.key] || '\u00a0'}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
