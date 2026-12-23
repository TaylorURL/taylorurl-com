/** A shop drawn in whole squares, under a sign that carries `children`. */
export default function Shop({ children }) {
  return (
    <div className="tu-shop">
      <div className="tu-shop-sign">{children}</div>
      <svg viewBox="0 0 96 44" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        <path className="is-wall" d="M0 0h96v44H0z" />
        <path className="is-white" d="M4 2h88v5H4z" />
        <path
          className="is-white"
          d="M4 7h8v3h-1v1H5v-1H4zM20 7h8v3h-1v1h-6v-1h-1zM36 7h8v3h-1v1h-6v-1h-1zM52 7h8v3h-1v1h-6v-1h-1zM68 7h8v3h-1v1h-6v-1h-1zM84 7h8v3h-1v1h-6v-1h-1z"
        />
        <path
          className="is-blue"
          d="M12 2h8v8h-1v1h-6v-1h-1zM28 2h8v8h-1v1h-6v-1h-1zM44 2h8v8h-1v1h-6v-1h-1zM60 2h8v8h-1v1h-6v-1h-1zM76 2h8v8h-1v1h-6v-1h-1z"
        />
        <path className="is-navy" d="M6 14h54v24H6zM66 14h20v30H66z" />
        <path className="is-pale" d="M7 15h25v22H7zM34 15h25v22H34zM68 16h16v28H68z" />
        <path
          className="is-white"
          d="M7 15h6v1h-1v2h-1v2h-1v2H9v2H8v2H7zM34 15h6v1h-1v2h-1v2h-1v2h-1v2h-1v2h-1z"
        />
        <path className="is-blue" d="M9 31h21v2H9zM36 31h21v2H36zM70 18h12v13H70z" />
        <path className="is-white" d="M71 19h10v11H71z" />
        <path
          className="is-deep"
          d="M13 24h2v4h-2zM9 20h2v2H9zM10 22h3v2h-3zM12 18h2v6h-2zM15 21h2v3h-2zM16 19h2v2h-2zM21 27h2v4h-2zM24 25h2v6h-2zM27 28h2v3h-2zM42 22h1v1h-1zM46 22h1v1h-1zM42 23h5v4h-5zM41 27h7v4h-7zM48 28h1v3h-1zM49 26h1v3h-1zM80 33h2v4h-2z"
        />
        <path className="is-navy" d="M12 28h4v3h-4z" />
        <path className="is-white" d="M43 24h1v1h-1zM45 24h1v1h-1z" />
        <path className="is-mark" d="M73 22h6v5h-6z" />
        <path className="is-navy" d="M0 40h64v4H0zM88 40h8v4h-8z" />
      </svg>
    </div>
  )
}
