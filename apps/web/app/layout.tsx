import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import '@myswarm/pages/theme.css'

export const metadata: Metadata = { title: 'MySwarm', description: 'One shared memory for all your AIs, in your own GitHub repository', robots: 'noindex' }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default ({ children }: { children: ReactNode }) => (
  <html lang="en">
    <body><div id="root">{children}</div></body>
  </html>
)
