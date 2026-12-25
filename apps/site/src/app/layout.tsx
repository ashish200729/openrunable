import type { Metadata, Viewport } from 'next';
import '@openrunable/ui/styles.css';

const title = 'OpenRunable: one workspace for what you think, say, and hear';
const description =
  'An open-source desktop app for macOS and Windows. Connect your own AI providers today. Chat, dictation, and meeting notes are in development.';

// The site is not deployed, so there is no origin to declare. Without one, Next.js would point
// social images at localhost, so the cards stay text-only until metadataBase can be set.
export const metadata: Metadata = {
  title: { default: title, template: '%s | OpenRunable' },
  description,
  applicationName: 'OpenRunable',
  openGraph: { type: 'website', siteName: 'OpenRunable', locale: 'en_US', title, description },
  twitter: { card: 'summary', title, description },
  robots: { index: false, follow: false }
};

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f7f6f2'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className="scroll-pt-16">
      <body>
        <a
          href="#main"
          className="sr-only rounded-md bg-primary text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-2.5 focus:z-50 focus:px-4 focus:py-3"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
