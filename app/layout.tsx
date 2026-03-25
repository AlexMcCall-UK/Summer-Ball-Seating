import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Summer Ball - Seating',
  description: 'Select your seat for the summer ball',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-background text-foreground font-body">
        {children}
      </body>
    </html>
  )
}
