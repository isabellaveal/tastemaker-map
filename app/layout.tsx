import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Music Subculture Tastemaker Map',
  description: 'Fan Pages, Creators, Media & Scene Drivers',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.44.0/tabler-icons.min.css" />
      </head>
      <body>{children}</body>
    </html>
  )
}
