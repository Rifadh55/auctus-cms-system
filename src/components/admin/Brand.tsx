/* Auctus branding for the Payload admin. Both logo colours are rendered; custom.scss shows the one that suits the theme. */

export function Logo() {
  return (
    <span className="auctus-logo">
      <img className="auctus-logo__dark-text" src="/brand/auctus-logo.png" alt="Auctus" width={240} height={56} />
      <img className="auctus-logo__light-text" src="/brand/auctus-logo-light.png" alt="Auctus" width={240} height={56} />
      <span className="auctus-logo__caption">CMS</span>
    </span>
  )
}

export function Icon() {
  return <img className="auctus-icon" src="/brand/auctus-mark.png" alt="Auctus" width={28} height={28} />
}
