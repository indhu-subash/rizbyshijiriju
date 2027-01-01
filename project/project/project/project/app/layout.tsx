import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { StoreProvider } from '@/components/StoreProvider';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { WhatsAppButton } from '@/components/WhatsAppButton';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#334c3d',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://www.rizbyshijiriju.com'),
  alternates: {
    canonical: './',
  },
  title: {
    default: 'Riz by Shijiriju — Jewellery made for every chapter',
    template: '%s | Riz by Shijiriju',
  },
  description: 'Contemporary jewellery designed to become part of your everyday.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-48x48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'Riz by Shijiriju',
    description: 'Affordable luxury jewellery for every chapter.',
    url: 'https://www.rizbyshijiriju.com',
    siteName: 'Riz by Shijiriju',
    images: [
      {
        url: '/logo.png',
        width: 1254,
        height: 1254,
        alt: 'Riz by Shijiriju Logo',
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <Script id="gtm-datalayer" strategy="beforeInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
          `}
        </Script>

        <Script
          id="gtm-script"
          strategy="afterInteractive"
          src="https://www.googletagmanager.com/gtm.js?id=GTM-K5QC5C28"
        />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                '@context': 'https://schema.org',
                '@type': 'Organization',
                name: 'Riz by Shijiriju',
                url: 'https://www.rizbyshijiriju.com',
                logo: 'https://www.rizbyshijiriju.com/icon-512x512.png',
              },
              {
                '@context': 'https://schema.org',
                '@type': 'WebSite',
                name: 'Riz by Shijiriju',
                alternateName: 'rizbyshijiriju.com',
                url: 'https://www.rizbyshijiriju.com',
              },
            ]),
          }}
        />
      </head>

      <body>
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-K5QC5C28"
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
          />
        </noscript>

        <StoreProvider>
          <Header />
          {children}
          <Footer />
          <WhatsAppButton />
        </StoreProvider>
      </body>
    </html>
  );
}