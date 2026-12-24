import type { Metadata, Viewport } from 'next';
import { Anybody, Instrument_Sans } from 'next/font/google';
import './globals.css';

const wide = Anybody({ subsets: ['latin'], axes: ['wdth'], variable: '--wide', display: 'swap' });
const text = Instrument_Sans({ subsets: ['latin'], variable: '--text', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Shortlist, campus placements from drive to offer', template: '%s, Shortlist' },
  description: 'Students see which drives they can apply to and why. Companies test, interview and make offers. The placement cell sees it all.',
  icons: { icon: '/icon.svg' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#101a3a' };

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${wide.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
