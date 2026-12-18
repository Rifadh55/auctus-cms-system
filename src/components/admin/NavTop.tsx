'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

const LEADS = '/admin/collections/leads'

/* Top of the side menu: Beranda and Leads, above the content groups. Leads shows how many are still new. */
export function NavTop() {
  const path = usePathname()
  const [fresh, setFresh] = useState(0)

  useEffect(() => {
    fetch('/api/leads?where[status][equals]=new&limit=1&depth=0', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => setFresh(body?.totalDocs ?? 0))
      .catch(() => setFresh(0))
  }, [path])

  const link = (href: string, id: string, label: string, active: boolean, count?: number) => (
    <Link href={href} id={id} className="nav__link" aria-current={active ? 'page' : undefined}>
      {active && <div className="nav__link-indicator" />}
      <span className="nav__link-label">{label}</span>
      {count ? (
        <span className="ac-nav-count" aria-label={`${count} baru`}>
          {count}
        </span>
      ) : null}
    </Link>
  )

  return (
    <>
      {link('/admin', 'nav-home', 'Beranda', path === '/admin')}
      {link(LEADS, 'nav-leads', 'Leads', path.startsWith(LEADS), fresh)}
    </>
  )
}
