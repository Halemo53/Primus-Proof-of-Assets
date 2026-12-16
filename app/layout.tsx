import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, DM_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ProofProvider } from '@/components/ProofContext';
import { WalletProvider } from '@/hooks/useWallet';
import { TopBar } from '@/components/TopBar';
import { Footer } from '@/components/Footer';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-jakarta',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-dm-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains',
});

export const metadata: Metadata = {
  title: 'Primus Proof of Assets — Private zkTLS Asset Verification',
  description:
    'Prove your account assets meet a threshold without revealing your balance, powered by Primus zkTLS.',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
  },
  openGraph: {
    title: 'Primus Proof of Assets — Private zkTLS Asset Verification',
    description:
      'Prove your account assets meet a threshold without revealing your balance, powered by Primus zkTLS.',
    type: 'website',
    images: [
      {
        url: '/logo.svg',
        alt: 'Primus Proof of Assets',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Primus Proof of Assets — Private zkTLS Asset Verification',
    description:
      'Prove your account assets meet a threshold without revealing your balance, powered by Primus zkTLS.',
    images: ['/logo.svg'],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased selection:bg-blue-700 selection:text-white"
      >
        <WalletProvider>
          <ProofProvider>
            <TopBar />
            <main className="flex-1">{children}</main>
            <Footer />
          </ProofProvider>
        </WalletProvider>
      </body>
    </html>
  );
}
