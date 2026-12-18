import React from 'react'

export const metadata = { title: 'Auctus CMS' }

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props

  return (
    <html lang="id">
      <body>
        <main>{children}</main>
      </body>
    </html>
  )
}
