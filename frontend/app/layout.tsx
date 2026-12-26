import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Xora — Project management',
  description: 'Organize work, plan sprints, and ship together.',
};

export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
