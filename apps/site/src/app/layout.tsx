import type { Metadata } from 'next';
import '@openrunable/ui/styles.css';

export const metadata: Metadata = {
  title: 'OpenRunable — one workspace for what you think, say, and hear',
  description: 'Explore the OpenRunable starter: a local-first desktop workspace concept for AI chat, dictation, and bot-free meeting notes.',
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
