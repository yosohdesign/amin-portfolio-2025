import type { Metadata, Viewport } from 'next'
import { Outfit } from 'next/font/google'
import Providers from './providers'
import PerformanceMonitor from '@/components/PerformanceMonitor'
import './globals.css'

const outfit = Outfit({ 
  subsets: ['latin'],
  variable: '--font-outfit',
  display: 'swap',
  preload: true,
  fallback: ['system-ui', 'arial'],
})

export const metadata: Metadata = {
  title: 'Amin Yosoh - Product Designer Portfolio',
  description: 'Product Designer with 8+ years of experience in UX/UI design, UX research, and user-centered design. Currently working at Axis Communications.',
  metadataBase: new URL('https://www.aminyosoh.com'),
  openGraph: {
    title: 'Amin Yosoh - Product Designer',
    description: 'Product Designer bringing structure to complex problems across healthcare, B2B and e-commerce.',
    url: 'https://www.aminyosoh.com',
    siteName: 'Amin Yosoh',
    images: ['/images/amin_portfolio.webp'],
    type: 'website',
  },
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
    apple: '/favicon.svg',
  },
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={outfit.variable}>
      <body className={outfit.className}>
        <Providers>
          {children}
          <PerformanceMonitor />
        </Providers>
      </body>
    </html>
  )
}
