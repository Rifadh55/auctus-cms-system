/* Brand half of the login screen (custom.scss places it on the left on wide screens) and the form's heading. */
export function LoginPanel() {
  return (
    <>
      <aside className="ac-login-panel" aria-hidden="true">
        <img className="ac-login-panel__logo" src="/brand/auctus-logo-light.png" alt="" width={240} height={56} />
        <p className="ac-login-panel__line">
          Satu tempat untuk semua konten <span>auctus.id</span>
        </p>
        <img className="ac-login-panel__mascot" src="/brand/mascot-wave.webp" alt="" width={640} height={735} />
      </aside>
      <div className="ac-login-head">
        <h1>Masuk ke CMS</h1>
        <p>Pakai email kantor yang sudah didaftarkan Super Admin.</p>
      </div>
    </>
  )
}
