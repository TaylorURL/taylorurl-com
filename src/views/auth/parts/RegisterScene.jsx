import { registerStillSrc, REGISTER_STILL_WIDTHS } from '@constants/register/RegisterConstants'
import { retryable } from '@services/loading/RetryImageService'

const [SMALL, LARGE] = REGISTER_STILL_WIDTHS

/** Beside an account form: a few words over the register. Without a `title` the children are one line. */
export default function RegisterScene({ title, children }) {
  return (
    <>
      <div className="tu-auth-words">
        {title ? <h2 className="tu-h2">{title}</h2> : <p>{children}</p>}
        {title && children}
      </div>
      <div className="tu-auth-register">
        <img
          src={registerStillSrc('hero-speedway', SMALL)}
          srcSet={`${registerStillSrc('hero-speedway', SMALL)} ${SMALL}w, ${registerStillSrc('hero-speedway', LARGE)} ${LARGE}w`}
          sizes="(min-width: 900px) 780px, 100vw"
          alt=""
          width="700"
          height="640"
          decoding="async"
          {...retryable()}
        />
      </div>
    </>
  )
}
