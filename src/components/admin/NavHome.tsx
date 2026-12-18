'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

/* "Beranda" at the top of the side menu, back to the dashboard. */
export function NavHome() {
  const active = usePathname() === '/admin'
  return (
    <Link href="/admin" id="nav-home" className="nav__link ac-nav-home" aria-current={active ? 'page' : undefined}>
      {active && <div className="nav__link-indicator" />}
      <span className="nav__link-label">Beranda</span>
    </Link>
  )
}
