// app/layout.js
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata = {
  title: { default: 'SplitWise — Smart Expense Splitting', template: '%s | SplitWise' },
  description: 'Next-generation shared expense management with real-time chat, smart CSV import, AI-powered insights, and automated settlement calculation.',
  keywords: ['expense splitting', 'shared expenses', 'splitwise', 'group expenses', 'settlement'],
  authors: [{ name: 'SplitWise' }],
  openGraph: {
    type: 'website',
    title: 'SplitWise — Smart Expense Splitting',
    description: 'Manage shared expenses with your friends, roommates, and colleagues.',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
