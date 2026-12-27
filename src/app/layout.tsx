import type { Metadata } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import './globals.css'

const eleko = localFont({
  src: '../fonts/eleko/Eleko[wght].ttf',
  weight: '300 800',
  variable: '--font-eleko',
  display: 'swap',
})

const onest = localFont({
  src: '../fonts/onest/Onest[wght].ttf',
  weight: '100 900',
  variable: '--font-onest',
  display: 'swap',
})

const title = 'Ẹloqwẹns: Practice speaking without fear'
const description =
  'Record yourself, get kind feedback, and watch yourself grow. Made in Nigeria for anyone who has ever held back their voice.'

export const metadata: Metadata = {
  metadataBase: new URL('https://eloqwens.amplify.app'),
  title,
  description,
  openGraph: {
    title,
    description,
    siteName: 'Ẹloqwẹns',
    type: 'website',
    locale: 'en_NG',
  },
  twitter: { card: 'summary', title, description },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${eleko.variable} ${onest.variable}`}>
      <body>{children}</body>
    </html>
  )
}
