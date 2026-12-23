function Truck() {
  return (
    <svg
      viewBox="0 0 64 40"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <path fill="#fff4e4" d="M8 20h48v10H8zM30 10h16v10H30zM28 12h2v8h-2z" />
      <path fill="#12363d" d="M32 12h6v6h-6zM40 12h5v6h-5z" />
      <path fill="#c23f26" d="M8 24h48v2H8z" />
      <path fill="#1d1717" d="M14 28h8v8h-8zM42 28h8v8h-8z" />
      <path fill="#b9b0a6" d="M17 31h2v2h-2zM45 31h2v2h-2z" />
    </svg>
  )
}

function OldPage() {
  return (
    <div className="tu-sv-old">
      <p className="tu-sv-old-name">~ Your Repair Shop ~</p>
      <div>
        <p className="tu-sv-old-welcome">Welcome to our web site!!</p>
        <p>We do brakes, tires and more. Please call for hours.</p>
        <p>
          <u>Home</u> | <u>Links</u> | <u>Guestbook</u>
        </p>
      </div>
      <div>
        <p className="tu-sv-old-soon">Photos coming soon</p>
        <p>
          <u>Click here</u> to e-mail us
        </p>
      </div>
    </div>
  )
}

function NewPage() {
  return (
    <div className="tu-sv-new">
      <p className="tu-sv-new-bar">
        <b>Your Repair Shop</b>
        <span>Call us</span>
      </p>
      <div className="tu-sv-new-front">
        <p className="tu-sv-new-line">Brakes done today.</p>
        <p className="tu-sv-new-act">Book a bay</p>
      </div>
      <Truck />
      <p className="tu-sv-new-foot">Open Mon to Fri, 8 to 5</p>
    </div>
  )
}

/** A made-up repair shop's old page with the rebuilt one over it, from `--at` across. */
export default function RepairPages() {
  return (
    <div className="tu-sv-rebuild-pages">
      <OldPage />
      <NewPage />
      <i />
    </div>
  )
}
