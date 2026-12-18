import { redirect } from 'next/navigation'

// The CMS has no public pages of its own; its address opens the admin.
export default function HomePage() {
  redirect('/admin')
}
