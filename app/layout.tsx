import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'VOID — Marga Void',
  description: 'Komunitas Marga Void berdiri sejak Juni 2024.',
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-icon.jpg',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  )
}